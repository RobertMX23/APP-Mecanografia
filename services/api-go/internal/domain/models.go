// Package domain defines Contract-First DTOs and entities aligned with
// contracts/sql/001_init.sql, contracts/openapi/v1.yaml, and Google AIP-148.
//
// @adr ADR-0003, ADR-0004, ADR-0006
// @contract contracts/openapi/v1.yaml
package domain

import (
	"encoding/json"
	"errors"
	"time"
)

// ErrChallengeConflict is returned when a certification challenge is already consumed,
// expired, missing, or belongs to a different user (maps to HTTP 409 Conflict — ADR-0005).
var (
	ErrChallengeConflict = errors.New("certification challenge already consumed, expired, or invalid")
	ErrBadgeNotFound     = errors.New("skill badge not found")
	ErrForbidden         = errors.New("forbidden: insufficient RBAC role or tenant mismatch")
	ErrOrgNotFound       = errors.New("organization not found")
)

// Capsule represents a normalized typing exercise (AIP-148: title, create_time, etag).
type Capsule struct {
	CapsuleID        string    `json:"capsule_id"`
	Title            string    `json:"title"`
	TrackType        string    `json:"track_type"`
	Language         string    `json:"language"`
	CharsetMode      string    `json:"charset_mode"`
	DifficultyLevel  int       `json:"difficulty_level"`
	ValidateNewlines bool      `json:"validate_newlines"`
	RawTextNFC       string    `json:"raw_text_nfc"`
	GraphemeCount    int       `json:"grapheme_count"`
	SourceType       string    `json:"source_type"`
	CreateTime       time.Time `json:"create_time"`
	ETag             string    `json:"etag"`
}

// CapsuleFilter models GET /v1/capsules query parameters.
type CapsuleFilter struct {
	Track      string
	Language   string
	Difficulty int
}

// KeyboardProfile matches contracts/sql/001_init.sql keyboard_profiles.
type KeyboardProfile struct {
	ProfileID        string `json:"profile_id"`
	PhysicalStandard string `json:"physical_standard"` // ANSI | ISO | JIS
	LayoutID         string `json:"layout_id"`
	CharsetMode      string `json:"charset_mode"` // ascii | unicode
	IsDefault        bool   `json:"is_default"`
}

// TypingSessionRecord matches contracts/sql/001_init.sql typing_sessions.
type TypingSessionRecord struct {
	SessionID      string    `json:"session_id"`
	UserID         string    `json:"user_id,omitempty"`
	GuestID        string    `json:"guest_id,omitempty"`
	ProfileID      string    `json:"profile_id"`
	CapsuleID      string    `json:"capsule_id"`
	ErrorPolicy    string    `json:"error_policy"`
	GrossWPM       float64   `json:"gross_wpm"`
	NetWPM         float64   `json:"net_wpm"`
	AccuracyPct    float64   `json:"accuracy_pct"`
	IntegrityScore float64   `json:"integrity_score"`
	IsCertifiable  bool      `json:"is_certifiable"`
	CreateTime     time.Time `json:"create_time"`
}

// KeystrokeEvent mirrors KeystrokeEvent in contracts/schemas/session-dto.schema.json.
type KeystrokeEvent struct {
	SeqIdx            int     `json:"seq_idx"`
	TimestampMs       float64 `json:"timestamp_ms"`
	IKIMs             float64 `json:"iki_ms"`
	PhysicalCode      string  `json:"physical_code"`
	ExpectedChar      string  `json:"expected_char"`
	ActualChar        string  `json:"actual_char"`
	IsCorrect         bool    `json:"is_correct"`
	IsDeadKeyComposed bool    `json:"is_dead_key_composed"`
	CaretIndex        int     `json:"caret_index"`
	IsCorrection      bool    `json:"is_correction,omitempty"`
}

// MergeGuestRequest matches POST /v1/auth/merge-guest.
type MergeGuestRequest struct {
	GuestID  string                `json:"guest_id"`
	Profile  KeyboardProfile       `json:"profile"`
	Sessions []TypingSessionRecord `json:"sessions"`
}

// MergeGuestResponse summarizes an idempotent ACID guest migration.
type MergeGuestResponse struct {
	GuestID        string    `json:"guest_id"`
	ProfileUpserted bool     `json:"profile_upserted"`
	InsertedCount  int       `json:"inserted_count"`
	SkippedCount   int       `json:"skipped_count"`
	UpdateTime     time.Time `json:"update_time"`
}

