// PostgresRepository implements ports.RepositoryPort against real PostgreSQL 16 / Cloud SQL
// using the exact schema in contracts/sql/001_init.sql (ADR-0004, ADR-0006).
package repo

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"regexp"
	"strings"
	"time"

	_ "github.com/lib/pq"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

var uuidRe = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// toDeterministicUUID preserves valid UUIDs and hashes arbitrary client/Firebase IDs
// into stable RFC 4122 UUIDs so PostgreSQL UUID columns and FKs stay 100% valid.
func toDeterministicUUID(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if uuidRe.MatchString(trimmed) {
		return strings.ToLower(trimmed)
	}
	sum := sha256.Sum256([]byte("app-mecanografia:" + trimmed))
	sum[6] = (sum[6] & 0x0f) | 0x50 // version 5
	sum[8] = (sum[8] & 0x3f) | 0x80 // RFC 4122 variant
	return fmt.Sprintf("%x-%x-%x-%x-%x", sum[0:4], sum[4:6], sum[6:8], sum[8:10], sum[10:16])
}

// PostgresRepository persists users, keyboard_profiles, content_capsules, and typing_sessions.
type PostgresRepository struct {
	db   *sql.DB
	seed []domain.Capsule
}

func NewPostgresRepository(dsn string, seed []domain.Capsule) (*PostgresRepository, error) {
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(10)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(5 * time.Minute)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, err
	}

	return &PostgresRepository{db: db, seed: seed}, nil
}

func (r *PostgresRepository) Close() error {
	return r.db.Close()
}

