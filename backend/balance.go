package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
)

func handleMyBalance(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	var balance int64
	_ = db.QueryRow(context.Background(),
		`SELECT balance FROM users WHERE id=$1`, u.ID).Scan(&balance)
	writeJSON(w, http.StatusOK, map[string]any{"balance": balance})
}

func handleMyBalanceTransactions(w http.ResponseWriter, r *http.Request) {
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
		`SELECT COUNT(*) FROM balance_transactions WHERE user_id=$1`, u.ID).Scan(&total)

	rows, err := db.Query(context.Background(), `
		SELECT id, user_id, amount, reason, detail, created_at
		FROM balance_transactions WHERE user_id=$1
		ORDER BY created_at DESC LIMIT $2 OFFSET $3
	`, u.ID, limit, offset)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	list := []BalanceTransaction{}
	for rows.Next() {
		var t BalanceTransaction
		if err := rows.Scan(&t.ID, &t.UserID, &t.Amount, &t.Reason, &t.Detail, &t.CreatedAt); err != nil {
			continue
		}
		list = append(list, t)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": list, "total": total, "page": page, "limit": limit,
	})
}

func handleAdminSetBalance(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPatch {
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
	idStr := r.URL.Query().Get("id")
	if idStr == "" {
		writeErr(w, http.StatusBadRequest, "id required")
		return
	}
	var targetID int64
	if _, err := fmt.Sscan(idStr, &targetID); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	if targetID == admin.ID {
		writeErr(w, http.StatusBadRequest, "cannot change your own balance")
		return
	}
	var req struct {
		Balance int64 `json:"balance"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	var current int64
	var targetName string
	if err := db.QueryRow(context.Background(),
		`SELECT balance, full_name FROM users WHERE id=$1`, targetID).Scan(&current, &targetName); err != nil {
		writeErr(w, http.StatusNotFound, "user not found")
		return
	}
	diff := req.Balance - current
	if _, err := db.Exec(context.Background(),
		`UPDATE users SET balance=$1 WHERE id=$2`, req.Balance, targetID); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	if diff != 0 {
		reason := ReasonBalanceSet
		if diff > 0 {
			reason = ReasonBalanceTopup
		}
		_, _ = db.Exec(context.Background(), `
			INSERT INTO balance_transactions (user_id, amount, reason, detail)
			VALUES ($1,$2,$3,$4)
		`, targetID, diff, reason, fmt.Sprintf("balance adjusted by admin to %d", req.Balance))
	}
	logAuditFromUser(admin, "SET_BALANCE", targetName, fmt.Sprintf("balance=%d", req.Balance))
	writeJSON(w, http.StatusOK, map[string]any{"balance": req.Balance})
}

func handleAdminBalanceTransactions(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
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
	q := r.URL.Query()
	userIDStr := q.Get("user_id")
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
	if userIDStr != "" {
		where += fmt.Sprintf(" AND bt.user_id=$%d", argIdx)
		args = append(args, userIDStr)
		argIdx++
	}

	var total int
	_ = db.QueryRow(context.Background(),
		fmt.Sprintf(`SELECT COUNT(*) FROM balance_transactions bt %s`, where),
		args...).Scan(&total)

	query := fmt.Sprintf(`
		SELECT bt.id, bt.user_id, u.full_name, bt.amount, bt.reason, bt.detail, bt.created_at
		FROM balance_transactions bt JOIN users u ON u.id=bt.user_id
		%s ORDER BY bt.created_at DESC LIMIT $%d OFFSET $%d
	`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := db.Query(context.Background(), query, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	type row struct {
		ID           int64  `json:"id"`
		UserID       int64  `json:"user_id"`
		UserFullName string `json:"user_full_name"`
		Amount       int64  `json:"amount"`
		Reason       string `json:"reason"`
		Detail       string `json:"detail"`
		CreatedAt    string `json:"created_at"`
	}
	list := []row{}
	for rows.Next() {
		var t row
		var ct interface{}
		if err := rows.Scan(&t.ID, &t.UserID, &t.UserFullName, &t.Amount, &t.Reason, &t.Detail, &ct); err != nil {
			continue
		}
		t.CreatedAt = fmt.Sprint(ct)
		list = append(list, t)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": list, "total": total, "page": page, "limit": limit,
	})
}