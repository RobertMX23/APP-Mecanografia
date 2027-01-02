package httpapi_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/adapters"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/httpapi"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/repo"
)

func newTestServer() (*httpapi.Server, *adapters.NoopTelemetryPublisher) {
	store := repo.NewInMemoryRepository(repo.DefaultSeedCapsules())
	pub := adapters.NewNoopTelemetryPublisher()
	auth := adapters.NewStaticJWTVerifier(map[string]domain.AuthenticatedUser{
		"valid-jwt": {
			UserID:      "user-001",
			Email:       "dev@app-mecanografia.dev",
			DisplayName: "Roberto Garcia",
		},
		"user-2-jwt": {
			UserID:      "user-002",
			Email:       "alumno@app-mecanografia.dev",
			DisplayName: "Alumno Dos",
		},
		"outsider-jwt": {
			UserID:      "user-999",
			Email:       "outsider@other-tenant.dev",
			DisplayName: "External User",
		},
	})
	return httpapi.NewServer(store, pub, auth), pub
}

func TestHealthzAndCapsulesFilter(t *testing.T) {
	srv, _ := newTestServer()

	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /healthz, got %d", rec.Code)
	}

	rec = httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/capsules?track=codigo&lang=en", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /v1/capsules, got %d", rec.Code)
	}
	var body struct {
		Count    int              `json:"count"`
		Capsules []domain.Capsule `json:"capsules"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode error: %v", err)
	}
	if body.Count != 1 || body.Capsules[0].TrackType != "codigo" {
		t.Fatalf("expected 1 codigo capsule, got %+v", body)
	}
}

func TestAuthMiddlewareRejectsMissingJWT(t *testing.T) {
	srv, _ := newTestServer()
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/users/me/dashboard", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without JWT, got %d", rec.Code)
	}
}

func TestMergeGuestACIDAndIdempotency(t *testing.T) {
	srv, _ := newTestServer()

	payload := domain.MergeGuestRequest{
		GuestID: "guest-abc",
		Profile: domain.KeyboardProfile{
			ProfileID:        "prof-1",
			PhysicalStandard: "ISO",
			LayoutID:         "es-LA-qwerty",
			CharsetMode:      "unicode",
			IsDefault:        true,
		},
		Sessions: []domain.TypingSessionRecord{
			{
				SessionID:      "sess-merge-1",
				CapsuleID:      "11111111-1111-4111-8111-111111111101",
				ErrorPolicy:    "flow",
				GrossWPM:       45.0,
				NetWPM:         42.5,
				AccuracyPct:    97.5,
				IntegrityScore: 0.98,
				IsCertifiable:  true,
			},
		},
	}

	raw, _ := json.Marshal(payload)

	// 1st call inserts 1 session
	req1 := httptest.NewRequest(http.MethodPost, "/v1/auth/merge-guest", bytes.NewReader(raw))
	req1.Header.Set("Authorization", "Bearer valid-jwt")
	rec1 := httptest.NewRecorder()
	srv.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusOK {
		t.Fatalf("expected 200 on first merge-guest, got %d: %s", rec1.Code, rec1.Body.String())
	}
	var resp1 domain.MergeGuestResponse
	_ = json.Unmarshal(rec1.Body.Bytes(), &resp1)
	if !resp1.ProfileUpserted || resp1.InsertedCount != 1 || resp1.SkippedCount != 0 {
		t.Fatalf("unexpected first merge response: %+v", resp1)
	}

	// 2nd identical retry must be idempotent (0 inserted, 1 skipped)
	req2 := httptest.NewRequest(http.MethodPost, "/v1/auth/merge-guest", bytes.NewReader(raw))
	req2.Header.Set("Authorization", "Bearer valid-jwt")
	rec2 := httptest.NewRecorder()
	srv.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200 on retry merge-guest, got %d", rec2.Code)
	}
	var resp2 domain.MergeGuestResponse
	_ = json.Unmarshal(rec2.Body.Bytes(), &resp2)
	if resp2.InsertedCount != 0 || resp2.SkippedCount != 1 {
		t.Fatalf("expected idempotent retry (0 inserted, 1 skipped), got %+v", resp2)
	}

	// Dashboard reflects merged session with AIP-148 display_name
	dashReq := httptest.NewRequest(http.MethodGet, "/v1/users/me/dashboard", nil)
	dashReq.Header.Set("Authorization", "Bearer valid-jwt")
	dashRec := httptest.NewRecorder()
	srv.ServeHTTP(dashRec, dashReq)
	if dashRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on dashboard, got %d", dashRec.Code)
	}
	var dash domain.UserDashboardResponse
	_ = json.Unmarshal(dashRec.Body.Bytes(), &dash)
	if dash.TotalSessions != 1 || dash.DisplayName != "Roberto Garcia" || !dash.BadgeEligible {
		t.Fatalf("unexpected dashboard payload: %+v", dash)
	}
}

func TestCreateSessionIdempotentAndTelemetryPublish(t *testing.T) {
	srv, pub := newTestServer()

	reqBody := domain.CreateSessionRequest{
		Session: domain.TypingSessionRecord{
			SessionID:      "sess-uuid-999",
			ProfileID:      "prof-1",
			CapsuleID:      "11111111-1111-4111-8111-111111111101",
			ErrorPolicy:    "flow",
			GrossWPM:       60.0,
			NetWPM:         58.0,
			AccuracyPct:    98.0,
			IntegrityScore: 0.95,
			IsCertifiable:  true,
		},
		KeystrokeBatch: []domain.KeystrokeEvent{
			{SeqIdx: 0, PhysicalCode: "KeyJ", ExpectedChar: "j", ActualChar: "j", IsCorrect: true},
		},
	}
	raw, _ := json.Marshal(reqBody)

	// 1st POST -> 202 Accepted, deduplicated=false
	r1 := httptest.NewRequest(http.MethodPost, "/v1/sessions", bytes.NewReader(raw))
	r1.Header.Set("Authorization", "Bearer valid-jwt")
	r1.Header.Set("Idempotency-Key", "sess-uuid-999")
	w1 := httptest.NewRecorder()
	srv.ServeHTTP(w1, r1)
	if w1.Code != http.StatusAccepted {
		t.Fatalf("expected 202 Accepted, got %d", w1.Code)
	}
	var resp1 domain.CreateSessionResponse
	_ = json.Unmarshal(w1.Body.Bytes(), &resp1)
	if !resp1.Accepted || resp1.Deduplicated {
		t.Fatalf("expected fresh acceptance, got %+v", resp1)
	}
	if pub.PublishedCount("sess-uuid-999") != 1 {
		t.Fatalf("expected 1 keystroke published to TelemetryPublisherPort")
	}

	// 2nd POST with same session_id -> 202 Accepted, deduplicated=true
	r2 := httptest.NewRequest(http.MethodPost, "/v1/sessions", bytes.NewReader(raw))
	r2.Header.Set("Authorization", "Bearer valid-jwt")
	w2 := httptest.NewRecorder()
	srv.ServeHTTP(w2, r2)
	var resp2 domain.CreateSessionResponse
	_ = json.Unmarshal(w2.Body.Bytes(), &resp2)
	if !resp2.Accepted || !resp2.Deduplicated {
		t.Fatalf("expected deduplicated=true on replay, got %+v", resp2)
	}
}

func TestGetGhostTrackEndpoint(t *testing.T) {
	srv, _ := newTestServer()
	req := httptest.NewRequest(http.MethodGet, "/v1/ghosts/seed-fund-01", nil)
	w := httptest.NewRecorder()
	srv.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK for GET /v1/ghosts/{capsuleId}, got %d", w.Code)
	}
	var ghost domain.GhostTrackResponse
	if err := json.Unmarshal(w.Body.Bytes(), &ghost); err != nil {
		t.Fatalf("decode ghost response: %v", err)
	}
	if ghost.CapsuleID != "seed-fund-01" || ghost.NetWPM <= 0 || len(ghost.Keyframes) < 2 {
		t.Fatalf("unexpected ghost track response: %+v", ghost)
	}
}

func TestCertificationChallengeAtomicConsumeAnd409Conflict(t *testing.T) {
	srv, _ := newTestServer()

	// 1. Issue challenge (201 Created)
	body := []byte(`{"track_type":"fundamentos","profile_id":"prof-1","ttl_seconds":60}`)
	req := httptest.NewRequest(http.MethodPost, "/v1/certifications/challenges", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer valid-jwt")
	w := httptest.NewRecorder()
	srv.ServeHTTP(w, req)

	if w.Code != http.StatusCreated {
		t.Fatalf("expected 201 Created, got %d: %s", w.Code, w.Body.String())
	}
	var ch domain.CertificationChallenge
	if err := json.Unmarshal(w.Body.Bytes(), &ch); err != nil {
		t.Fatalf("decode challenge: %v", err)
	}
	if ch.ChallengeID == "" || ch.CapsuleID == "" || !ch.ExpireTime.After(ch.CreateTime) {
		t.Fatalf("invalid challenge payload: %+v", ch)
	}

	// 2. Concurrent replay attack (10 goroutines) -> MUST yield exactly 1x 200 OK and 9x 409 Conflict
	const workers = 10
	var wg sync.WaitGroup
	var mu sync.Mutex
	okCount := 0
	conflictCount := 0

	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			creq := httptest.NewRequest(http.MethodPost, "/v1/certifications/challenges/"+ch.ChallengeID+"/consume", nil)
			creq.Header.Set("Authorization", "Bearer valid-jwt")
			cw := httptest.NewRecorder()
			srv.ServeHTTP(cw, creq)

			mu.Lock()
			defer mu.Unlock()
			switch cw.Code {
			case http.StatusOK:
				okCount++
			case http.StatusConflict:
				conflictCount++
			default:
				t.Errorf("unexpected status during concurrent consume: %d", cw.Code)
			}
		}()
	}
	wg.Wait()

	if okCount != 1 || conflictCount != workers-1 {
		t.Fatalf("atomic consume failed: ok=%d conflict=%d (expected 1 and %d)", okCount, conflictCount, workers-1)
	}
}

func TestCertificationVerifyEd25519AndAntiBot(t *testing.T) {
	srv, _ := newTestServer()

	// Helper to issue a fresh challenge
	issue := func() string {
		req := httptest.NewRequest(http.MethodPost, "/v1/certifications/challenges", bytes.NewReader([]byte(`{"track_type":"fundamentos","ttl_seconds":60}`)))
		req.Header.Set("Authorization", "Bearer valid-jwt")
		w := httptest.NewRecorder()
		srv.ServeHTTP(w, req)
		var ch domain.CertificationChallenge
		_ = json.Unmarshal(w.Body.Bytes(), &ch)
		return ch.ChallengeID
	}

	// 1. Human keystroke cadence -> 201 Created + GET /v1/badges/{id}/verify -> verified=true
	humanPattern := []float64{130, 185, 115, 220, 145, 195, 125, 240, 160, 110}
	humanBatch := make([]domain.KeystrokeEvent, 0, 22)
	ts := 1000.0
	for i := 0; i < 22; i++ {
		iki := 0.0
		if i > 0 {
			iki = humanPattern[i%len(humanPattern)]
			ts += iki
		}
		humanBatch = append(humanBatch, domain.KeystrokeEvent{
			SeqIdx: i, TimestampMs: ts, IKIMs: iki, PhysicalCode: "KeyJ", ExpectedChar: "j", ActualChar: "j", IsCorrect: true, CaretIndex: i,
		})
	}
	ch1 := issue()
	vBody, _ := json.Marshal(domain.VerifyCertificationRequest{
		ChallengeID: ch1, TrackType: "fundamentos", PhysicalStandard: "ISO", KeystrokeBatch: humanBatch,
	})
	vReq := httptest.NewRequest(http.MethodPost, "/v1/certifications/verify", bytes.NewReader(vBody))
	vReq.Header.Set("Authorization", "Bearer valid-jwt")
	vW := httptest.NewRecorder()
	srv.ServeHTTP(vW, vReq)
	if vW.Code != http.StatusCreated {
		t.Fatalf("expected 201 Created for valid human cert, got %d: %s", vW.Code, vW.Body.String())
	}
	var issued domain.BadgeVerifyResponse
	_ = json.Unmarshal(vW.Body.Bytes(), &issued)
	if !issued.Verified || issued.BadgeID == "" || issued.SignatureHash == "" {
		t.Fatalf("unexpected badge response: %+v", issued)
	}

	// Public verification endpoint (no Authorization header)
	pReq := httptest.NewRequest(http.MethodGet, "/v1/badges/"+issued.BadgeID+"/verify", nil)
	pW := httptest.NewRecorder()
	srv.ServeHTTP(pW, pReq)
	if pW.Code != http.StatusOK {
		t.Fatalf("expected 200 OK on public badge verify, got %d", pW.Code)
	}
	var verified domain.BadgeVerifyResponse
	_ = json.Unmarshal(pW.Body.Bytes(), &verified)
	if !verified.Verified || verified.BadgeID != issued.BadgeID {
		t.Fatalf("expected public badge verified=true, got %+v", verified)
	}

	// 2. Macro bot (fixed 100ms intervals -> stddev 0) -> 422 Unprocessable Entity
	botBatch := make([]domain.KeystrokeEvent, 0, 22)
	ts = 1000.0
	for i := 0; i < 22; i++ {
		iki := 0.0
		if i > 0 {
			iki = 100.0
			ts += iki
		}
		botBatch = append(botBatch, domain.KeystrokeEvent{
			SeqIdx: i, TimestampMs: ts, IKIMs: iki, PhysicalCode: "KeyJ", ExpectedChar: "j", ActualChar: "j", IsCorrect: true, CaretIndex: i,
		})
	}
	ch2 := issue()
	bBody, _ := json.Marshal(domain.VerifyCertificationRequest{
		ChallengeID: ch2, TrackType: "fundamentos", PhysicalStandard: "ISO", KeystrokeBatch: botBatch,
	})
	bReq := httptest.NewRequest(http.MethodPost, "/v1/certifications/verify", bytes.NewReader(bBody))
	bReq.Header.Set("Authorization", "Bearer valid-jwt")
	bW := httptest.NewRecorder()
	srv.ServeHTTP(bW, bReq)
	if bW.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 Unprocessable Entity for macro bot, got %d: %s", bW.Code, bW.Body.String())
	}
}

func TestMultiTenantRBACAndOrgAnalytics(t *testing.T) {
	srv, _ := newTestServer()

	// 1. Owner creates a Bootcamp tenant
	reqCreate := httptest.NewRequest(
		http.MethodPost,
		"/v1/orgs",
		strings.NewReader(`{"slug":"bootcamp-alpha","display_name":"Bootcamp Alpha","plan_tier":"bootcamp"}`),
	)
	reqCreate.Header.Set("Authorization", "Bearer valid-jwt")
	wCreate := httptest.NewRecorder()
	srv.ServeHTTP(wCreate, reqCreate)
	if wCreate.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating org, got %d: %s", wCreate.Code, wCreate.Body.String())
	}
	var org domain.OrganizationRecord
	_ = json.Unmarshal(wCreate.Body.Bytes(), &org)
	if org.OrgID == "" || org.Role != "owner" {
		t.Fatalf("unexpected org response: %+v", org)
	}

	// 2. Owner adds user-002 as "member"
	reqAdd := httptest.NewRequest(
		http.MethodPost,
		"/v1/orgs/"+org.OrgID+"/members",
		strings.NewReader(`{"user_id":"user-002","display_name":"Alumno Dos","role":"member"}`),
	)
	reqAdd.Header.Set("Authorization", "Bearer valid-jwt")
	wAdd := httptest.NewRecorder()
	srv.ServeHTTP(wAdd, reqAdd)
	if wAdd.Code != http.StatusCreated {
		t.Fatalf("expected 201 adding member, got %d: %s", wAdd.Code, wAdd.Body.String())
	}

	// 3. Owner queries org analytics -> 200 OK with 2 members
	reqOwner := httptest.NewRequest(http.MethodGet, "/v1/orgs/"+org.OrgID+"/analytics", nil)
	reqOwner.Header.Set("Authorization", "Bearer valid-jwt")
	wOwner := httptest.NewRecorder()
	srv.ServeHTTP(wOwner, reqOwner)
	if wOwner.Code != http.StatusOK {
		t.Fatalf("expected 200 for owner analytics, got %d: %s", wOwner.Code, wOwner.Body.String())
	}
	var analytics domain.OrgAnalyticsResponse
	_ = json.Unmarshal(wOwner.Body.Bytes(), &analytics)
	if analytics.MemberCount != 2 || analytics.CallerRole != "owner" {
		t.Fatalf("unexpected analytics payload: %+v", analytics)
	}

	// 4. Member (user-002) tries to view analytics -> 403 Forbidden
	reqMember := httptest.NewRequest(http.MethodGet, "/v1/orgs/"+org.OrgID+"/analytics", nil)
	reqMember.Header.Set("Authorization", "Bearer user-2-jwt")
	wMember := httptest.NewRecorder()
	srv.ServeHTTP(wMember, reqMember)
	if wMember.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden for member role, got %d", wMember.Code)
	}

	// 5. Outsider (user-999 from another tenant) tries to view analytics -> 403 Forbidden
	reqOut := httptest.NewRequest(http.MethodGet, "/v1/orgs/"+org.OrgID+"/analytics", nil)
	reqOut.Header.Set("Authorization", "Bearer outsider-jwt")
	wOut := httptest.NewRecorder()
	srv.ServeHTTP(wOut, reqOut)
	if wOut.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden for cross-tenant outsider, got %d", wOut.Code)
	}
}
