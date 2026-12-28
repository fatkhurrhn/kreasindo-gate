package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

func loginCreateSession(userID int64, userAgent string, ttl time.Duration) (string, error) {
	tok, err := randomToken()
	if err != nil {
		return "", err
	}
	th := hashToken(tok)
	ctx := context.Background()

	tx, err := db.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))

	rows, err := tx.Query(ctx, `
		SELECT id, token_hash, created_at,
		       (expires_at < NOW() OR last_activity_at < NOW() - $2::interval) AS invalid
		FROM sessions WHERE user_id=$1 ORDER BY created_at ASC
	`, userID, idleInterval)
	if err != nil {
		return "", err
	}
	type srow struct {
		id        int64
		th        string
		createdAt time.Time
		invalid   bool
	}
	var all []srow
	for rows.Next() {
		var s srow
		if err := rows.Scan(&s.id, &s.th, &s.createdAt, &s.invalid); err != nil {
			continue
		}
		all = append(all, s)
	}
	rows.Close()

	var active []srow
	for _, s := range all {
		if s.invalid {
			if _, err := tx.Exec(ctx, `DELETE FROM sessions WHERE id=$1`, s.id); err != nil {
				return "", err
			}
			_, _ = tx.Exec(ctx, `
				INSERT INTO session_revocations (token_hash, reason, expires_at)
				VALUES ($1,$2,NOW() + INTERVAL '1 day')
				ON CONFLICT (token_hash) DO UPDATE SET reason=EXCLUDED.reason
			`, s.th, ReasonIdleTimeout)
		} else {
			active = append(active, s)
		}
	}

	if len(active) >= maxSessionsPerUser {
		toEvict := len(active) - maxSessionsPerUser + 1
		for i := 0; i < toEvict; i++ {
			s := active[i]
			if _, err := tx.Exec(ctx, `DELETE FROM sessions WHERE id=$1`, s.id); err != nil {
				return "", err
			}
			_, _ = tx.Exec(ctx, `
				INSERT INTO session_revocations (token_hash, reason, expires_at)
				VALUES ($1,$2,NOW() + INTERVAL '1 day')
				ON CONFLICT (token_hash) DO UPDATE SET reason=EXCLUDED.reason
			`, s.th, ReasonSessionLimit)
		}
	}

	if _, err := tx.Exec(ctx,
		`INSERT INTO sessions (user_id, token_hash, user_agent, expires_at) VALUES ($1,$2,$3,$4)`,
		userID, th, userAgent, time.Now().Add(ttl)); err != nil {
		return "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return tok, nil
}

