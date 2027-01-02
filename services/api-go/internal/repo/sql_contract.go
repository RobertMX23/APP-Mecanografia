// Package repo implements RepositoryPort and codifies the exact SQL statements
// governed by contracts/sql/001_init.sql (Contract-First — ADR-0004, ADR-0006).
package repo

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math"
	"strings"
	"sync"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

// Canonical SQL statements synchronized 1:1 with contracts/sql/001_init.sql.
const (
	SQLUpsertKeyboardProfile = `
INSERT INTO keyboard_profiles (profile_id, user_id, physical_standard, layout_id, charset_mode, is_default)
VALUES ($1, $2, $3, $4, $5, $6)
ON CONFLICT (profile_id) DO UPDATE
SET physical_standard = EXCLUDED.physical_standard,
    layout_id = EXCLUDED.layout_id,
    charset_mode = EXCLUDED.charset_mode,
    is_default = EXCLUDED.is_default;`

	SQLInsertTypingSessionIdempotent = `
INSERT INTO typing_sessions (
    session_id, user_id, guest_id, profile_id, capsule_id,
    error_policy, gross_wpm, net_wpm, accuracy_pct,
    integrity_score, is_certifiable, completed_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
ON CONFLICT (session_id) DO NOTHING;`

	SQLInsertCertificationChallenge = `
INSERT INTO certification_challenges (challenge_id, user_id, capsule_id, expires_at)
VALUES ($1, $2, $3, $4);`

	// Contrato Atómico Anti-Race-Condition (ATAM / ADR-0005 / 001_init.sql):
	// 0 filas afectadas => domain.ErrChallengeConflict => HTTP 409 Conflict.
	SQLConsumeChallengeAtomic = `
UPDATE certification_challenges
SET consumed_at = NOW()
WHERE challenge_id = $1
  AND user_id = $2
  AND consumed_at IS NULL
  AND expires_at > NOW()
RETURNING capsule_id::text;`

	SQLInsertSkillBadge = `
INSERT INTO skill_badges (
    badge_id, user_id, session_id, track_type, physical_standard,
    net_wpm, accuracy_pct, open_badge_v3_payload, signature_hash, public_verify_url, issued_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11);`

	SQLGetSkillBadgeByID = `
SELECT
    sb.badge_id::text,
    COALESCE(u.display_name, 'Certified Typist'),
    sb.session_id::text,
    sb.track_type,
    sb.physical_standard,
    sb.net_wpm,
    sb.accuracy_pct,
    sb.open_badge_v3_payload::text,
    sb.signature_hash,
    sb.public_verify_url,
    sb.issued_at
FROM skill_badges sb
JOIN users u ON u.user_id = sb.user_id
WHERE sb.badge_id = $1;`
)

func newRandomUUIDv4() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40 // version 4
	b[8] = (b[8] & 0x3f) | 0x80 // RFC 4122 variant
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func resolveChallengeTTL(seconds int) time.Duration {
	if seconds <= 0 {
		return 300 * time.Second
	}
	if seconds < 1 {
		return 1 * time.Second
	}
	if seconds > 900 {
		return 900 * time.Second
	}
	return time.Duration(seconds) * time.Second
}

func pickChallengeCapsule(capsules []domain.Capsule, track string) domain.Capsule {
	for _, c := range capsules {
		if track != "" && c.TrackType == track {
			return c
		}
	}
	if len(capsules) > 0 {
		return capsules[0]
	}
	return domain.Capsule{
		CapsuleID:       "11111111-1111-4111-8111-111111111101",
		Title:           "Certificación estándar",
		TrackType:       "fundamentos",
		Language:        "es",
		CharsetMode:     "unicode",
		DifficultyLevel: 3,
		RawTextNFC:      "La precisión sostenida construye velocidad real y verificable en cada pulsación.",
		GraphemeCount:   79,
	}
}

var (
	ErrInvalidProfile = errors.New("keyboard profile requires profile_id, physical_standard, layout_id, charset_mode")
	ErrMissingSession = errors.New("session_id and capsule_id are required")
)

type orgMemberEntry struct {
	UserID      string
	DisplayName string
	Role        string
	JoinedAt    time.Time
}

