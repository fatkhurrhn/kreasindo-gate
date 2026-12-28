package main

import "time"

const (
	maxSessionsPerUser = 2
	idleTimeout        = 30 * time.Minute
	sessionTTL         = 7 * 24 * time.Hour
)

const (
	ReasonSessionLimit    = "SESSION_LIMIT"
	ReasonForceLogout     = "FORCE_LOGOUT"
	ReasonIdleTimeout     = "IDLE_TIMEOUT"
	ReasonPasswordChanged = "PASSWORD_CHANGED"
	ReasonAdminReset      = "ADMIN_RESET"
)

type User struct {
	ID       int64  `json:"id"`
	Email    string `json:"email"`
	Username string `json:"username"`
	Role     string `json:"role"`
}

type SessionInfo struct {
	ID             int64     `json:"id"`
	UserID         int64     `json:"user_id"`
	Email          string    `json:"email"`
	Username       string    `json:"username"`
	Role           string    `json:"role"`
	UserAgent      string    `json:"user_agent"`
	LastActivityAt time.Time `json:"last_activity_at"`
	CreatedAt      time.Time `json:"created_at"`
	ExpiresAt      time.Time `json:"expires_at"`
}