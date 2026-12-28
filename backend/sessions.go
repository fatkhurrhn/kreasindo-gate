package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// loginCreateSession membuat sesi baru dan mengembalikan token mentah.
// Sesi terlama (jika melebihi maxSessionsPerUser) dicabut dengan alasan SESSION_LIMIT.
func loginCreateSession(userID int64, userAgent string) (string, error) {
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

	// bersihkan sesi kedaluwarsa & idle milik user ini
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
			// catat alasan idle untuk sesi ini
			_, _ = tx.Exec(ctx, `
				INSERT INTO session_revocations (token_hash, reason, expires_at)
				VALUES ($1,$2,NOW() + INTERVAL '1 day')
				ON CONFLICT (token_hash) DO UPDATE SET reason=EXCLUDED.reason
			`, s.th, ReasonIdleTimeout)
		} else {
			active = append(active, s)
		}
	}

	// eviction jika sudah >= maxSessionsPerUser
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
		userID, th, userAgent, time.Now().Add(sessionTTL)); err != nil {
		return "", err
	}
	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return tok, nil
}

// GET /api/admin/sessions
func handleAdminSessions(w http.ResponseWriter, r *http.Request) {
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
	idleInterval := fmt.Sprintf("%d minutes", int(idleTimeout.Minutes()))
	rows, err := db.Query(context.Background(), `
		SELECT s.id, s.user_id, u.email, u.username, u.role, s.user_agent,
		       s.last_activity_at, s.created_at, s.expires_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.expires_at > NOW()
		  AND s.last_activity_at > NOW() - $1::interval
		ORDER BY s.created_at DESC
	`, idleInterval)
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

// DELETE /api/admin/sessions/{id}
func handleAdminSessionAction(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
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
	idStr := strings.TrimPrefix(r.URL.Path, "/api/admin/sessions/")
	var id int64
	if _, err := fmt.Sscan(idStr, &id); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	// ambil token_hash sesi sebelum dihapus
	var th string
	if err := db.QueryRow(context.Background(),
		`SELECT token_hash FROM sessions WHERE id=$1`, id).Scan(&th); err == nil {
		recordRevocation(th, ReasonForceLogout)
	}
	_, err := db.Exec(context.Background(), `DELETE FROM sessions WHERE id=$1`, id)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "session revoked"})
}

// DELETE /api/users/{id}/sessions — hapus semua sesi user (dipakai users.go)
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