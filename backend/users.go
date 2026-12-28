package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// GET /api/users
func handleListUsers(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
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

// /api/users/{id}                 DELETE -> hapus user
// /api/users/{id}/sessions        DELETE -> force logout semua sesi user
// /api/users/{id}/reset-password  POST   -> reset password ke "password"
func handleUserAction(w http.ResponseWriter, r *http.Request) {
	admin, _, code := authUser(r)
	if admin == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	if admin.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}

	path := strings.TrimPrefix(r.URL.Path, "/api/users/")
	parts := strings.Split(path, "/")
	if len(parts) == 0 || parts[0] == "" {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	var targetID int64
	if _, err := fmt.Sscan(parts[0], &targetID); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}

	// /api/users/{id}
	if len(parts) == 1 {
		if r.Method != http.MethodDelete {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if targetID == admin.ID {
			writeErr(w, http.StatusBadRequest, "cannot delete yourself")
			return
		}
		if err := revokeAllUserSessions(targetID, ReasonForceLogout); err != nil {
			writeErr(w, http.StatusInternalServerError, "db error")
			return
		}
		if _, err := db.Exec(context.Background(), `DELETE FROM users WHERE id=$1`, targetID); err != nil {
			writeErr(w, http.StatusInternalServerError, "db error")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "user deleted"})
		return
	}

	// /api/users/{id}/sessions
	if len(parts) == 2 && parts[1] == "sessions" {
		if r.Method != http.MethodDelete {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if err := revokeAllUserSessions(targetID, ReasonForceLogout); err != nil {
			writeErr(w, http.StatusInternalServerError, "db error")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "sessions revoked"})
		return
	}

	// /api/users/{id}/reset-password
	if len(parts) == 2 && parts[1] == "reset-password" {
		if r.Method != http.MethodPost {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		hash, err := bcrypt.GenerateFromPassword([]byte("password"), bcrypt.DefaultCost)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "hash error")
			return
		}
		res, err := db.Exec(context.Background(),
			`UPDATE users SET password_hash=$1 WHERE id=$2`, string(hash), targetID)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "db error")
			return
		}
		if res.RowsAffected() == 0 {
			writeErr(w, http.StatusNotFound, "user not found")
			return
		}
		_ = revokeAllUserSessions(targetID, ReasonAdminReset)
		writeJSON(w, http.StatusOK, map[string]string{"status": "password reset to 'password'"})
		return
	}

	writeErr(w, http.StatusNotFound, "not found")
}

// PATCH /api/me/username
func handleChangeUsername(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	var req struct {
		Username string `json:"username"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" {
		writeErr(w, http.StatusBadRequest, "username required")
		return
	}
	_, err := db.Exec(context.Background(),
		`UPDATE users SET username=$1 WHERE id=$2`, req.Username, u.ID)
	if err != nil {
		writeErr(w, http.StatusConflict, "username already exists")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "username updated"})
}

// PATCH /api/me/password
// Setelah sukses: semua sesi lain milik user dicabut (PASSWORD_CHANGED),
// sesi saat ini tetap aktif.
func handleChangePassword(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, tok, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	var req struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	if len(req.NewPassword) < 6 {
		writeErr(w, http.StatusBadRequest, "new password min 6")
		return
	}
	var currentHash string
	if err := db.QueryRow(context.Background(),
		`SELECT password_hash FROM users WHERE id=$1`, u.ID).Scan(&currentHash); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(req.CurrentPassword)) != nil {
		writeErrCode(w, http.StatusBadRequest, "WRONG_PASSWORD", "current password wrong")
		return
	}
	newHash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash error")
		return
	}
	if _, err := db.Exec(context.Background(),
		`UPDATE users SET password_hash=$1 WHERE id=$2`, string(newHash), u.ID); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	// cabut semua sesi lain, kecuali sesi saat ini
	ctx := context.Background()
	currentHashTok := hashToken(tok)
	rows, err := db.Query(ctx,
		`SELECT token_hash FROM sessions WHERE user_id=$1 AND token_hash<>$2`, u.ID, currentHashTok)
	if err == nil {
		var hashes []string
		for rows.Next() {
			var th string
			if err := rows.Scan(&th); err == nil {
				hashes = append(hashes, th)
			}
		}
		rows.Close()
		for _, th := range hashes {
			recordRevocation(th, ReasonPasswordChanged)
		}
		_, _ = db.Exec(ctx,
			`DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2`, u.ID, currentHashTok)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "password updated"})
}