// InMemoryRepository provides a thread-safe ACID reference implementation of
// RepositoryPort for local development and deterministic CI tests.
type InMemoryRepository struct {
	mu         sync.RWMutex
	capsules   []domain.Capsule
	profiles   map[string]domain.KeyboardProfile
	sessions   map[string]domain.TypingSessionRecord
	weakKeys   map[string][]domain.WeakKeyStat
	challenges map[string]domain.CertificationChallenge
	badges     map[string]domain.SkillBadgeRecord
	orgs       map[string]domain.OrganizationRecord
	orgMembers map[string]map[string]orgMemberEntry
}

// NewInMemoryRepository initializes the repository with seed capsules.
func NewInMemoryRepository(seed []domain.Capsule) *InMemoryRepository {
	copied := make([]domain.Capsule, len(seed))
	copy(copied, seed)
	return &InMemoryRepository{
		capsules:   copied,
		profiles:   make(map[string]domain.KeyboardProfile),
		sessions:   make(map[string]domain.TypingSessionRecord),
		weakKeys:   make(map[string][]domain.WeakKeyStat),
		challenges: make(map[string]domain.CertificationChallenge),
		badges:     make(map[string]domain.SkillBadgeRecord),
		orgs:       make(map[string]domain.OrganizationRecord),
		orgMembers: make(map[string]map[string]orgMemberEntry),
	}
}

func (r *InMemoryRepository) ListCapsules(_ context.Context, filter domain.CapsuleFilter) ([]domain.Capsule, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	out := make([]domain.Capsule, 0, len(r.capsules))
	for _, c := range r.capsules {
		if filter.Track != "" && c.TrackType != filter.Track {
			continue
		}
		if filter.Language != "" && c.Language != filter.Language {
			continue
		}
		if filter.Difficulty > 0 && c.DifficultyLevel != filter.Difficulty {
			continue
		}
		out = append(out, c)
	}
	return out, nil
}

