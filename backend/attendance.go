package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func saveAttendancePhoto(r *http.Request, filename string) (string, error) {
	file, _, err := r.FormFile("photo")
	if err != nil {
		return "", fmt.Errorf("photo required")
	}
	defer file.Close()

	ensureUploadDir()
	dstPath := filepath.Join(uploadDir, filename)
	dst, err := os.Create(dstPath)
	if err != nil {
		return "", err
	}
	defer dst.Close()
	if _, err := io.Copy(dst, file); err != nil {
		return "", err
	}
	return "/uploads/" + filename, nil
}

func getTodayAttendance(userID int64, dateStr string) (*Attendance, error) {
	var a Attendance
	err := db.QueryRow(context.Background(), `
		SELECT id, user_id, to_char(attendance_date,'YYYY-MM-DD'),
		       check_in_at, check_in_photo, check_in_lat, check_in_lng, check_in_note, check_in_status,
		       check_out_at, check_out_photo, check_out_lat, check_out_lng, check_out_note, check_out_status
		FROM attendances WHERE user_id=$1 AND attendance_date=$2
	`, userID, dateStr).Scan(
		&a.ID, &a.UserID, &a.AttendanceDate,
		&a.CheckInAt, &a.CheckInPhoto, &a.CheckInLat, &a.CheckInLng, &a.CheckInNote, &a.CheckInStatus,
		&a.CheckOutAt, &a.CheckOutPhoto, &a.CheckOutLat, &a.CheckOutLng, &a.CheckOutNote, &a.CheckOutStatus,
	)
	if err != nil {
		return nil, err
	}
	return &a, nil
}

func applyPenalty(userID int64, amount int64, reason, detail string) {
	if amount <= 0 {
		return
	}
	ctx := context.Background()
	_, _ = db.Exec(ctx, `UPDATE users SET balance = balance - $1 WHERE id=$2`, amount, userID)
	_, _ = db.Exec(ctx, `
		INSERT INTO balance_transactions (user_id, amount, reason, detail)
		VALUES ($1,$2,$3,$4)
	`, userID, -amount, reason, detail)
}

// POST /api/attendance/check-in  (multipart: status, note, photo, lat, lng)
func handleCheckIn(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid form")
		return
	}
	status := strings.TrimSpace(r.FormValue("status"))
	note := strings.TrimSpace(r.FormValue("note"))
	latStr := r.FormValue("lat")
	lngStr := r.FormValue("lng")

	now := getSystemNow()
	dateStr := now.Format("2006-01-02")
	settings, err := getAttendanceSettings()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "settings error")
		return
	}
	if !isWorkDay(now, settings.WorkDays) {
		writeErr(w, http.StatusBadRequest, "Hari ini bukan hari kerja (libur)")
		return
	}
	if existing, _ := getTodayAttendance(u.ID, dateStr); existing != nil {
		writeErr(w, http.StatusConflict, "Anda sudah absen masuk hari ini")
		return
	}

	// validasi status
	if status != AttendanceHadir && status != AttendanceIzin && status != AttendanceSakit {
		writeErr(w, http.StatusBadRequest, "status harus hadir, izin, atau sakit")
		return
	}

	// validasi jam dan status untuk hadir
	finalStatus := status
	if status == AttendanceHadir {
		ch, cm, _ := parseTimeHM(settings.CheckInStart)
		eh, em, _ := parseTimeHM(settings.CheckInEnd)
		lh, lm, _ := parseTimeHM(settings.LateEnd)
		curMinutes := now.Hour()*60 + now.Minute()
		startMin := ch*60 + cm
		endMin := eh*60 + em
		lateEndMin := lh*60 + lm

		if curMinutes < startMin {
			writeErr(w, http.StatusBadRequest, "Absen masuk belum dibuka")
			return
		}
		if curMinutes > lateEndMin {
			writeErr(w, http.StatusBadRequest, "Waktu absen masuk sudah lewat")
			return
		}
				if curMinutes > endMin {
			finalStatus = AttendanceTelat
			lateMinutes := curMinutes - endMin
			hoursLate := (lateMinutes + 59) / 60
			applyPenalty(u.ID, int64(hoursLate)*PenaltyAmount, ReasonPenaltyLateCheckIn,
				fmt.Sprintf("Absen masuk telat %d jam pada %s", hoursLate, dateStr))
		}
		
	}

	// izin/sakit wajib catatan alasan
	if (status == AttendanceIzin || status == AttendanceSakit) && note == "" {
		writeErr(w, http.StatusBadRequest, "Catatan alasan wajib diisi untuk izin/sakit")
		return
	}

	// simpan foto
	var lat, lng *float64
	if latStr != "" && lngStr != "" {
		if v, err := strconv.ParseFloat(latStr, 64); err == nil {
			lat = &v
		}
		if v, err := strconv.ParseFloat(lngStr, 64); err == nil {
			lng = &v
		}
	}

	// insert dulu untuk dapat ID
	var id int64
	err = db.QueryRow(context.Background(), `
		INSERT INTO attendances (user_id, attendance_date, check_in_at, check_in_note, check_in_status, check_in_lat, check_in_lng)
		VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id
	`, u.ID, dateStr, now, note, finalStatus, lat, lng).Scan(&id)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}

	photoURL, err := saveAttendancePhoto(r, fmt.Sprintf("attendance-%d-in.jpg", id))
	if err != nil {
		_, _ = db.Exec(context.Background(), `DELETE FROM attendances WHERE id=$1`, id)
		writeErr(w, http.StatusBadRequest, "photo required")
		return
	}
	_, _ = db.Exec(context.Background(), `UPDATE attendances SET check_in_photo=$1 WHERE id=$2`, photoURL, id)

	logAudit(u.ID, u.FullName, "CHECK_IN", u.FullName, fmt.Sprintf("status=%s date=%s", finalStatus, dateStr))
	writeJSON(w, http.StatusCreated, map[string]any{
		"id":              id,
		"status":          finalStatus,
		"attendance_date": dateStr,
	})
}

