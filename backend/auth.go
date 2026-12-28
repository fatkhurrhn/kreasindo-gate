package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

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
	var birthDateStr string
	var createdAt string
	var lastActivityAt, expiresAt time.Time
	err := db.QueryRow(context.Background(), `
		SELECT u.id, u.email, u.full_name, u.role, u.gender,
		       COALESCE(to_char(u.birth_date, 'YYYY-MM-DD'), ''),
		       u.city, u.bio, u.avatar_url, u.balance,
		       to_char(u.created_at, 'YYYY-MM-DD"T"HH24:MI:SSZ'),
		       s.last_activity_at, s.expires_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash=$1
	`, th).Scan(&u.ID, &u.Email, &u.FullName, &u.Role, &u.Gender, &birthDateStr, &u.City, &u.Bio, &u.AvatarURL, &u.Balance, &createdAt, &lastActivityAt, &expiresAt)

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
	if birthDateStr != "" {
		u.BirthDate = &birthDateStr
	}
	u.CreatedAt = createdAt

	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))
	var idle bool
	_ = db.QueryRow(context.Background(),
		`SELECT last_activity_at < NOW() - $2::interval FROM sessions WHERE token_hash=$1`,
		th, idleInterval).Scan(&idle)
	if idle {
		_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
		recordRevocation(th, ReasonIdleTimeout)
		logAudit(u.ID, u.FullName, "IDLE_LOGOUT", u.FullName, "session expired due to inactivity")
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
		FullName string `json:"full_name"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))
	req.FullName = strings.TrimSpace(req.FullName)
	if req.Email == "" || req.FullName == "" || len(req.Password) < 6 {
		writeErr(w, http.StatusBadRequest, "email, full_name, password (min 6) required")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash error")
		return
	}
	var id int64
	err = db.QueryRow(context.Background(), `
		INSERT INTO users (email, full_name, password_hash, role)
		VALUES ($1,$2,$3,'user') RETURNING id
	`, req.Email, req.FullName, string(hash)).Scan(&id)
	if err != nil {
		writeErr(w, http.StatusConflict, "email already exists")
		return
	}
	logAudit(id, req.FullName, "REGISTER", req.FullName, "new user registered")
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Remember bool   `json:"remember"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.Email = strings.TrimSpace(strings.ToLower(req.Email))

	var u User
	var hash string
	var birthDateStr string
	var createdAt string
	err := db.QueryRow(context.Background(), `
		SELECT id, email, full_name, role, password_hash, gender,
		       COALESCE(to_char(birth_date, 'YYYY-MM-DD'), ''),
		       city, bio, avatar_url, balance,
		       to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SSZ')
		FROM users WHERE email=$1
	`, req.Email).Scan(&u.ID, &u.Email, &u.FullName, &u.Role, &hash, &u.Gender, &birthDateStr, &u.City, &u.Bio, &u.AvatarURL, &u.Balance, &createdAt)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if birthDateStr != "" {
		u.BirthDate = &birthDateStr
	}
	u.CreatedAt = createdAt

	ua := r.UserAgent()
	if ua == "" {
		ua = "unknown"
	}
	ttl := sessionTTL
	if req.Remember {
		ttl = rememberSessionTTL
	}
	tok, err := loginCreateSession(u.ID, ua, ttl)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "session error")
		return
	}
	logAudit(u.ID, u.FullName, "LOGIN", u.FullName, ua)
	writeJSON(w, http.StatusOK, map[string]any{"token": tok, "user": u})
}

func handleLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, tok, _ := authUser(r)
	if tok == "" {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	th := hashToken(tok)
	_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
	recordRevocation(th, "LOGOUT")
	if u != nil {
		logAudit(u.ID, u.FullName, "LOGOUT", u.FullName, "manual logout")
	}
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