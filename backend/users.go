package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// GET /api/users?search=&role=&page=&limit=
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

	q := r.URL.Query()
	search := q.Get("search")
	role := q.Get("role")
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	where := "WHERE 1=1"
	args := []any{}
	argIdx := 1
	if search != "" {
		where += fmt.Sprintf(" AND (full_name ILIKE $%d OR email ILIKE $%d)", argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}
	if role != "" {
		where += fmt.Sprintf(" AND role = $%d", argIdx)
		args = append(args, role)
		argIdx++
	}

	var total int
	_ = db.QueryRow(context.Background(),
		fmt.Sprintf("SELECT COUNT(*) FROM users %s", where), args...).Scan(&total)

		query := fmt.Sprintf(`
		SELECT id, email, full_name, role, gender,
		       COALESCE(to_char(birth_date, 'YYYY-MM-DD'), ''),
		       city, bio, avatar_url,
		       to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SSZ')
		FROM users %s ORDER BY id ASC LIMIT $%d OFFSET $%d
	`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := db.Query(context.Background(), query, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	users := []User{}
	for rows.Next() {
		var x User
		var bd string
		if err := rows.Scan(&x.ID, &x.Email, &x.FullName, &x.Role, &x.Gender, &bd, &x.City, &x.Bio, &x.AvatarURL, &x.CreatedAt); err != nil {
			continue
		}
		if bd != "" {
			x.BirthDate = &bd
		}
		users = append(users, x)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": users,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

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
	var targetName string
	_ = db.QueryRow(context.Background(),
		`SELECT full_name FROM users WHERE id=$1`, targetID).Scan(&targetName)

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
		logAuditFromUser(admin, "DELETE_USER", targetName, "user deleted")
		writeJSON(w, http.StatusOK, map[string]string{"status": "user deleted"})
		return
	}

	if len(parts) == 2 && parts[1] == "sessions" {
		if r.Method != http.MethodDelete {
			writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if err := revokeAllUserSessions(targetID, ReasonForceLogout); err != nil {
			writeErr(w, http.StatusInternalServerError, "db error")
			return
		}
		logAuditFromUser(admin, "FORCE_LOGOUT_ALL", targetName, "all sessions revoked")
		writeJSON(w, http.StatusOK, map[string]string{"status": "sessions revoked"})
		return
	}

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
		logAuditFromUser(admin, "RESET_PASSWORD", targetName, "password reset to 'password'")
		writeJSON(w, http.StatusOK, map[string]string{"status": "password reset to 'password'"})
		return
	}

	writeErr(w, http.StatusNotFound, "not found")
}

// PATCH /api/me/profile  — update full_name, gender, birth_date, city, bio
func handleUpdateProfile(w http.ResponseWriter, r *http.Request) {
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
		FullName  string  `json:"full_name"`
		Gender    string  `json:"gender"`
		BirthDate *string `json:"birth_date"`
		City      string  `json:"city"`
		Bio       string  `json:"bio"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	req.FullName = strings.TrimSpace(req.FullName)
	if req.FullName == "" {
		writeErr(w, http.StatusBadRequest, "full_name required")
		return
	}
	var bd any
	if req.BirthDate != nil && *req.BirthDate != "" {
		bd = *req.BirthDate
	} else {
		bd = nil
	}
	_, err := db.Exec(context.Background(), `
	UPDATE users SET full_name=$1, gender=$2, birth_date=$3, city=$4, bio=$5 WHERE id=$6
`, req.FullName, req.Gender, bd, req.City, req.Bio, u.ID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	logAudit(u.ID, req.FullName, "UPDATE_PROFILE", req.FullName, "profile updated")
	writeJSON(w, http.StatusOK, map[string]string{"status": "profile updated"})
}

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
	logAudit(u.ID, u.FullName, "CHANGE_PASSWORD", u.FullName, "password changed, other sessions revoked")
	writeJSON(w, http.StatusOK, map[string]string{"status": "password updated"})
}