// POST /api/attendance/check-out (multipart: note, photo, lat, lng)
func handleCheckOut(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid form")
		return
	}
	note := strings.TrimSpace(r.FormValue("note"))
	latStr := r.FormValue("lat")
	lngStr := r.FormValue("lng")

	now := getSystemNow()
	dateStr := now.Format("2006-01-02")
	settings, _ := getAttendanceSettings()
	if !isWorkDay(now, settings.WorkDays) {
		writeErr(w, http.StatusBadRequest, "Hari ini bukan hari kerja (libur)")
		return
	}

	att, err := getTodayAttendance(u.ID, dateStr)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "Anda belum absen masuk hari ini")
		return
	}
	if att.CheckOutAt != nil {
		writeErr(w, http.StatusConflict, "Anda sudah absen pulang hari ini")
		return
	}

	ch, cm, _ := parseTimeHM(settings.CheckOutStart)
	eh, em, _ := parseTimeHM(settings.CheckOutEnd)
	curMin := now.Hour()*60 + now.Minute()
	startMin := ch*60 + cm
	endMin := eh*60 + em

	if curMin < startMin {
		writeErr(w, http.StatusBadRequest, "Absen pulang belum dibuka")
		return
	}
	if curMin > endMin {
		writeErr(w, http.StatusBadRequest, "Waktu absen pulang sudah lewat (maks 00:00)")
		return
	}

	// untuk hadir/telat, catatan pulang wajib
	if (att.CheckInStatus == AttendanceHadir || att.CheckInStatus == AttendanceTelat) && note == "" {
		writeErr(w, http.StatusBadRequest, "Catatan rekap pulang wajib diisi")
		return
	}

	var lat, lng *float64
	if latStr != "" && lngStr != "" {
		if v, err := strconv.ParseFloat(latStr, 64); err == nil {
			lat = &v
		}
		if v, err := strconv.ParseFloat(lngStr, 64); err == nil {
			lng = &v
		}
	}

	checkoutStatus := CheckoutTepat

	photoURL, err := saveAttendancePhoto(r, fmt.Sprintf("attendance-%d-out.jpg", att.ID))
	if err != nil {
		writeErr(w, http.StatusBadRequest, "photo required")
		return
	}

	_, err = db.Exec(context.Background(), `
		UPDATE attendances
		SET check_out_at=$1, check_out_photo=$2, check_out_lat=$3, check_out_lng=$4,
		    check_out_note=$5, check_out_status=$6
		WHERE id=$7
	`, now, photoURL, lat, lng, note, checkoutStatus, att.ID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}

	

	logAudit(u.ID, u.FullName, "CHECK_OUT", u.FullName, fmt.Sprintf("status=%s date=%s", checkoutStatus, dateStr))
	writeJSON(w, http.StatusOK, map[string]any{"status": checkoutStatus})
}

