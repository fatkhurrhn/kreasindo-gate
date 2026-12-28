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