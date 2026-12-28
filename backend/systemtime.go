package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func getSystemNow() time.Time {
	var ct *time.Time
	_ = db.QueryRow(context.Background(),
		`SELECT override_time FROM system_time WHERE id=1`).Scan(&ct)
	if ct != nil {
		loc, err := time.LoadLocation("Asia/Jakarta")
		if err != nil {
			return ct.In(time.FixedZone("WIB", 7*3600))
		}
		return ct.In(loc)
	}
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		return time.Now().In(time.FixedZone("WIB", 7*3600))
	}
	return time.Now().In(loc)
}

func getAttendanceSettings() (AttendanceSettings, error) {
	var s AttendanceSettings
	err := db.QueryRow(context.Background(), `
		SELECT to_char(checkin_start,'HH24:MI'), to_char(checkin_end,'HH24:MI'),
		       to_char(late_end,'HH24:MI'), to_char(checkout_start,'HH24:MI'),
		       to_char(checkout_end,'HH24:MI'), to_char(late_checkout_cutoff,'HH24:MI'),
		       work_days
		FROM attendance_settings WHERE id=1
	`).Scan(&s.CheckInStart, &s.CheckInEnd, &s.LateEnd, &s.CheckOutStart, &s.CheckOutEnd, &s.LateCheckoutCutoff, &s.WorkDays)
	return s, err
}

func parseTimeHM(s string) (int, int, bool) {
	parts := strings.Split(s, ":")
	if len(parts) < 2 {
		return 0, 0, false
	}
	h, err1 := strconv.Atoi(parts[0])
	m, err2 := strconv.Atoi(parts[1])
	if err1 != nil || err2 != nil {
		return 0, 0, false
	}
	return h, m, true
}

func isWorkDay(t time.Time, workDays string) bool {
	wd := int(t.Weekday())
	if wd == 0 {
		wd = 7
	}
	for _, s := range strings.Split(workDays, ",") {
		if strings.TrimSpace(s) == strconv.Itoa(wd) {
			return true
		}
	}
	return false
}

func dayNameID(t time.Time) string {
	names := []string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}
	return names[int(t.Weekday())]
}

func handleGetSystemTime(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	now := getSystemNow()
	settings, _ := getAttendanceSettings()
	info := SystemTimeInfo{
		ServerTime: time.Now(),
		DayName:    dayNameID(now),
		IsWorkDay:  isWorkDay(now, settings.WorkDays),
	}
	var ct *time.Time
	_ = db.QueryRow(context.Background(),
		`SELECT override_time FROM system_time WHERE id=1`).Scan(&ct)
	if ct != nil {
		info.CurrentTime = ct
		info.IsOverride = true
	}
	writeJSON(w, http.StatusOK, info)
}

func handleAdminSystemTime(w http.ResponseWriter, r *http.Request) {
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
	var req struct {
		CurrentTime *string `json:"current_time"`
		Reset       bool    `json:"reset"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	if req.Reset {
		_, _ = db.Exec(context.Background(),
			`UPDATE system_time SET override_time=NULL WHERE id=1`)
		logAuditFromUser(admin, "SYSTEM_TIME_RESET", "system", "reset to realtime")
		writeJSON(w, http.StatusOK, map[string]string{"status": "reset to realtime"})
		return
	}
	if req.CurrentTime == nil || *req.CurrentTime == "" {
		writeErr(w, http.StatusBadRequest, "current_time required")
		return
	}
	t, err := time.Parse(time.RFC3339, *req.CurrentTime)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid time format (RFC3339)")
		return
	}
	_, err = db.Exec(context.Background(),
		`UPDATE system_time SET override_time=$1 WHERE id=1`, t)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	logAuditFromUser(admin, "SYSTEM_TIME_SET", "system", t.Format(time.RFC3339))
	writeJSON(w, http.StatusOK, map[string]string{"status": "system time updated"})
}

func handleGetAttendanceSettings(w http.ResponseWriter, r *http.Request) {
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
	s, err := getAttendanceSettings()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, s)
}

func handleUpdateAttendanceSettings(w http.ResponseWriter, r *http.Request) {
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
	var req AttendanceSettings
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	_, err := db.Exec(context.Background(), `
		UPDATE attendance_settings
		SET checkin_start=$1, checkin_end=$2, late_end=$3,
		    checkout_start=$4, checkout_end=$5, late_checkout_cutoff=$6, work_days=$7
		WHERE id=1
	`, req.CheckInStart, req.CheckInEnd, req.LateEnd, req.CheckOutStart, req.CheckOutEnd, req.LateCheckoutCutoff, req.WorkDays)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid settings")
		return
	}
	logAuditFromUser(admin, "UPDATE_ATTENDANCE_SETTINGS", "system", "attendance settings updated")
	writeJSON(w, http.StatusOK, map[string]string{"status": "settings updated"})
}

func handleUserAttendanceSettings(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	s, err := getAttendanceSettings()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	writeJSON(w, http.StatusOK, s)
}