// MergeGuestACID enforces ADR-0004 / ATAM ACID order:
// 1) UPSERT keyboard_profiles BEFORE inserting sessions (prevents FK violation).
// 2) INSERT typing_sessions ON CONFLICT (session_id) DO NOTHING (idempotent retries).
func (r *InMemoryRepository) MergeGuestACID(_ context.Context, user domain.AuthenticatedUser, req domain.MergeGuestRequest) (domain.MergeGuestResponse, error) {
	if req.Profile.ProfileID == "" || req.Profile.PhysicalStandard == "" || req.Profile.LayoutID == "" || req.Profile.CharsetMode == "" {
		return domain.MergeGuestResponse{}, ErrInvalidProfile
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	// Step 1: UPSERT keyboard_profiles first
	r.profiles[req.Profile.ProfileID] = req.Profile

	// Step 2: INSERT typing_sessions ON CONFLICT (session_id) DO NOTHING
	inserted := 0
	skipped := 0
	for _, s := range req.Sessions {
		if s.SessionID == "" {
			continue
		}
		if _, exists := r.sessions[s.SessionID]; exists {
			skipped++
			continue
		}
		s.UserID = user.UserID
		s.GuestID = req.GuestID
		if s.ProfileID == "" {
			s.ProfileID = req.Profile.ProfileID
		}
		if s.CreateTime.IsZero() {
			s.CreateTime = time.Now().UTC()
		}
		r.sessions[s.SessionID] = s
		inserted++
	}

	return domain.MergeGuestResponse{
		GuestID:         req.GuestID,
		ProfileUpserted: true,
		InsertedCount:   inserted,
		SkippedCount:    skipped,
		UpdateTime:      time.Now().UTC(),
	}, nil
}

// InsertSessionIdempotent persists a completed session idempotently by session_id UUID.
func (r *InMemoryRepository) InsertSessionIdempotent(_ context.Context, user domain.AuthenticatedUser, session domain.TypingSessionRecord) (bool, error) {
	if session.SessionID == "" || session.CapsuleID == "" {
		return false, ErrMissingSession
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.sessions[session.SessionID]; exists {
		return false, nil
	}
	session.UserID = user.UserID
	if session.CreateTime.IsZero() {
		session.CreateTime = time.Now().UTC()
	}
	r.sessions[session.SessionID] = session
	return true, nil
}

// GetUserDashboard aggregates metrics for GET /v1/users/me/dashboard (AIP-148).
func (r *InMemoryRepository) GetUserDashboard(_ context.Context, user domain.AuthenticatedUser) (domain.UserDashboardResponse, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var (
		total    int
		sumWPM   float64
		sumAcc   float64
		bestWPM  float64
		eligible bool
	)

	completedSet := make(map[string]struct{})
	recent := make([]domain.TypingSessionRecord, 0)
	for _, s := range r.sessions {
		if s.UserID != user.UserID {
			continue
		}
		total++
		sumWPM += s.NetWPM
		sumAcc += s.AccuracyPct
		if s.NetWPM > bestWPM {
			bestWPM = s.NetWPM
		}
		if s.CapsuleID != "" {
			completedSet[s.CapsuleID] = struct{}{}
		}
		if s.IsCertifiable && s.IntegrityScore >= 0.85 && s.AccuracyPct >= 95.0 {
			eligible = true
		}
		recent = append(recent, s)
	}

	completedIDs := make([]string, 0, len(completedSet))
	for id := range completedSet {
		completedIDs = append(completedIDs, id)
	}

	avgWPM := 0.0
	avgAcc := 0.0
	if total > 0 {
		avgWPM = math.Round((sumWPM/float64(total))*100) / 100
		avgAcc = math.Round((sumAcc/float64(total))*100) / 100
	}

	wk := r.weakKeys[user.UserID]
	if wk == nil {
		wk = []domain.WeakKeyStat{}
	}

	displayName := user.DisplayName
	if len(displayName) > 63 {
		displayName = displayName[:63]
	}

	badges := make([]domain.SkillBadgeRecord, 0)
	for _, b := range r.badges {
		if b.UserID == user.UserID {
			badges = append(badges, b)
		}
	}

	return domain.UserDashboardResponse{
		UserID:              user.UserID,
		DisplayName:         displayName,
		TotalSessions:       total,
		AvgNetWPM:           avgWPM,
		AvgAccuracyPct:      avgAcc,
		BestNetWPM:          bestWPM,
		BadgeEligible:       eligible,
		CompletedCapsuleIDs: completedIDs,
		RecentSessions:      recent,
		WeakKeys:            wk,
		Badges:              badges,
		UpdateTime:          time.Now().UTC(),
	}, nil
}

// CreateCertificationChallenge issues a short-lived anti-replay challenge (ADR-0005).
func (r *InMemoryRepository) CreateCertificationChallenge(
	_ context.Context,
	user domain.AuthenticatedUser,
	req domain.CreateChallengeRequest,
) (domain.CertificationChallenge, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	now := time.Now().UTC()
	cap := pickChallengeCapsule(r.capsules, req.TrackType)
	ch := domain.CertificationChallenge{
		ChallengeID: newRandomUUIDv4(),
		UserID:      user.UserID,
		CapsuleID:   cap.CapsuleID,
		Capsule:     cap,
		CreateTime:  now,
		ExpireTime:  now.Add(resolveChallengeTTL(req.TTLSeconds)),
	}
	r.challenges[ch.ChallengeID] = ch
	return ch, nil
}

// ConsumeCertificationChallenge atomically marks a challenge as consumed (409 on replay/expiry).
func (r *InMemoryRepository) ConsumeCertificationChallenge(
	_ context.Context,
	user domain.AuthenticatedUser,
	challengeID string,
) (string, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	ch, ok := r.challenges[challengeID]
	now := time.Now().UTC()
	if !ok || ch.UserID != user.UserID || ch.ConsumedAt != nil || !ch.ExpireTime.After(now) {
		return "", domain.ErrChallengeConflict
	}
	ch.ConsumedAt = &now
	r.challenges[challengeID] = ch
	return ch.CapsuleID, nil
}

// InsertSkillBadge stores a cryptographically signed Open Badges 3.0 credential.
func (r *InMemoryRepository) InsertSkillBadge(
	_ context.Context,
	user domain.AuthenticatedUser,
	badge domain.SkillBadgeRecord,
) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	badge.UserID = user.UserID
	r.badges[badge.BadgeID] = badge
	return nil
}

// GetSkillBadge loads a signed badge by its public badge_id.
func (r *InMemoryRepository) GetSkillBadge(
	_ context.Context,
	badgeID string,
) (domain.SkillBadgeRecord, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	b, ok := r.badges[badgeID]
	if !ok {
		return domain.SkillBadgeRecord{}, domain.ErrBadgeNotFound
	}
	return b, nil
}

func normalizeOrgRole(role string) string {
	switch strings.ToLower(strings.TrimSpace(role)) {
	case "owner", "admin", "instructor", "member":
		return strings.ToLower(strings.TrimSpace(role))
	default:
		return "member"
	}
}

func normalizePlanTier(plan string) string {
	switch strings.ToLower(strings.TrimSpace(plan)) {
	case "team", "bootcamp", "enterprise":
		return strings.ToLower(strings.TrimSpace(plan))
	default:
		return "bootcamp"
	}
}

func (r *InMemoryRepository) ListUserOrganizations(_ context.Context, user domain.AuthenticatedUser) ([]domain.OrganizationRecord, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]domain.OrganizationRecord, 0)
	for orgID, members := range r.orgMembers {
		if m, ok := members[user.UserID]; ok {
			if org, exists := r.orgs[orgID]; exists {
				org.Role = m.Role
				out = append(out, org)
			}
		}
	}
	return out, nil
}