// CreateSessionRequest matches POST /v1/sessions.
type CreateSessionRequest struct {
	Session        TypingSessionRecord `json:"session"`
	KeystrokeBatch []KeystrokeEvent    `json:"keystroke_batch,omitempty"`
}

// CreateSessionResponse is returned with HTTP 202 Accepted.
type CreateSessionResponse struct {
	SessionID  string    `json:"session_id"`
	Accepted   bool      `json:"accepted"`
	Deduplicated bool    `json:"deduplicated"`
	CreateTime time.Time `json:"create_time"`
}

// WeakKeyStat represents an entry in weak_key_profiles.
type WeakKeyStat struct {
	BigramKey string  `json:"bigram_key"`
	AvgIKIMs  float64 `json:"avg_iki_ms"`
	ErrorRate float64 `json:"error_rate"`
}

// UserDashboardResponse matches GET /v1/users/me/dashboard (AIP-148: display_name, update_time).
type UserDashboardResponse struct {
	UserID              string        `json:"user_id"`
	DisplayName         string        `json:"display_name"`
	TotalSessions       int           `json:"total_sessions"`
	AvgNetWPM           float64       `json:"avg_net_wpm"`
	AvgAccuracyPct      float64       `json:"avg_accuracy_pct"`
	BestNetWPM          float64       `json:"best_net_wpm"`
	BadgeEligible       bool                  `json:"badge_eligible"`
	CompletedCapsuleIDs []string              `json:"completed_capsule_ids"`
	RecentSessions      []TypingSessionRecord `json:"recent_sessions"`
	WeakKeys            []WeakKeyStat         `json:"weak_keys"`
	Badges              []SkillBadgeRecord    `json:"badges"`
	UpdateTime          time.Time             `json:"update_time"`
}

// GhostKeyframe represents a single timestamped caret position in a GhostTrack timeline.
type GhostKeyframe struct {
	ElapsedMs  int `json:"elapsed_ms"`
	CaretIndex int `json:"caret_index"`
}

// GhostTrackResponse matches GET /v1/ghosts/{capsuleId} (001_init.sql ghost_tracks + AIP-148).
type GhostTrackResponse struct {
	GhostID         string          `json:"ghost_id"`
	CapsuleID       string          `json:"capsule_id"`
	NetWPM          float64         `json:"net_wpm"`
	Label           string          `json:"label"`
	TimelineBlobURI string          `json:"timeline_blob_uri"`
	Keyframes       []GhostKeyframe `json:"keyframes"`
	UpdateTime      time.Time       `json:"update_time"`
}

// CreateChallengeRequest matches POST /v1/certifications/challenges (ADR-0005).
type CreateChallengeRequest struct {
	TrackType  string `json:"track_type"`
	ProfileID  string `json:"profile_id"`
	TTLSeconds int    `json:"ttl_seconds,omitempty"`
}

// CertificationChallenge matches certification_challenges in 001_init.sql + AIP-148.
type CertificationChallenge struct {
	ChallengeID string     `json:"challenge_id"`
	UserID      string     `json:"user_id"`
	CapsuleID   string     `json:"capsule_id"`
	Capsule     Capsule    `json:"capsule"`
	CreateTime  time.Time  `json:"create_time"`
	ExpireTime  time.Time  `json:"expire_time"`
	ConsumedAt  *time.Time `json:"consumed_at,omitempty"`
}

// ConsumeChallengeResponse is returned on successful atomic challenge consumption.
type ConsumeChallengeResponse struct {
	ChallengeID string    `json:"challenge_id"`
	CapsuleID   string    `json:"capsule_id"`
	Consumed    bool      `json:"consumed"`
	UpdateTime  time.Time `json:"update_time"`
}

// VerifyCertificationRequest matches POST /v1/certifications/verify (ADR-0005).
type VerifyCertificationRequest struct {
	ChallengeID      string           `json:"challenge_id"`
	SessionID        string           `json:"session_id,omitempty"`
	ProfileID        string           `json:"profile_id,omitempty"`
	TrackType        string           `json:"track_type"`
	PhysicalStandard string           `json:"physical_standard"` // ANSI | ISO | JIS
	KeystrokeBatch   []KeystrokeEvent `json:"keystroke_batch"`
}

