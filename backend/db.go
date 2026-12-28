package main

import (
	"context"
	"errors"
	"log"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

var (
	db        *pgxpool.Pool
	jwtSecret []byte
)

func initDB() error {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return errors.New("DATABASE_URL is required")
	}
	pool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		return err
	}
	if err := pool.Ping(context.Background()); err != nil {
		return err
	}
	db = pool
	return nil
}

func seedAdmin() error {
	email := os.Getenv("ADMIN_EMAIL")
	username := os.Getenv("ADMIN_USERNAME")
	password := os.Getenv("ADMIN_PASSWORD")
	if email == "" || username == "" || password == "" {
		return errors.New("ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD required")
	}
	var exists bool
	if err := db.QueryRow(context.Background(),
		`SELECT EXISTS(SELECT 1 FROM users WHERE role='admin')`).Scan(&exists); err != nil {
		return err
	}
	if exists {
		log.Println("admin already exists, skipping seed")
		return nil
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = db.Exec(context.Background(),
		`INSERT INTO users (email, username, password_hash, role) VALUES ($1,$2,$3,'admin')`,
		email, username, string(hash))
	if err == nil {
		log.Printf("seeded admin %s (%s)", username, email)
	}
	return err
}

func recordRevocation(tokenHash, reason string) {
	_, _ = db.Exec(context.Background(), `
		INSERT INTO session_revocations (token_hash, reason, expires_at)
		VALUES ($1, $2, NOW() + INTERVAL '1 day')
		ON CONFLICT (token_hash) DO UPDATE SET reason = EXCLUDED.reason, expires_at = EXCLUDED.expires_at
	`, tokenHash, reason)
}

func cleanupRevocations() {
	_, _ = db.Exec(context.Background(), `DELETE FROM session_revocations WHERE expires_at < NOW()`)
}