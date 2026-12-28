package main

import "time"

const (
	maxSessionsPerUser = 2
	idleTimeout        = 30 * time.Minute
	sessionTTL         = 7 * 24 * time.Hour
	rememberSessionTTL = 30 * 24 * time.Hour
)

const (
	ReasonSessionLimit    = "SESSION_LIMIT"
	ReasonForceLogout     = "FORCE_LOGOUT"
	ReasonIdleTimeout     = "IDLE_TIMEOUT"
	ReasonPasswordChanged = "PASSWORD_CHANGED"
	ReasonAdminReset      = "ADMIN_RESET"
)

const (
	AttendanceHadir     = "hadir"
	AttendanceTelat     = "telat"
	AttendanceIzin      = "izin"
	AttendanceSakit     = "sakit"
	AttendanceTidakHadir = "tidak_hadir"

	CheckoutTepat     = "tepat"
	CheckoutPotong    = "potong"
	CheckoutTidakAbsen = "tidak_absen"

	PenaltyAmount = 100000

	ReasonPenaltyNoCheckout = "PENALTY_NO_CHECKOUT"
	ReasonPenaltyLateCheckout = "PENALTY_LATE_CHECKOUT"
	ReasonPenaltyLateCheckIn = "PENALTY_LATE_CHECKIN"
	ReasonPenaltyAbsent = "PENALTY_ABSENT"
	ReasonBalanceTopup = "BALANCE_TOPUP"
	ReasonBalanceSet = "BALANCE_SET"
)

type User struct {
	ID        int64   `json:"id"`
	Email     string  `json:"email"`
	FullName  string  `json:"full_name"`
	Role      string  `json:"role"`
	Gender    string  `json:"gender"`
	BirthDate *string `json:"birth_date"`
	City      string  `json:"city"`
	Bio       string  `json:"bio"`
	AvatarURL string  `json:"avatar_url"`
	Balance   int64   `json:"balance"`
	CreatedAt string  `json:"created_at"`
}

type SessionInfo struct {
	ID             int64     `json:"id"`
	UserID         int64     `json:"user_id"`
	Email          string    `json:"email"`
	FullName       string    `json:"full_name"`
	Role           string    `json:"role"`
	UserAgent      string    `json:"user_agent"`
	LastActivityAt time.Time `json:"last_activity_at"`
	CreatedAt      time.Time `json:"created_at"`
	ExpiresAt      time.Time `json:"expires_at"`
	IsCurrent      bool      `json:"is_current"`
}

type AuditLog struct {
	ID        int64     `json:"id"`
	ActorID   *int64    `json:"actor_id"`
	ActorName string    `json:"actor_name"`
	Action    string    `json:"action"`
	Target    string    `json:"target"`
	Detail    string    `json:"detail"`
	CreatedAt time.Time `json:"created_at"`
}

type AttendanceSettings struct {
	CheckInStart      string `json:"checkin_start"`
	CheckInEnd        string `json:"checkin_end"`
	LateEnd           string `json:"late_end"`
	CheckOutStart     string `json:"checkout_start"`
	CheckOutEnd       string `json:"checkout_end"`
	LateCheckoutCutoff string `json:"late_checkout_cutoff"`
	WorkDays          string `json:"work_days"`
}

type Attendance struct {
	ID             int64      `json:"id"`
	UserID         int64      `json:"user_id"`
	UserFullName   string     `json:"user_full_name,omitempty"`
	UserEmail      string     `json:"user_email,omitempty"`
	AttendanceDate string     `json:"attendance_date"`
	CheckInAt      *time.Time `json:"check_in_at"`
	CheckInPhoto   string     `json:"check_in_photo"`
	CheckInLat     *float64   `json:"check_in_lat"`
	CheckInLng     *float64   `json:"check_in_lng"`
	CheckInNote    string     `json:"check_in_note"`
	CheckInStatus  string     `json:"check_in_status"`
	CheckOutAt     *time.Time `json:"check_out_at"`
	CheckOutPhoto  string     `json:"check_out_photo"`
	CheckOutLat    *float64   `json:"check_out_lat"`
	CheckOutLng    *float64   `json:"check_out_lng"`
	CheckOutNote   string     `json:"check_out_note"`
	CheckOutStatus string     `json:"check_out_status"`
}

type BalanceTransaction struct {
	ID        int64     `json:"id"`
	UserID    int64     `json:"user_id"`
	Amount    int64     `json:"amount"`
	Reason    string    `json:"reason"`
	Detail    string    `json:"detail"`
	CreatedAt time.Time `json:"created_at"`
}

type SystemTimeInfo struct {
	CurrentTime *time.Time `json:"current_time"`
	ServerTime  time.Time  `json:"server_time"`
	IsOverride  bool       `json:"is_override"`
	DayName     string     `json:"day_name"`
	IsWorkDay   bool       `json:"is_work_day"`
}