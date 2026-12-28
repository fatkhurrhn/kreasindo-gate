package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

var (
	db        *pgxpool.Pool
	jwtSecret []byte
)

const (
	maxSessionsPerUser = 2
	idleTimeout        = 30 * time.Minute
)

type User struct {
	ID       int64  `json:"id"`
	Email    string `json:"email"`
	Username string `json:"username"`
	Role     string `json:"role"`
}

type SessionInfo struct {
	ID             int64     `json:"id"`
	UserID         int64     `json:"user_id"`
	Email          string    `json:"email"`
	Username       string    `json:"username"`
	Role           string    `json:"role"`
	UserAgent      string    `json:"user_agent"`
	LastActivityAt time.Time `json:"last_activity_at"`
	CreatedAt      time.Time `json:"created_at"`
	ExpiresAt      time.Time `json:"expires_at"`
}

type Claims struct {
	UserID int64  `json:"user_id"`
	Role   string `json:"role"`
	jwt.RegisteredClaims
}

func main() {
	jwtSecret = []byte(os.Getenv("JWT_SECRET"))
	if len(jwtSecret) == 0 {
		log.Fatal("JWT_SECRET is required")
	}

	var err error
	db, err = pgxpool.New(context.Background(), os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatalf("db connect: %v", err)
	}
	defer db.Close()

	if err := seedAdmin(); err != nil {
		log.Fatalf("seed admin: %v", err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", handleHealth)
	mux.HandleFunc("/api/register", handleRegister)
	mux.HandleFunc("/api/login", handleLogin)
	mux.HandleFunc("/api/logout", handleLogout)
	mux.HandleFunc("/api/me", handleMe)
	mux.HandleFunc("/api/users", handleListUsers)
	mux.HandleFunc("/api/users/", handleUserAction)
	mux.HandleFunc("/api/admin/sessions", handleAdminSessions)
	mux.HandleFunc("/api/admin/sessions/", handleAdminSessionAction)

	handler := withCORS(mux)
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", handler))
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "" {
			origin = "*"
		}
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func seedAdmin() error {
	email := os.Getenv("ADMIN_EMAIL")
	username := os.Getenv("ADMIN_USERNAME")
	password := os.Getenv("ADMIN_PASSWORD")
	if email == "" || username == "" || password == "" {
		return errors.New("ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD required")
	}
	var exists bool
	if err := db.QueryRow(context.Background(),
		`SELECT EXISTS(SELECT 1 FROM users WHERE role='admin')`).Scan(&exists); err != nil {
		return err
	}
	if exists {
		return nil
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = db.Exec(context.Background(),
		`INSERT INTO users (email, username, password_hash, role) VALUES ($1,$2,$3,'admin')`,
		email, username, string(hash))
	return err
}

func hashToken(tok string) string {
	sum := sha256.Sum256([]byte(tok))
	return hex.EncodeToString(sum[:])
}

func randomToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func createSession(userID int64, userAgent string) (string, error) {
	tok, err := randomToken()
	if err != nil {
		return "", err
	}
	ctx := context.Background()
	tx, err := db.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx,
		`DELETE FROM sessions WHERE user_id=$1 AND (expires_at < NOW() OR last_activity_at < NOW() - $2::interval)`,
		userID, fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))); err != nil {
		return "", err
	}

	var count int
	if err := tx.QueryRow(ctx,
		`SELECT COUNT(*) FROM sessions WHERE user_id=$1`, userID).Scan(&count); err != nil {
		return "", err
	}

	if count >= maxSessionsPerUser {
		toDelete := count - maxSessionsPerUser + 1
		if _, err := tx.Exec(ctx, `
			DELETE FROM sessions WHERE id IN (
				SELECT id FROM sessions WHERE user_id=$1
				ORDER BY created_at ASC LIMIT $2
			)`, userID, toDelete); err != nil {
			return "", err
		}
	}

	expires := time.Now().Add(7 * 24 * time.Hour)
	if _, err := tx.Exec(ctx,
		`INSERT INTO sessions (user_id, token_hash, user_agent, expires_at) VALUES ($1,$2,$3,$4)`,
		userID, hashToken(tok), userAgent, expires); err != nil {
		return "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return tok, nil
}

func bearerToken(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if strings.HasPrefix(h, "Bearer ") {
		return strings.TrimPrefix(h, "Bearer ")
	}
	return ""
}

func authUser(r *http.Request) (*User, string, error) {
	tok := bearerToken(r)
	if tok == "" {
		return nil, "", errors.New("missing token")
	}
	th := hashToken(tok)
	var u User
	err := db.QueryRow(context.Background(), `
		SELECT u.id, u.email, u.username, u.role
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash=$1 AND s.expires_at > NOW()
		  AND s.last_activity_at > NOW() - $2::interval
	`, th, fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))).Scan(&u.ID, &u.Email, &u.Username, &u.Role)
	if err != nil {
		// hapus sesi kedaluwarsa/idle jika ada
		_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE token_hash=$1`, th)
		return nil, "", errors.New("invalid session")
	}
	// update last activity
	_, _ = db.Exec(context.Background(), `UPDATE sessions SET last_activity_at=NOW() WHERE token_hash=$1`, th)
	return &u, tok, nil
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
	tok, err := createSession(u.ID, ua)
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
	_, tok, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if _, err := db.Exec(context.Background(),
		`DELETE FROM sessions WHERE token_hash=$1`, hashToken(tok)); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "logged out"})
}

func handleMe(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	writeJSON(w, http.StatusOK, u)
}

func handleListUsers(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if u.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}
	rows, err := db.Query(context.Background(),
		`SELECT id, email, username, role FROM users ORDER BY id ASC`)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	users := []User{}
	for rows.Next() {
		var x User
		if err := rows.Scan(&x.ID, &x.Email, &x.Username, &x.Role); err != nil {
			continue
		}
		users = append(users, x)
	}
	writeJSON(w, http.StatusOK, users)
}

// DELETE /api/users/{id}/sessions -> force logout semua sesi user
func handleUserAction(w http.ResponseWriter, r *http.Request) {
	u, _, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if u.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/api/users/")
	parts := strings.Split(path, "/")
	if len(parts) != 2 || parts[1] != "sessions" {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if r.Method != http.MethodDelete {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	var targetID int64
	if _, err := fmt.Sscan(parts[0], &targetID); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	if _, err := db.Exec(context.Background(),
		`DELETE FROM sessions WHERE user_id=$1`, targetID); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "sessions revoked"})
}

// GET /api/admin/sessions -> list semua sesi aktif
func handleAdminSessions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if u.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}
	rows, err := db.Query(context.Background(), `
		SELECT s.id, s.user_id, u.email, u.username, u.role, s.user_agent,
		       s.last_activity_at, s.created_at, s.expires_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.expires_at > NOW()
		  AND s.last_activity_at > NOW() - $1::interval
		ORDER BY s.created_at DESC
	`, fmt.Sprintf("%d minutes", int(idleTimeout.Minutes())))
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	list := []SessionInfo{}
	for rows.Next() {
		var s SessionInfo
		if err := rows.Scan(&s.ID, &s.UserID, &s.Email, &s.Username, &s.Role,
			&s.UserAgent, &s.LastActivityAt, &s.CreatedAt, &s.ExpiresAt); err != nil {
			continue
		}
		list = append(list, s)
	}
	writeJSON(w, http.StatusOK, list)
}

// DELETE /api/admin/sessions/{id} -> force logout satu sesi/device
func handleAdminSessionAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, err := authUser(r)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if u.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}
	idStr := strings.TrimPrefix(r.URL.Path, "/api/admin/sessions/")
	var id int64
	if _, err := fmt.Sscan(idStr, &id); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	if _, err := db.Exec(context.Background(),
		`DELETE FROM sessions WHERE id=$1`, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "session revoked"})
}