func (r *InMemoryRepository) CreateOrganization(_ context.Context, user domain.AuthenticatedUser, req domain.CreateOrgRequest) (domain.OrganizationRecord, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	now := time.Now().UTC()
	displayName := strings.TrimSpace(req.DisplayName)
	if displayName == "" {
		displayName = "Mi Bootcamp"
	}
	if len(displayName) > 63 {
		displayName = displayName[:63]
	}
	slug := strings.ToLower(strings.TrimSpace(req.Slug))
	if slug == "" {
		slug = "org-" + newRandomUUIDv4()[:8]
	}
	orgID := newRandomUUIDv4()
	org := domain.OrganizationRecord{
		OrgID:       orgID,
		Slug:        slug,
		DisplayName: displayName,
		PlanTier:    normalizePlanTier(req.PlanTier),
		Role:        "owner",
		CreateTime:  now,
	}
	r.orgs[orgID] = org
	r.orgMembers[orgID] = map[string]orgMemberEntry{
		user.UserID: {
			UserID:      user.UserID,
			DisplayName: user.DisplayName,
			Role:        "owner",
			JoinedAt:    now,
		},
	}
	return org, nil
}

func (r *InMemoryRepository) AddOrganizationMember(_ context.Context, caller domain.AuthenticatedUser, orgID string, req domain.AddOrgMemberRequest) (domain.OrgMemberMetric, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	members, ok := r.orgMembers[orgID]
	if !ok {
		return domain.OrgMemberMetric{}, domain.ErrOrgNotFound
	}
	callerEntry, isMember := members[caller.UserID]
	if !isMember || (callerEntry.Role != "owner" && callerEntry.Role != "admin") {
		return domain.OrgMemberMetric{}, domain.ErrForbidden
	}
	targetID := strings.TrimSpace(req.UserID)
	if targetID == "" {
		targetID = strings.TrimSpace(req.Email)
	}
	if targetID == "" {
		return domain.OrgMemberMetric{}, errors.New("user_id or email is required")
	}
	dn := strings.TrimSpace(req.DisplayName)
	if dn == "" {
		dn = targetID
	}
	if len(dn) > 63 {
		dn = dn[:63]
	}
	role := normalizeOrgRole(req.Role)
	now := time.Now().UTC()
	members[targetID] = orgMemberEntry{
		UserID:      targetID,
		DisplayName: dn,
		Role:        role,
		JoinedAt:    now,
	}
	return domain.OrgMemberMetric{
		UserID:      targetID,
		DisplayName: dn,
		Role:        role,
		JoinedAt:    now,
	}, nil
}