func (r *PostgresRepository) ListCapsules(_ context.Context, filter domain.CapsuleFilter) ([]domain.Capsule, error) {
	out := make([]domain.Capsule, 0, len(r.seed))
	for _, c := range r.seed {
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

func upsertUserTx(ctx context.Context, tx *sql.Tx, user domain.AuthenticatedUser) (string, error) {
	uid := toDeterministicUUID(user.UserID)
	email := strings.TrimSpace(user.Email)
	if email == "" {
		email = uid + "@local.app-mecanografia.dev"
	}
	displayName := strings.TrimSpace(user.DisplayName)
	if displayName == "" {
		displayName = email
	}
	if len(displayName) > 120 {
		displayName = displayName[:120]
	}

	_, err := tx.ExecContext(ctx, `
INSERT INTO users (user_id, auth_provider, email, display_name)
VALUES ($1, 'firebase', $2, $3)
ON CONFLICT (user_id) DO UPDATE
SET display_name = EXCLUDED.display_name;`,
		uid, email, displayName,
	)
	return uid, err
}

func ensureCapsuleTx(ctx context.Context, tx *sql.Tx, rawCapsuleID string) (string, error) {
	cid := toDeterministicUUID(rawCapsuleID)
	sourceKey := rawCapsuleID
	if len(sourceKey) > 32 {
		sourceKey = sourceKey[:32]
	}
	_, err := tx.ExecContext(ctx, `
INSERT INTO content_capsules (
    capsule_id, track_type, language, charset_mode,
    difficulty_level, validate_newlines, raw_text_nfc, grapheme_count, source_type
)
VALUES ($1, 'fundamentos', 'es', 'unicode', 1, FALSE, $2, 1, $3)
ON CONFLICT (capsule_id) DO NOTHING;`,
		cid, rawCapsuleID, sourceKey,
	)
	return cid, err
}

func ensureProfileTx(ctx context.Context, tx *sql.Tx, userUUID string, p domain.KeyboardProfile) (string, error) {
	pid := toDeterministicUUID(p.ProfileID)
	phys := p.PhysicalStandard
	if phys != "ANSI" && phys != "ISO" && phys != "JIS" {
		phys = "ISO"
	}
	layout := p.LayoutID
	if layout == "" {
		layout = "es-LA-qwerty"
	}
	charset := p.CharsetMode
	if charset != "ascii" && charset != "unicode" {
		charset = "unicode"
	}
	_, err := tx.ExecContext(ctx, SQLUpsertKeyboardProfile,
		pid, userUUID, phys, layout, charset, p.IsDefault,
	)
	return pid, err
}

func normalizePolicy(p string) string {
	switch p {
	case "flow", "strict", "diacritic-tolerant":
		return p
	default:
		return "flow"
	}
}

// MergeGuestACID executes a single PostgreSQL ACID transaction:
// 1) UPSERT users -> 2) UPSERT keyboard_profiles -> 3) INSERT typing_sessions ON CONFLICT DO NOTHING.
func (r *PostgresRepository) MergeGuestACID(
	ctx context.Context,
	user domain.AuthenticatedUser,
	req domain.MergeGuestRequest,
) (domain.MergeGuestResponse, error) {
	if req.Profile.ProfileID == "" {
		return domain.MergeGuestResponse{}, ErrInvalidProfile
	}

	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.MergeGuestResponse{}, err
	}
	defer func() { _ = tx.Rollback() }()

	userUUID, err := upsertUserTx(ctx, tx, user)
	if err != nil {
		return domain.MergeGuestResponse{}, err
	}
	profileUUID, err := ensureProfileTx(ctx, tx, userUUID, req.Profile)
	if err != nil {
		return domain.MergeGuestResponse{}, err
	}

	inserted := 0
	skipped := 0
	for _, s := range req.Sessions {
		if s.SessionID == "" || s.CapsuleID == "" {
			continue
		}
		sessUUID := toDeterministicUUID(s.SessionID)
		capUUID, err := ensureCapsuleTx(ctx, tx, s.CapsuleID)
		if err != nil {
			return domain.MergeGuestResponse{}, err
		}
		completedAt := s.CreateTime
		if completedAt.IsZero() {
			completedAt = time.Now().UTC()
		}

		res, err := tx.ExecContext(ctx, SQLInsertTypingSessionIdempotent,
			sessUUID,
			userUUID,
			req.GuestID,
			profileUUID,
			capUUID,
			normalizePolicy(s.ErrorPolicy),
			s.GrossWPM,
			s.NetWPM,
			s.AccuracyPct,
			s.IntegrityScore,
			s.IsCertifiable,
			completedAt,
		)
		if err != nil {
			return domain.MergeGuestResponse{}, err
		}
		rows, _ := res.RowsAffected()
		if rows > 0 {
			inserted++
		} else {
			skipped++
		}
	}

	if err := tx.Commit(); err != nil {
		return domain.MergeGuestResponse{}, err
	}

	return domain.MergeGuestResponse{
		GuestID:         req.GuestID,
		ProfileUpserted: true,
		InsertedCount:   inserted,
		SkippedCount:    skipped,
		UpdateTime:      time.Now().UTC(),
	}, nil
}

// InsertSessionIdempotent persists a single session idempotently in PostgreSQL.
func (r *PostgresRepository) InsertSessionIdempotent(
	ctx context.Context,
	user domain.AuthenticatedUser,
	session domain.TypingSessionRecord,
) (bool, error) {
	if session.SessionID == "" || session.CapsuleID == "" {
		return false, ErrMissingSession
	}

	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer func() { _ = tx.Rollback() }()

	userUUID, err := upsertUserTx(ctx, tx, user)
	if err != nil {
		return false, err
	}
	profileID := session.ProfileID
	if profileID == "" {
		profileID = "default-iso-es-la"
	}
	profileUUID, err := ensureProfileTx(ctx, tx, userUUID, domain.KeyboardProfile{
		ProfileID:        profileID,
		PhysicalStandard: "ISO",
		LayoutID:         "es-LA-qwerty",
		CharsetMode:      "unicode",
		IsDefault:        true,
	})
	if err != nil {
		return false, err
	}
	capUUID, err := ensureCapsuleTx(ctx, tx, session.CapsuleID)
	if err != nil {
		return false, err
	}

	completedAt := session.CreateTime
	if completedAt.IsZero() {
		completedAt = time.Now().UTC()
	}

	res, err := tx.ExecContext(ctx, SQLInsertTypingSessionIdempotent,
		toDeterministicUUID(session.SessionID),
		userUUID,
		session.GuestID,
		profileUUID,
		capUUID,
		normalizePolicy(session.ErrorPolicy),
		session.GrossWPM,
		session.NetWPM,
		session.AccuracyPct,
		session.IntegrityScore,
		session.IsCertifiable,
		completedAt,
	)
	if err != nil {
		return false, err
	}
	if err := tx.Commit(); err != nil {
		return false, err
	}

	rows, _ := res.RowsAffected()
	return rows > 0, nil
}

// GetUserDashboard reads real persisted user metrics and completed capsule IDs from PostgreSQL.
func (r *PostgresRepository) GetUserDashboard(
	ctx context.Context,
	user domain.AuthenticatedUser,
) (domain.UserDashboardResponse, error) {
	userUUID := toDeterministicUUID(user.UserID)

	var (
		total    int
		avgWPM   float64
		avgAcc   float64
		bestWPM  float64
		eligible bool
	)

	err := r.db.QueryRowContext(ctx, `
SELECT
    COUNT(*),
    COALESCE(AVG(net_wpm), 0),
    COALESCE(AVG(accuracy_pct), 0),
    COALESCE(MAX(net_wpm), 0),
    COALESCE(BOOL_OR(is_certifiable AND integrity_score >= 0.85 AND accuracy_pct >= 95.0), FALSE)
FROM typing_sessions
WHERE user_id = $1;`, userUUID).Scan(&total, &avgWPM, &avgAcc, &bestWPM, &eligible)
	if err != nil {
		return domain.UserDashboardResponse{}, err
	}

	rows, err := r.db.QueryContext(ctx, `
SELECT DISTINCT c.source_type
FROM typing_sessions ts
JOIN content_capsules c ON c.capsule_id = ts.capsule_id
WHERE ts.user_id = $1;`, userUUID)
	if err != nil {
		return domain.UserDashboardResponse{}, err
	}
	defer rows.Close()

	completedIDs := make([]string, 0)
	for rows.Next() {
		var key string
		if err := rows.Scan(&key); err == nil && key != "" {
			completedIDs = append(completedIDs, key)
		}
	}

	recentRows, err := r.db.QueryContext(ctx, `
SELECT
    ts.session_id::text,
    c.source_type,
    ts.error_policy,
    ts.gross_wpm,
    ts.net_wpm,
    ts.accuracy_pct,
    ts.integrity_score,
    ts.is_certifiable,
    ts.completed_at
FROM typing_sessions ts
JOIN content_capsules c ON c.capsule_id = ts.capsule_id
WHERE ts.user_id = $1
ORDER BY ts.completed_at DESC
LIMIT 20;`, userUUID)
	if err != nil {
		return domain.UserDashboardResponse{}, err
	}
	defer recentRows.Close()

	recentSessions := make([]domain.TypingSessionRecord, 0)
	for recentRows.Next() {
		var rec domain.TypingSessionRecord
		if err := recentRows.Scan(
			&rec.SessionID,
			&rec.CapsuleID,
			&rec.ErrorPolicy,
			&rec.GrossWPM,
			&rec.NetWPM,
			&rec.AccuracyPct,
			&rec.IntegrityScore,
			&rec.IsCertifiable,
			&rec.CreateTime,
		); err == nil {
			rec.UserID = user.UserID
			recentSessions = append(recentSessions, rec)
		}
	}

	weakRows, err := r.db.QueryContext(ctx, `
SELECT bigram_key, avg_iki_ms, error_rate
FROM weak_key_profiles
WHERE user_id = $1
ORDER BY (error_rate * 1000.0 + avg_iki_ms) DESC
LIMIT 10;`, userUUID)
	weakKeys := make([]domain.WeakKeyStat, 0)
	if err == nil {
		defer weakRows.Close()
		for weakRows.Next() {
			var wk domain.WeakKeyStat
			if scanErr := weakRows.Scan(&wk.BigramKey, &wk.AvgIKIMs, &wk.ErrorRate); scanErr == nil {
				weakKeys = append(weakKeys, wk)
			}
		}
	}

	badgeRows, err := r.db.QueryContext(ctx, `
SELECT
    sb.badge_id::text,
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
WHERE sb.user_id = $1
ORDER BY sb.issued_at DESC
LIMIT 20;`, userUUID)
	badges := make([]domain.SkillBadgeRecord, 0)
	if err == nil {
		defer badgeRows.Close()
		for badgeRows.Next() {
			var b domain.SkillBadgeRecord
			var payloadText string
			if scanErr := badgeRows.Scan(
				&b.BadgeID,
				&b.SessionID,
				&b.TrackType,
				&b.PhysicalStandard,
				&b.NetWPM,
				&b.AccuracyPct,
				&payloadText,
				&b.SignatureHash,
				&b.PublicVerifyURL,
				&b.CreateTime,
			); scanErr == nil {
				b.DisplayName = user.DisplayName
				b.OpenBadgeV3Payload = json.RawMessage(payloadText)
				badges = append(badges, b)
			}
		}
	}

	displayName := user.DisplayName
	if len(displayName) > 63 {
		displayName = displayName[:63]
	}

	return domain.UserDashboardResponse{
		UserID:              user.UserID,
		DisplayName:         displayName,
		TotalSessions:       total,
		AvgNetWPM:           math.Round(avgWPM*100) / 100,
		AvgAccuracyPct:      math.Round(avgAcc*100) / 100,
		BestNetWPM:          math.Round(bestWPM*100) / 100,
		BadgeEligible:       eligible,
		CompletedCapsuleIDs: completedIDs,
		RecentSessions:      recentSessions,
		WeakKeys:            weakKeys,
		Badges:              badges,
		UpdateTime:          time.Now().UTC(),
	}, nil
}

// CreateCertificationChallenge persists a single-use certification challenge in PostgreSQL (ADR-0005).
func (r *PostgresRepository) CreateCertificationChallenge(
	ctx context.Context,
	user domain.AuthenticatedUser,
	req domain.CreateChallengeRequest,
) (domain.CertificationChallenge, error) {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.CertificationChallenge{}, err
	}
	defer func() { _ = tx.Rollback() }()

	userUUID, err := upsertUserTx(ctx, tx, user)
	if err != nil {
		return domain.CertificationChallenge{}, err
	}
	cap := pickChallengeCapsule(r.seed, req.TrackType)
	capUUID, err := ensureCapsuleTx(ctx, tx, cap.CapsuleID)
	if err != nil {
		return domain.CertificationChallenge{}, err
	}

	now := time.Now().UTC()
	challengeID := newRandomUUIDv4()
	expiresAt := now.Add(resolveChallengeTTL(req.TTLSeconds))

	if _, err := tx.ExecContext(ctx, SQLInsertCertificationChallenge, challengeID, userUUID, capUUID, expiresAt); err != nil {
		return domain.CertificationChallenge{}, err
	}
	if err := tx.Commit(); err != nil {
		return domain.CertificationChallenge{}, err
	}

	return domain.CertificationChallenge{
		ChallengeID: challengeID,
		UserID:      user.UserID,
		CapsuleID:   cap.CapsuleID,
		Capsule:     cap,
		CreateTime:  now,
		ExpireTime:  expiresAt,
	}, nil
}

