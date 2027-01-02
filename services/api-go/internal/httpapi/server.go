// Package httpapi exposes Contract-First REST v1 handlers for services/api-go.
//
// @adr ADR-0003, ADR-0004, ADR-0006
// @contract contracts/openapi/v1.yaml
package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/cert"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/ports"
)

type ctxKeyUser struct{}

// Server wires HTTP routes to Hexagonal Architecture ports.
type Server struct {
	repo      ports.RepositoryPort
	telemetry ports.TelemetryPublisherPort
	auth      ports.AuthVerifierPort
	signer    *cert.Ed25519Signer
	mux       *http.ServeMux
}

// NewServer registers all REST v1 endpoints from contracts/openapi/v1.yaml.
func NewServer(
	repo ports.RepositoryPort,
	telemetry ports.TelemetryPublisherPort,
	auth ports.AuthVerifierPort,
) *Server {
	s := &Server{
		repo:      repo,
		telemetry: telemetry,
		auth:      auth,
		signer:    cert.NewEd25519Signer(os.Getenv("BADGE_ED25519_PRIVATE_KEY")),
		mux:       http.NewServeMux(),
	}

	s.mux.HandleFunc("GET /healthz", s.handleHealthz)
	s.mux.HandleFunc("GET /v1/capsules", s.handleListCapsules)
	s.mux.HandleFunc("GET /v1/ghosts/{capsuleId}", s.handleGetGhost)
	s.mux.HandleFunc("GET /v1/badges/{badgeId}/verify", s.handleVerifyBadgePublic)
	s.mux.Handle("GET /v1/users/me/dashboard", s.requireAuth(http.HandlerFunc(s.handleUserDashboard)))
	s.mux.Handle("POST /v1/auth/merge-guest", s.requireAuth(http.HandlerFunc(s.handleMergeGuest)))
	s.mux.Handle("POST /v1/sessions", s.requireAuth(http.HandlerFunc(s.handleCreateSession)))
	s.mux.Handle("POST /v1/certifications/challenges", s.requireAuth(http.HandlerFunc(s.handleCreateChallenge)))
	s.mux.Handle("POST /v1/certifications/challenges/{challengeId}/consume", s.requireAuth(http.HandlerFunc(s.handleConsumeChallenge)))
	s.mux.Handle("POST /v1/certifications/verify", s.requireAuth(http.HandlerFunc(s.handleVerifyCertification)))
	s.mux.Handle("GET /v1/orgs", s.requireAuth(http.HandlerFunc(s.handleListOrgs)))
	s.mux.Handle("POST /v1/orgs", s.requireAuth(http.HandlerFunc(s.handleCreateOrg)))
	s.mux.Handle("POST /v1/orgs/{orgId}/members", s.requireAuth(http.HandlerFunc(s.handleAddOrgMember)))
	s.mux.Handle("GET /v1/orgs/{orgId}/analytics", s.requireAuth(http.HandlerFunc(s.handleOrgAnalytics)))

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

func randomBadgeUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func (s *Server) handleVerifyCertification(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req domain.VerifyCertificationRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	if strings.TrimSpace(req.ChallengeID) == "" {
		writeError(w, http.StatusBadRequest, "challenge_id is required")
		return
	}

	// 1. Atomic challenge consumption (409 Conflict on replay, expiry, or cross-user)
	capsuleID, err := s.repo.ConsumeCertificationChallenge(r.Context(), user, req.ChallengeID)
	if err != nil {
		if errors.Is(err, domain.ErrChallengeConflict) {
			writeError(w, http.StatusConflict, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	// 2. Synchronous Zero-Trust IKI evaluation (< 50 ms, ADR-0005)
	report := cert.EvaluateIKISync(req.KeystrokeBatch)
	if !report.Passed {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{
			"error": map[string]any{
				"code":            http.StatusUnprocessableEntity,
				"message":         "certification rejected by anti-cheat IKI / accuracy policy",
				"reason":          report.Reason,
				"integrity_score": report.IntegrityScore,
				"accuracy_pct":    report.AccuracyPct,
			},
		})
		return
	}

	// 3. Sign Open Badges 3.0 credential with Ed25519 (0 PII, NFR-08)
	badgeID := randomBadgeUUID()
	sessionID := strings.TrimSpace(req.SessionID)
	if sessionID == "" {
		sessionID = randomBadgeUUID()
	}
	track := strings.TrimSpace(req.TrackType)
	if track == "" {
		track = "fundamentos"
	}
	phys := strings.ToUpper(strings.TrimSpace(req.PhysicalStandard))
	if phys != "ANSI" && phys != "ISO" && phys != "JIS" {
		phys = "ISO"
	}
	issuedAt := time.Now().UTC()
	publicURL := "/v1/badges/" + badgeID + "/verify"

	payload, sigHex, err := s.signer.BuildAndSignOpenBadgeV3(
		badgeID,
		user.DisplayName,
		track,
		phys,
		report.NetWPM,
		report.AccuracyPct,
		publicURL,
		issuedAt,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	badge := domain.SkillBadgeRecord{
		BadgeID:            badgeID,
		UserID:             user.UserID,
		DisplayName:        user.DisplayName,
		SessionID:          sessionID,
		CapsuleID:          capsuleID,
		TrackType:          track,
		PhysicalStandard:   phys,
		NetWPM:             report.NetWPM,
		AccuracyPct:        report.AccuracyPct,
		IntegrityScore:     report.IntegrityScore,
		OpenBadgeV3Payload: payload,
		SignatureHash:      sigHex,
		PublicVerifyURL:    publicURL,
		CreateTime:         issuedAt,
	}
	if err := s.repo.InsertSkillBadge(r.Context(), user, badge); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeJSON(w, http.StatusCreated, domain.BadgeVerifyResponse{
		BadgeID:            badge.BadgeID,
		Verified:           true,
		DisplayName:        badge.DisplayName,
		TrackType:          badge.TrackType,
		PhysicalStandard:   badge.PhysicalStandard,
		NetWPM:             badge.NetWPM,
		AccuracyPct:        badge.AccuracyPct,
		OpenBadgeV3Payload: badge.OpenBadgeV3Payload,
		SignatureHash:      badge.SignatureHash,
		PublicKeyEd25519:   s.signer.PublicKeyBase64(),
		PublicVerifyURL:    badge.PublicVerifyURL,
		CreateTime:         badge.CreateTime,
	})
}

func (s *Server) handleVerifyBadgePublic(w http.ResponseWriter, r *http.Request) {
	badgeID := strings.TrimSpace(r.PathValue("badgeId"))
	if badgeID == "" {
		writeError(w, http.StatusBadRequest, "badgeId is required")
		return
	}
	badge, err := s.repo.GetSkillBadge(r.Context(), badgeID)
	if err != nil {
		if errors.Is(err, domain.ErrBadgeNotFound) {
			writeError(w, http.StatusNotFound, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	verified := s.signer.VerifySignature(badge.OpenBadgeV3Payload, badge.SignatureHash)
	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, domain.BadgeVerifyResponse{
		BadgeID:            badge.BadgeID,
		Verified:           verified,
		DisplayName:        badge.DisplayName,
		TrackType:          badge.TrackType,
		PhysicalStandard:   badge.PhysicalStandard,
		NetWPM:             badge.NetWPM,
		AccuracyPct:        badge.AccuracyPct,
		OpenBadgeV3Payload: badge.OpenBadgeV3Payload,
		SignatureHash:      badge.SignatureHash,
		PublicKeyEd25519:   s.signer.PublicKeyBase64(),
		PublicVerifyURL:    badge.PublicVerifyURL,
		CreateTime:         badge.CreateTime,
	})
}

func (s *Server) handleListOrgs(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	orgs, err := s.repo.ListUserOrganizations(r.Context(), user)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list organizations")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"organizations": orgs,
		"count":         len(orgs),
	})
}

func (s *Server) handleCreateOrg(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	var req domain.CreateOrgRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	org, err := s.repo.CreateOrganization(r.Context(), user, req)
	if err != nil {
		writeError(w, http.StatusConflict, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, org)
}

func (s *Server) handleAddOrgMember(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	orgID := strings.TrimSpace(r.PathValue("orgId"))
	var req domain.AddOrgMemberRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON payload")
		return
	}
	member, err := s.repo.AddOrganizationMember(r.Context(), user, orgID, req)
	if err != nil {
		if errors.Is(err, domain.ErrForbidden) {
			writeError(w, http.StatusForbidden, "RBAC forbidden: requires owner or admin role")
			return
		}
		if errors.Is(err, domain.ErrOrgNotFound) {
			writeError(w, http.StatusNotFound, "organization not found")
			return
		}
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, member)
}

func (s *Server) handleOrgAnalytics(w http.ResponseWriter, r *http.Request) {
	user, ok := userFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	orgID := strings.TrimSpace(r.PathValue("orgId"))
	analytics, err := s.repo.GetOrganizationAnalytics(r.Context(), user, orgID)
	if err != nil {
		if errors.Is(err, domain.ErrForbidden) {
			writeError(w, http.StatusForbidden, "RBAC forbidden: requires owner, admin, or instructor role in this tenant")
			return
		}
		if errors.Is(err, domain.ErrOrgNotFound) {
			writeError(w, http.StatusNotFound, "organization not found")
			return
		}
		writeError(w, http.StatusInternalServerError, "failed to load organization analytics")
		return
	}
	writeJSON(w, http.StatusOK, analytics)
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
