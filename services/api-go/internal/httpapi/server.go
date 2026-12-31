// Package httpapi exposes Contract-First REST v1 handlers for services/api-go.
//
// @adr ADR-0003, ADR-0004, ADR-0006
// @contract contracts/openapi/v1.yaml
package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/ports"
)

type ctxKeyUser struct{}

// Server wires HTTP routes to Hexagonal Architecture ports.
type Server struct {
	repo      ports.RepositoryPort
	telemetry ports.TelemetryPublisherPort
	auth      ports.AuthVerifierPort
	mux       *http.ServeMux
}

// NewServer registers all Sprint 3 MVP endpoints from contracts/openapi/v1.yaml.
func NewServer(
	repo ports.RepositoryPort,
	telemetry ports.TelemetryPublisherPort,
	auth ports.AuthVerifierPort,
) *Server {
	s := &Server{
		repo:      repo,
		telemetry: telemetry,
		auth:      auth,
		mux:       http.NewServeMux(),
	}

	s.mux.HandleFunc("GET /healthz", s.handleHealthz)
	s.mux.HandleFunc("GET /v1/capsules", s.handleListCapsules)
	s.mux.Handle("GET /v1/users/me/dashboard", s.requireAuth(http.HandlerFunc(s.handleUserDashboard)))
	s.mux.Handle("POST /v1/auth/merge-guest", s.requireAuth(http.HandlerFunc(s.handleMergeGuest)))
	s.mux.Handle("POST /v1/sessions", s.requireAuth(http.HandlerFunc(s.handleCreateSession)))

	return s
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	s.mux.ServeHTTP(w, r)
}

func (s *Server) handleHealthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"service":     "api-go",
		"update_time": time.Now().UTC(),
	})
}

func (s *Server) handleListCapsules(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	diff := 0
	if raw := q.Get("difficulty"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed < 1 || parsed > 10 {
			writeError(w, http.StatusBadRequest, "difficulty must be an integer between 1 and 10")
			return
		}
		diff = parsed
	}

	capsules, err := s.repo.ListCapsules(r.Context(), domain.CapsuleFilter{
		Track:      q.Get("track"),
		Language:   q.Get("lang"),
		Difficulty: diff,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load capsules")
		return
	}

	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, map[string]any{
		"capsules": capsules,
		"count":    len(capsules),
	})
}

func (s *Server) handleUserDashboard(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "authentication required")
		return
	}
	dash, err := s.repo.GetUserDashboard(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load dashboard")
		return
	}
	writeJSON(w, http.StatusOK, dash)
}

func (s *Server) handleMergeGuest(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	var req domain.MergeGuestRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if strings.TrimSpace(req.GuestID) == "" {
		writeError(w, http.StatusBadRequest, "guest_id is required")
		return
	}

	resp, err := s.repo.MergeGuestACID(r.Context(), user.UserID, req)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleCreateSession(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "authentication required")
		return
	}

	var req domain.CreateSessionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}

	// Optional Idempotency-Key fallback if session_id was sent in header
	if req.Session.SessionID == "" {
		req.Session.SessionID = strings.TrimSpace(r.Header.Get("Idempotency-Key"))
	}

	inserted, err := s.repo.InsertSessionIdempotent(r.Context(), user.UserID, req.Session)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	if inserted && len(req.KeystrokeBatch) > 0 && s.telemetry != nil {
		_ = s.telemetry.PublishKeystrokeBatch(r.Context(), req.Session.SessionID, req.KeystrokeBatch)
	}

	writeJSON(w, http.StatusAccepted, domain.CreateSessionResponse{
		SessionID:    req.Session.SessionID,
		Accepted:     true,
		Deduplicated: !inserted,
		CreateTime:   time.Now().UTC(),
	})
}

func (s *Server) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if !strings.HasPrefix(authHeader, "Bearer ") {
			writeError(w, http.StatusUnauthorized, "missing Bearer token")
			return
		}
		token := strings.TrimPrefix(authHeader, "Bearer ")
		user, err := s.auth.VerifyBearerToken(r.Context(), token)
		if err != nil {
			writeError(w, http.StatusUnauthorized, "invalid token")
			return
		}
		ctx := context.WithValue(r.Context(), ctxKeyUser{}, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func userFromContext(ctx context.Context) (domain.AuthenticatedUser, bool) {
	u, ok := ctx.Value(ctxKeyUser{}).(domain.AuthenticatedUser)
	return u, ok
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]any{
		"error": map[string]any{
			"code":    status,
			"message": message,
		},
	})
}
