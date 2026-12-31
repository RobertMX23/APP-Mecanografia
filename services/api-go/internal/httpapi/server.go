// Package httpapi exposes Contract-First REST v1 handlers for services/api-go.
//
// @adr ADR-0003, ADR-0004, ADR-0006
// @contract contracts/openapi/v1.yaml
package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"log"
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
	s.mux.HandleFunc("GET /v1/ghosts/{capsuleId}", s.handleGetGhost)
	s.mux.Handle("GET /v1/users/me/dashboard", s.requireAuth(http.HandlerFunc(s.handleUserDashboard)))
	s.mux.Handle("POST /v1/auth/merge-guest", s.requireAuth(http.HandlerFunc(s.handleMergeGuest)))
	s.mux.Handle("POST /v1/sessions", s.requireAuth(http.HandlerFunc(s.handleCreateSession)))
	s.mux.Handle("POST /v1/certifications/challenges", s.requireAuth(http.HandlerFunc(s.handleCreateChallenge)))
	s.mux.Handle("POST /v1/certifications/challenges/{challengeId}/consume", s.requireAuth(http.HandlerFunc(s.handleConsumeChallenge)))

	return s
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (sr *statusRecorder) WriteHeader(code int) {
	sr.status = code
	sr.ResponseWriter.WriteHeader(code)
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
	s.mux.ServeHTTP(rec, r)

	// Structured JSON access log for Cloud Logging (NFR-08: zero tokens / zero PII)
	severity := "INFO"
	if rec.status >= 500 {
		severity = "ERROR"
	} else if rec.status >= 400 {
		severity = "WARNING"
	}
	entry, _ := json.Marshal(map[string]any{
		"severity":   severity,
		"method":     r.Method,
		"path":       r.URL.Path,
		"status":     rec.status,
		"latency_ms": time.Since(start).Milliseconds(),
		"timestamp":  time.Now().UTC().Format(time.RFC3339Nano),
	})
	log.Println(string(entry))
}

func (s *Server) handleHealthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"service":     "api-go",
		"update_time": time.Now().UTC(),
	})
}

func (s *Server) handleGetGhost(w http.ResponseWriter, r *http.Request) {
	capsuleID := strings.TrimSpace(r.PathValue("capsuleId"))
	if capsuleID == "" {
		writeError(w, http.StatusBadRequest, "capsuleId is required")
		return
	}

	// Find capsule length from catalog seed (fallback to 60 graphemes)
	graphemeCount := 60
	targetWPM := 45.0
	if capsules, err := s.repo.ListCapsules(r.Context(), domain.CapsuleFilter{}); err == nil {
		for _, c := range capsules {
			if c.CapsuleID == capsuleID {
				if c.GraphemeCount > 0 {
					graphemeCount = c.GraphemeCount
				}
				if c.DifficultyLevel >= 4 {
					targetWPM = 55.0
				}
				break
			}
		}
	}

	msPerChar := 60000.0 / (targetWPM * 5.0)
	frames := make([]domain.GhostKeyframe, 0, graphemeCount+1)
	for i := 0; i <= graphemeCount; i++ {
		frames = append(frames, domain.GhostKeyframe{
			ElapsedMs:  int(float64(i) * msPerChar),
			CaretIndex: i,
		})
	}

	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, domain.GhostTrackResponse{
		GhostID:         "ghost-" + capsuleID,
		CapsuleID:       capsuleID,
		NetWPM:          targetWPM,
		Label:           "Ghost Pacer (" + strconv.Itoa(int(targetWPM)) + " WPM)",
		TimelineBlobURI: "cdn://ghosts/" + capsuleID + ".json",
		Keyframes:       frames,
		UpdateTime:      time.Now().UTC(),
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

	resp, err := s.repo.MergeGuestACID(r.Context(), user, req)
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

	inserted, err := s.repo.InsertSessionIdempotent(r.Context(), user, req.Session)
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

func (s *Server) handleCreateChallenge(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req domain.CreateChallengeRequest
	_ = json.NewDecoder(r.Body).Decode(&req)

	ch, err := s.repo.CreateCertificationChallenge(r.Context(), user, req)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, ch)
}

func (s *Server) handleConsumeChallenge(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	challengeID := strings.TrimSpace(r.PathValue("challengeId"))
	if challengeID == "" {
		writeError(w, http.StatusBadRequest, "challengeId is required")
		return
	}
	capsuleID, err := s.repo.ConsumeCertificationChallenge(r.Context(), user, challengeID)
	if err != nil {
		if errors.Is(err, domain.ErrChallengeConflict) {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, domain.ConsumeChallengeResponse{
		ChallengeID: challengeID,
		CapsuleID:   capsuleID,
		Consumed:    true,
		UpdateTime:  time.Now().UTC(),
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