// SkillBadgeRecord matches skill_badges in contracts/sql/001_init.sql (NFR-08: 0 email/PII).
type SkillBadgeRecord struct {
	BadgeID            string          `json:"badge_id"`
	UserID             string          `json:"-"`
	DisplayName        string          `json:"display_name"`
	SessionID          string          `json:"session_id"`
	CapsuleID          string          `json:"capsule_id,omitempty"`
	TrackType          string          `json:"track_type"`
	PhysicalStandard   string          `json:"physical_standard"`
	NetWPM             float64         `json:"net_wpm"`
	AccuracyPct        float64         `json:"accuracy_pct"`
	IntegrityScore     float64         `json:"integrity_score"`
	OpenBadgeV3Payload json.RawMessage `json:"open_badge_v3_payload"`
	SignatureHash      string          `json:"signature_hash"`
	PublicVerifyURL    string          `json:"public_verify_url"`
	CreateTime         time.Time       `json:"create_time"`
}

// BadgeVerifyResponse is returned by GET /v1/badges/{badgeId}/verify (public, 0 PII).
type BadgeVerifyResponse struct {
	BadgeID            string          `json:"badge_id"`
	Verified           bool            `json:"verified"`
	DisplayName        string          `json:"display_name"`
	TrackType          string          `json:"track_type"`
	PhysicalStandard   string          `json:"physical_standard"`
	NetWPM             float64         `json:"net_wpm"`
	AccuracyPct        float64         `json:"accuracy_pct"`
	OpenBadgeV3Payload json.RawMessage `json:"open_badge_v3_payload"`
	SignatureHash      string          `json:"signature_hash"`
	PublicKeyEd25519   string          `json:"public_key_ed25519"`
	PublicVerifyURL    string          `json:"public_verify_url"`
	CreateTime         time.Time       `json:"create_time"`
}

// AuthenticatedUser represents a verified GCP Identity Platform principal.
type AuthenticatedUser struct {
	UserID      string
	Email       string
	DisplayName string
}

// OrganizationRecord represents a B2B/Bootcamp tenant (contracts/sql/001_init.sql organizations + AIP-148).
type OrganizationRecord struct {
	OrgID       string    `json:"org_id"`
	Slug        string    `json:"slug"`
	DisplayName string    `json:"display_name"`
	PlanTier    string    `json:"plan_tier"` // team | bootcamp | enterprise
	Role        string    `json:"role,omitempty"`
	CreateTime  time.Time `json:"create_time"`
}

// CreateOrgRequest matches POST /v1/orgs.
type CreateOrgRequest struct {
	Slug        string `json:"slug"`
	DisplayName string `json:"display_name"`
	PlanTier    string `json:"plan_tier,omitempty"`
}

// AddOrgMemberRequest matches POST /v1/orgs/{orgId}/members (RBAC: owner|admin).
type AddOrgMemberRequest struct {
	UserID      string `json:"user_id"`
	DisplayName string `json:"display_name,omitempty"`
	Email       string `json:"email,omitempty"`
	Role        string `json:"role"` // owner | admin | instructor | member
}

// OrgMemberMetric summarizes a single member's performance inside a tenant.
type OrgMemberMetric struct {
	UserID         string    `json:"user_id"`
	DisplayName    string    `json:"display_name"`
	Role           string    `json:"role"`
	TotalSessions  int       `json:"total_sessions"`
	AvgNetWPM      float64   `json:"avg_net_wpm"`
	AvgAccuracyPct float64   `json:"avg_accuracy_pct"`
	BadgesCount    int       `json:"badges_count"`
	JoinedAt       time.Time `json:"joined_at"`
}

// OrgAnalyticsResponse matches GET /v1/orgs/{orgId}/analytics (RBAC: owner|admin|instructor).
type OrgAnalyticsResponse struct {
	OrgID               string            `json:"org_id"`
	DisplayName         string            `json:"display_name"`
	PlanTier            string            `json:"plan_tier"`
	CallerRole          string            `json:"caller_role"`
	MemberCount         int               `json:"member_count"`
	TotalSessions       int               `json:"total_sessions"`
	AvgNetWPM           float64           `json:"avg_net_wpm"`
	AvgAccuracyPct      float64           `json:"avg_accuracy_pct"`
	CertifiedBadges     int               `json:"certified_badges"`
	TopWeakBigrams      []WeakKeyStat     `json:"top_weak_bigrams"`
	Members             []OrgMemberMetric `json:"members"`
	UpdateTime          time.Time         `json:"update_time"`
}