func (r *InMemoryRepository) GetOrganizationAnalytics(_ context.Context, caller domain.AuthenticatedUser, orgID string) (domain.OrgAnalyticsResponse, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	org, exists := r.orgs[orgID]
	if !exists {
		return domain.OrgAnalyticsResponse{}, domain.ErrOrgNotFound
	}
	members := r.orgMembers[orgID]
	callerEntry, isMember := members[caller.UserID]
	if !isMember || (callerEntry.Role != "owner" && callerEntry.Role != "admin" && callerEntry.Role != "instructor") {
		return domain.OrgAnalyticsResponse{}, domain.ErrForbidden
	}

	var (
		totalSess int
		sumWPM    float64
		sumAcc    float64
		certCount int
	)
	memberList := make([]domain.OrgMemberMetric, 0, len(members))
	bigramAgg := make(map[string][2]float64)

	for _, m := range members {
		var mSess int
		var mWPM, mAcc float64
		for _, s := range r.sessions {
			if s.UserID == m.UserID {
				mSess++
				mWPM += s.NetWPM
				mAcc += s.AccuracyPct
				totalSess++
				sumWPM += s.NetWPM
				sumAcc += s.AccuracyPct
			}
		}
		mBadges := 0
		for _, b := range r.badges {
			if b.UserID == m.UserID {
				mBadges++
				certCount++
			}
		}
		for _, wk := range r.weakKeys[m.UserID] {
			cur := bigramAgg[wk.BigramKey]
			cur[0] += wk.AvgIKIMs
			cur[1] += 1
			bigramAgg[wk.BigramKey] = cur
		}
		avgMWPM := 0.0
		avgMAcc := 0.0
		if mSess > 0 {
			avgMWPM = math.Round((mWPM/float64(mSess))*100) / 100
			avgMAcc = math.Round((mAcc/float64(mSess))*100) / 100
		}
		memberList = append(memberList, domain.OrgMemberMetric{
			UserID:         m.UserID,
			DisplayName:    m.DisplayName,
			Role:           m.Role,
			TotalSessions:  mSess,
			AvgNetWPM:      avgMWPM,
			AvgAccuracyPct: avgMAcc,
			BadgesCount:    mBadges,
			JoinedAt:       m.JoinedAt,
		})
	}

	topBigrams := make([]domain.WeakKeyStat, 0, len(bigramAgg))
	for k, v := range bigramAgg {
		topBigrams = append(topBigrams, domain.WeakKeyStat{
			BigramKey: k,
			AvgIKIMs:  math.Round((v[0]/v[1])*10) / 10,
		})
	}

	avgWPM := 0.0
	avgAcc := 0.0
	if totalSess > 0 {
		avgWPM = math.Round((sumWPM/float64(totalSess))*100) / 100
		avgAcc = math.Round((sumAcc/float64(totalSess))*100) / 100
	}

	return domain.OrgAnalyticsResponse{
		OrgID:           org.OrgID,
		DisplayName:     org.DisplayName,
		PlanTier:        org.PlanTier,
		CallerRole:      callerEntry.Role,
		MemberCount:     len(memberList),
		TotalSessions:   totalSess,
		AvgNetWPM:       avgWPM,
		AvgAccuracyPct:  avgAcc,
		CertifiedBadges: certCount,
		TopWeakBigrams:  topBigrams,
		Members:         memberList,
		UpdateTime:      time.Now().UTC(),
	}, nil
}

// DefaultSeedCapsules provides MVP capsules for local runs and contract tests.
func DefaultSeedCapsules() []domain.Capsule {
	now := time.Date(2026, 12, 30, 0, 0, 0, 0, time.UTC)
	return []domain.Capsule{
		{
			CapsuleID:        "11111111-1111-4111-8111-111111111101",
			Title:            "Fila guía: calentamiento rápido (jjj fff)",
			TrackType:        "fundamentos",
			Language:         "es",
			CharsetMode:      "unicode",
			DifficultyLevel:  1,
			ValidateNewlines: false,
			RawTextNFC:       "jjj fff jfj kkk ddd kdk asdf jklñ fjdk slañ jjj kkk",
			GraphemeCount:    51,
			SourceType:       "seed",
			CreateTime:       now,
			ETag:             "W/\"cap-fund-1-v1\"",
		},
		{
			CapsuleID:        "11111111-1111-4111-8111-111111111102",
			Title:            "C: punteros y bucle seguro",
			TrackType:        "codigo",
			Language:         "en",
			CharsetMode:      "ascii",
			DifficultyLevel:  5,
			ValidateNewlines: true,
			RawTextNFC:       "for (size_t i = 0; i < n; ++i) { sum += arr[i]; }",
			GraphemeCount:    49,
			SourceType:       "seed",
			CreateTime:       now,
			ETag:             "W/\"cap-code-1-v1\"",
		},
	}
}
