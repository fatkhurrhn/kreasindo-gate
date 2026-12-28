package main

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
)

func logAudit(actorID int64, actorName, action, target, detail string) {
	var aid *int64
	if actorID > 0 {
		aid = &actorID
	}
	_, _ = db.Exec(context.Background(), `
		INSERT INTO audit_logs (actor_id, actor_name, action, target, detail)
		VALUES ($1,$2,$3,$4,$5)
	`, aid, actorName, action, target, detail)
}

func logAuditFromUser(u *User, action, target, detail string) {
	if u == nil {
		logAudit(0, "system", action, target, detail)
		return
	}
	logAudit(u.ID, u.FullName, action, target, detail)
}

// GET /api/admin/audit-logs?search=&action=&page=&limit=
func handleAuditLogs(w http.ResponseWriter, r *http.Request) {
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
	action := q.Get("action")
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
		where += fmt.Sprintf(" AND (actor_name ILIKE $%d OR target ILIKE $%d OR detail ILIKE $%d)", argIdx, argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}
	if action != "" {
		where += fmt.Sprintf(" AND action = $%d", argIdx)
		args = append(args, action)
		argIdx++
	}

	var total int
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM audit_logs %s", where)
	_ = db.QueryRow(context.Background(), countQuery, args...).Scan(&total)

	query := fmt.Sprintf(`
		SELECT id, actor_id, actor_name, action, target, detail, created_at
		FROM audit_logs %s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d
	`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := db.Query(context.Background(), query, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()

	logs := []AuditLog{}
	for rows.Next() {
		var l AuditLog
		if err := rows.Scan(&l.ID, &l.ActorID, &l.ActorName, &l.Action, &l.Target, &l.Detail, &l.CreatedAt); err != nil {
			continue
		}
		logs = append(logs, l)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": logs,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

// GET /api/me/activity?page=&limit= — audit log milik sendiri
func handleMyActivity(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}

	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	var total int
	_ = db.QueryRow(context.Background(),
		`SELECT COUNT(*) FROM audit_logs WHERE actor_id=$1`, u.ID).Scan(&total)

	rows, err := db.Query(context.Background(), `
		SELECT id, actor_id, actor_name, action, target, detail, created_at
		FROM audit_logs
		WHERE actor_id=$1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`, u.ID, limit, offset)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()

	logs := []AuditLog{}
	for rows.Next() {
		var l AuditLog
		if err := rows.Scan(&l.ID, &l.ActorID, &l.ActorName, &l.Action, &l.Target, &l.Detail, &l.CreatedAt); err != nil {
			continue
		}
		logs = append(logs, l)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": logs,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}