// GET /api/admin/sessions?search=&page=&limit=
func handleAdminSessions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, currentTok, code := authUser(r)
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
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))
	where := `WHERE s.expires_at > NOW() AND s.last_activity_at > NOW() - $1::interval`
	args := []any{idleInterval}
	argIdx := 2

	if search != "" {
		where += fmt.Sprintf(" AND (u.full_name ILIKE $%d OR u.email ILIKE $%d)", argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}

	var total int
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*) FROM sessions s JOIN users u ON u.id = s.user_id %s
	`, where)
	_ = db.QueryRow(context.Background(), countQuery, args...).Scan(&total)

	query := fmt.Sprintf(`
		SELECT s.id, s.user_id, u.email, u.full_name, u.role, s.user_agent,
		       s.last_activity_at, s.created_at, s.expires_at, s.token_hash
		FROM sessions s JOIN users u ON u.id = s.user_id
		%s
		ORDER BY s.created_at DESC
		LIMIT $%d OFFSET $%d
	`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := db.Query(context.Background(), query, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()

	currentHash := hashToken(currentTok)
	list := []SessionInfo{}
	for rows.Next() {
		var s SessionInfo
		var tokenHash string
		if err := rows.Scan(&s.ID, &s.UserID, &s.Email, &s.FullName, &s.Role,
			&s.UserAgent, &s.LastActivityAt, &s.CreatedAt, &s.ExpiresAt, &tokenHash); err != nil {
			continue
		}
		s.IsCurrent = tokenHash == currentHash
		list = append(list, s)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": list,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

// DELETE /api/admin/sessions/{id}
func handleAdminSessionAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	admin, _, code := authUser(r)
	if admin == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	if admin.Role != "admin" {
		writeErr(w, http.StatusForbidden, "admin only")
		return
	}
	idStr := strings.TrimPrefix(r.URL.Path, "/api/admin/sessions/")
	var id int64
	if _, err := fmt.Sscan(idStr, &id); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var th, targetName string
	_ = db.QueryRow(context.Background(), `
		SELECT s.token_hash, u.full_name
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.id=$1
	`, id).Scan(&th, &targetName)

	if th != "" {
		recordRevocation(th, ReasonForceLogout)
	}
	_, err := db.Exec(context.Background(), `DELETE FROM sessions WHERE id=$1`, id)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	if targetName != "" {
		logAuditFromUser(admin, "FORCE_LOGOUT_DEVICE", targetName, fmt.Sprintf("session %d revoked", id))
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "session revoked"})
}

// GET /api/me/sessions
func handleMySessions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, currentTok, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))
	rows, err := db.Query(context.Background(), `
		SELECT s.id, s.user_id, u.email, u.full_name, u.role, s.user_agent,
		       s.last_activity_at, s.created_at, s.expires_at, s.token_hash
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.user_id=$1 AND s.expires_at > NOW()
		  AND s.last_activity_at > NOW() - $2::interval
		ORDER BY s.created_at DESC
	`, u.ID, idleInterval)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	currentHash := hashToken(currentTok)
	list := []SessionInfo{}
	for rows.Next() {
		var s SessionInfo
		var tokenHash string
		if err := rows.Scan(&s.ID, &s.UserID, &s.Email, &s.FullName, &s.Role,
			&s.UserAgent, &s.LastActivityAt, &s.CreatedAt, &s.ExpiresAt, &tokenHash); err != nil {
			continue
		}
		s.IsCurrent = tokenHash == currentHash
		list = append(list, s)
	}
	writeJSON(w, http.StatusOK, list)
}

// DELETE /api/me/sessions/{id} — logout perangkat tertentu milik sendiri
func handleMySessionAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, currentTok, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	idStr := strings.TrimPrefix(r.URL.Path, "/api/me/sessions/")
	var id int64
	if _, err := fmt.Sscan(idStr, &id); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var ownerID int64
	var th string
	err := db.QueryRow(context.Background(),
		`SELECT user_id, token_hash FROM sessions WHERE id=$1`, id).Scan(&ownerID, &th)
	if err != nil || ownerID != u.ID {
		writeErr(w, http.StatusNotFound, "session not found")
		return
	}
	if th == hashToken(currentTok) {
		writeErr(w, http.StatusBadRequest, "use logout for current session")
		return
	}
	recordRevocation(th, ReasonForceLogout)
	_, _ = db.Exec(context.Background(), `DELETE FROM sessions WHERE id=$1`, id)
	logAudit(u.ID, u.FullName, "LOGOUT_DEVICE", u.FullName, fmt.Sprintf("session %d revoked", id))
	writeJSON(w, http.StatusOK, map[string]string{"status": "session revoked"})
}

// POST /api/me/sessions/logout-others — logout semua perangkat lain
func handleMyLogoutOthers(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, currentTok, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	currentHash := hashToken(currentTok)
	rows, err := db.Query(context.Background(),
		`SELECT token_hash FROM sessions WHERE user_id=$1 AND token_hash<>$2`, u.ID, currentHash)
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
			recordRevocation(th, ReasonForceLogout)
		}
		_, _ = db.Exec(context.Background(),
			`DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2`, u.ID, currentHash)
	}
	logAudit(u.ID, u.FullName, "LOGOUT_OTHER_DEVICES", u.FullName, "all other sessions revoked")
	writeJSON(w, http.StatusOK, map[string]string{"status": "other sessions revoked"})
}

func revokeAllUserSessions(userID int64, reason string) error {
	ctx := context.Background()
	rows, err := db.Query(ctx, `SELECT token_hash FROM sessions WHERE user_id=$1`, userID)
	if err != nil {
		return err
	}
	var hashes []string
	for rows.Next() {
		var th string
		if err := rows.Scan(&th); err == nil {
			hashes = append(hashes, th)
		}
	}
	rows.Close()
	for _, th := range hashes {
		recordRevocation(th, reason)
	}
	_, err = db.Exec(ctx, `DELETE FROM sessions WHERE user_id=$1`, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	return err
}