// GET /api/attendance/today
func handleAttendanceToday(w http.ResponseWriter, r *http.Request) {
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
	dateStr := now.Format("2006-01-02")
	att, _ := getTodayAttendance(u.ID, dateStr)
	if att == nil {
		writeJSON(w, http.StatusOK, map[string]any{"attendance": nil, "date": dateStr})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"attendance": att, "date": dateStr})
}

// GET /api/attendance/history?page=&limit=
func handleAttendanceHistory(w http.ResponseWriter, r *http.Request) {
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
		limit = 10
	}
	offset := (page - 1) * limit

	var total int
	_ = db.QueryRow(context.Background(),
		`SELECT COUNT(*) FROM attendances WHERE user_id=$1`, u.ID).Scan(&total)

	rows, err := db.Query(context.Background(), `
		SELECT id, user_id, to_char(attendance_date,'YYYY-MM-DD'),
		       check_in_at, check_in_photo, check_in_lat, check_in_lng, check_in_note, check_in_status,
		       check_out_at, check_out_photo, check_out_lat, check_out_lng, check_out_note, check_out_status
		FROM attendances WHERE user_id=$1
		ORDER BY attendance_date DESC LIMIT $2 OFFSET $3
	`, u.ID, limit, offset)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	list := []Attendance{}
	for rows.Next() {
		var a Attendance
		if err := rows.Scan(
			&a.ID, &a.UserID, &a.AttendanceDate,
			&a.CheckInAt, &a.CheckInPhoto, &a.CheckInLat, &a.CheckInLng, &a.CheckInNote, &a.CheckInStatus,
			&a.CheckOutAt, &a.CheckOutPhoto, &a.CheckOutLat, &a.CheckOutLng, &a.CheckOutNote, &a.CheckOutStatus,
		); err != nil {
			continue
		}
		list = append(list, a)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": list, "total": total, "page": page, "limit": limit,
	})
}

// GET /api/admin/attendance?date=&search=&page=&limit=
func handleAdminAttendance(w http.ResponseWriter, r *http.Request) {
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
		dateStr := q.Get("date")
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

	where := "WHERE 1=1"
	args := []any{}
	argIdx := 1
	if dateStr != "" {
		where += fmt.Sprintf(" AND a.attendance_date=$%d", argIdx)
		args = append(args, dateStr)
		argIdx++
	}
	if search != "" {
		where += fmt.Sprintf(" AND (u.full_name ILIKE $%d OR u.email ILIKE $%d)", argIdx, argIdx)
		args = append(args, "%"+search+"%")
		argIdx++
	}

	var total int
	_ = db.QueryRow(context.Background(),
		fmt.Sprintf(`SELECT COUNT(*) FROM attendances a JOIN users u ON u.id=a.user_id %s`, where),
		args...).Scan(&total)

	query := fmt.Sprintf(`
		SELECT a.id, a.user_id, u.full_name, u.email, to_char(a.attendance_date,'YYYY-MM-DD'),
		       a.check_in_at, a.check_in_photo, a.check_in_lat, a.check_in_lng, a.check_in_note, a.check_in_status,
		       a.check_out_at, a.check_out_photo, a.check_out_lat, a.check_out_lng, a.check_out_note, a.check_out_status
		FROM attendances a JOIN users u ON u.id=a.user_id
		%s ORDER BY a.attendance_date DESC, a.id DESC LIMIT $%d OFFSET $%d
	`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := db.Query(context.Background(), query, args...)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()
	list := []Attendance{}
	for rows.Next() {
		var a Attendance
		if err := rows.Scan(
			&a.ID, &a.UserID, &a.UserFullName, &a.UserEmail, &a.AttendanceDate,
			&a.CheckInAt, &a.CheckInPhoto, &a.CheckInLat, &a.CheckInLng, &a.CheckInNote, &a.CheckInStatus,
			&a.CheckOutAt, &a.CheckOutPhoto, &a.CheckOutLat, &a.CheckOutLng, &a.CheckOutNote, &a.CheckOutStatus,
		); err != nil {
			continue
		}
		list = append(list, a)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": list, "total": total, "page": page, "limit": limit, "date": dateStr,
	})
}

var _ = json.Marshal