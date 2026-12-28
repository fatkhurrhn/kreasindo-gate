package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

func authUser(r *http.Request) (*User, string, string) {
	tok := bearerToken(r)
	if tok == "" {
		return nil, "", "UNAUTHORIZED"
	}
	th := hashToken(tok)

	var u User
	var lastActivityAt, expiresAt interface{}
	err := db.QueryRow(context.Background(), `
		SELECT u.id, u.email, u.username, u.role, s.last_activity_at, s.expires_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash=$1
	`, th).Scan(&u.ID, &u.Email, &u.Username, &u.Role, &lastActivityAt, &expiresAt)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			var reason string
			_ = db.QueryRow(context.Background(),
				`SELECT reason FROM session_revocations WHERE token_hash=$1 AND expires_at > NOW()`, th).Scan(&reason)
			if reason == "" {
				reason = "UNAUTHORIZED"
			}
			return nil, "", reason
		}
		return nil, "", "UNAUTHORIZED"
	}

	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))
	var idle bool
	_ = db.QueryRow(context.Background(),
		`SELECT last_activity_at < NOW() - $2::interval FROM sessions WHERE token_hash=$1`,
		th, idleInterval).Scan(&idle)
	if idle {
		_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
		recordRevocation(th, ReasonIdleTimeout)
		return nil, "", ReasonIdleTimeout
	}

	var expired bool
	_ = db.QueryRow(context.Background(),
		`SELECT expires_at < NOW() FROM sessions WHERE token_hash=$1`, th).Scan(&expired)
	if expired {
		_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
		recordRevocation(th, ReasonIdleTimeout)
		return nil, "", ReasonIdleTimeout
	}

	_, _ = db.Exec(context.Background(),
		`UPDATE sessions SET last_activity_at=NOW() WHERE token_hash=$1`, th)
	return &u, tok, ""
}

func handleRegister(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req struct {
		Email    string `json:"email"`
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.Username = strings.TrimSpace(req.Username)
	if req.Email == "" || req.Username == "" || len(req.Password) < 6 {
		writeErr(w, http.StatusBadRequest, "email, username, password (min 6) required")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash error")
		return
	}
	var id int64
	err = db.QueryRow(context.Background(), `
		INSERT INTO users (email, username, password_hash, role)
		VALUES ($1,$2,$3,'user') RETURNING id
	`, req.Email, req.Username, string(hash)).Scan(&id)
	if err != nil {
		writeErr(w, http.StatusConflict, "email or username already exists")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req struct {
		Identifier string `json:"identifier"`
		Password   string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.Identifier = strings.TrimSpace(strings.ToLower(req.Identifier))
	var u User
	var hash string
	err := db.QueryRow(context.Background(), `
		SELECT id, email, username, role, password_hash FROM users
		WHERE email=$1 OR username=$1
	`, req.Identifier).Scan(&u.ID, &u.Email, &u.Username, &u.Role, &hash)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	ua := r.UserAgent()
	if ua == "" {
		ua = "unknown"
	}
	tok, err := loginCreateSession(u.ID, ua)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "session error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": tok, "user": u})
}

func handleLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	_, tok, _ := authUser(r)
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	th := hashToken(tok)
	_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
	recordRevocation(th, "LOGOUT")
	writeJSON(w, http.StatusOK, map[string]string{"status": "logged out"})
}

func handleMe(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	writeJSON(w, http.StatusOK, u)
}