// ConsumeCertificationChallenge executes the exact atomic UPDATE ... RETURNING SQL contract.
// 0 affected rows (already consumed, expired, or wrong user) -> domain.ErrChallengeConflict (HTTP 409).
func (r *PostgresRepository) ConsumeCertificationChallenge(
	ctx context.Context,
	user domain.AuthenticatedUser,
	challengeID string,
) (string, error) {
	if !uuidRe.MatchString(strings.TrimSpace(challengeID)) {
		return "", domain.ErrChallengeConflict
	}
	userUUID := toDeterministicUUID(user.UserID)
	var capsuleUUID string
	err := r.db.QueryRowContext(ctx, SQLConsumeChallengeAtomic, strings.TrimSpace(challengeID), userUUID).Scan(&capsuleUUID)
	if err != nil {
		if err == sql.ErrNoRows {
			return "", domain.ErrChallengeConflict
		}
		return "", err
	}
	return capsuleUUID, nil
}

func normalizePhysical(raw string) string {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "ANSI", "ISO", "JIS":
		return strings.ToUpper(strings.TrimSpace(raw))
	default:
		return "ISO"
	}
}

// InsertSkillBadge persists the certified session (if not yet present) and the signed badge in one ACID tx.
func (r *PostgresRepository) InsertSkillBadge(
	ctx context.Context,
	user domain.AuthenticatedUser,
	badge domain.SkillBadgeRecord,
) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	userUUID, err := upsertUserTx(ctx, tx, user)
	if err != nil {
		return err
	}
	phys := normalizePhysical(badge.PhysicalStandard)
	profileUUID, err := ensureProfileTx(ctx, tx, userUUID, domain.KeyboardProfile{
		ProfileID:        "cert-" + strings.ToLower(phys),
		PhysicalStandard: phys,
		LayoutID:         "es-LA-qwerty",
		CharsetMode:      "unicode",
		IsDefault:        false,
	})
	if err != nil {
		return err
	}
	capKey := badge.CapsuleID
	if capKey == "" {
		capKey = "11111111-1111-4111-8111-111111111101"
	}
	capUUID, err := ensureCapsuleTx(ctx, tx, capKey)
	if err != nil {
		return err
	}
	sessUUID := toDeterministicUUID(badge.SessionID)
	issuedAt := badge.CreateTime
	if issuedAt.IsZero() {
		issuedAt = time.Now().UTC()
	}

	if _, err := tx.ExecContext(ctx, SQLInsertTypingSessionIdempotent,
		sessUUID,
		userUUID,
		"",
		profileUUID,
		capUUID,
		"strict",
		badge.NetWPM,
		badge.NetWPM,
		badge.AccuracyPct,
		badge.IntegrityScore,
		true,
		issuedAt,
	); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, SQLInsertSkillBadge,
		badge.BadgeID,
		userUUID,
		sessUUID,
		badge.TrackType,
		phys,
		badge.NetWPM,
		badge.AccuracyPct,
		string(badge.OpenBadgeV3Payload),
		badge.SignatureHash,
		badge.PublicVerifyURL,
		issuedAt,
	); err != nil {
		return err
	}

	return tx.Commit()
}

// GetSkillBadge loads a public SkillBadgeRecord from PostgreSQL (0 email/PII).
func (r *PostgresRepository) GetSkillBadge(
	ctx context.Context,
	badgeID string,
) (domain.SkillBadgeRecord, error) {
	if !uuidRe.MatchString(strings.TrimSpace(badgeID)) {
		return domain.SkillBadgeRecord{}, domain.ErrBadgeNotFound
	}
	var (
		b          domain.SkillBadgeRecord
		rawPayload string
	)
	err := r.db.QueryRowContext(ctx, SQLGetSkillBadgeByID, strings.TrimSpace(badgeID)).Scan(
		&b.BadgeID,
		&b.DisplayName,
		&b.SessionID,
		&b.TrackType,
		&b.PhysicalStandard,
		&b.NetWPM,
		&b.AccuracyPct,
		&rawPayload,
		&b.SignatureHash,
		&b.PublicVerifyURL,
		&b.CreateTime,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return domain.SkillBadgeRecord{}, domain.ErrBadgeNotFound
		}
		return domain.SkillBadgeRecord{}, err
	}
	b.OpenBadgeV3Payload = []byte(rawPayload)
	return b, nil
}
