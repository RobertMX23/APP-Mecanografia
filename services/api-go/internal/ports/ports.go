// Package ports defines Hexagonal Architecture boundaries for services/api-go.
//
// @adr ADR-0001, ADR-0003, ADR-0004
// @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
package ports

import (
	"context"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

// RepositoryPort abstracts Cloud SQL PostgreSQL persistence (001_init.sql).
type RepositoryPort interface {
	ListCapsules(ctx context.Context, filter domain.CapsuleFilter) ([]domain.Capsule, error)
	MergeGuestACID(ctx context.Context, user domain.AuthenticatedUser, req domain.MergeGuestRequest) (domain.MergeGuestResponse, error)
	InsertSessionIdempotent(ctx context.Context, user domain.AuthenticatedUser, session domain.TypingSessionRecord) (inserted bool, err error)
	GetUserDashboard(ctx context.Context, user domain.AuthenticatedUser) (domain.UserDashboardResponse, error)
	CreateCertificationChallenge(ctx context.Context, user domain.AuthenticatedUser, req domain.CreateChallengeRequest) (domain.CertificationChallenge, error)
	ConsumeCertificationChallenge(ctx context.Context, user domain.AuthenticatedUser, challengeID string) (capsuleID string, err error)
	InsertSkillBadge(ctx context.Context, user domain.AuthenticatedUser, badge domain.SkillBadgeRecord) error
	GetSkillBadge(ctx context.Context, badgeID string) (domain.SkillBadgeRecord, error)
	ListUserOrganizations(ctx context.Context, user domain.AuthenticatedUser) ([]domain.OrganizationRecord, error)
	CreateOrganization(ctx context.Context, user domain.AuthenticatedUser, req domain.CreateOrgRequest) (domain.OrganizationRecord, error)
	AddOrganizationMember(ctx context.Context, caller domain.AuthenticatedUser, orgID string, req domain.AddOrgMemberRequest) (domain.OrgMemberMetric, error)
	GetOrganizationAnalytics(ctx context.Context, caller domain.AuthenticatedUser, orgID string) (domain.OrgAnalyticsResponse, error)
}

// TelemetryPublisherPort abstracts asynchronous keystroke telemetry ingestion.
// In MVP (ADR-0004) it runs in light/noop mode; in Phase 2 it publishes to Cloud Pub/Sub -> BigQuery.
type TelemetryPublisherPort interface {
	PublishKeystrokeBatch(ctx context.Context, sessionID string, batch []domain.KeystrokeEvent) error
}

// AuthVerifierPort verifies Bearer JWT tokens issued by GCP Identity Platform.
type AuthVerifierPort interface {
	VerifyBearerToken(ctx context.Context, token string) (domain.AuthenticatedUser, error)
}
