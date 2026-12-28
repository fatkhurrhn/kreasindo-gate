package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	jwtSecret = []byte(os.Getenv("JWT_SECRET"))
	if len(jwtSecret) == 0 {
		log.Fatal("JWT_SECRET is required")
	}

	if err := initDB(); err != nil {
		log.Fatalf("db connect: %v", err)
	}
	defer db.Close()

	cleanupRevocations()

	if err := seedAdmin(); err != nil {
		log.Fatalf("seed admin: %v", err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/health", handleHealth)
	mux.HandleFunc("/api/register", handleRegister)
	mux.HandleFunc("/api/login", handleLogin)
	mux.HandleFunc("/api/logout", handleLogout)
	mux.HandleFunc("/api/me", handleMe)
	mux.HandleFunc("/api/me/username", handleChangeUsername)
	mux.HandleFunc("/api/me/password", handleChangePassword)
	mux.HandleFunc("/api/users", handleListUsers)
	mux.HandleFunc("/api/users/", handleUserAction)
	mux.HandleFunc("/api/admin/sessions", handleAdminSessions)
	mux.HandleFunc("/api/admin/sessions/", handleAdminSessionAction)

	handler := withCORS(mux)
	log.Println("backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", handler))
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}