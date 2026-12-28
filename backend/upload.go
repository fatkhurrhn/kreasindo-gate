package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const uploadDir = "/app/uploads"

func ensureUploadDir() {
	_ = os.MkdirAll(uploadDir, 0o755)
}

// POST /api/me/avatar  (multipart form field "avatar")
func handleUploadAvatar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeErr(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	u, _, code := authUser(r)
	if u == nil {
		writeErrCode(w, http.StatusUnauthorized, code, "unauthorized")
		return
	}

	if err := r.ParseMultipartForm(5 << 20); err != nil {
		writeErr(w, http.StatusBadRequest, "file too large or invalid form")
		return
	}
	file, header, err := r.FormFile("avatar")
	if err != nil {
		writeErr(w, http.StatusBadRequest, "avatar field required")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif":
	default:
		writeErr(w, http.StatusBadRequest, "only jpg, png, webp, gif allowed")
		return
	}

	ensureUploadDir()
	filename := fmt.Sprintf("avatar-%d%s", u.ID, ext)
	dstPath := filepath.Join(uploadDir, filename)
	dst, err := os.Create(dstPath)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "cannot save file")
		return
	}
	defer dst.Close()
	if _, err := io.Copy(dst, file); err != nil {
		writeErr(w, http.StatusInternalServerError, "cannot write file")
		return
	}

	url := "/uploads/" + filename
	if _, err := db.Exec(context.Background(),
		`UPDATE users SET avatar_url=$1 WHERE id=$2`, url, u.ID); err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	logAudit(u.ID, u.FullName, "UPLOAD_AVATAR", u.FullName, url)
	writeJSON(w, http.StatusOK, map[string]string{"avatar_url": url})
}

// Handler static file untuk /uploads/
func handleStaticUploads(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/uploads/")
	if strings.Contains(path, "..") {
		http.NotFound(w, r)
		return
	}
	http.ServeFile(w, r, filepath.Join(uploadDir, path))
}