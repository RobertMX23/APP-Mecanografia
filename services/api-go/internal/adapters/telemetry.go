// Package adapters provides MVP infrastructure adapters for TelemetryPublisherPort
// and AuthVerifierPort (ADR-0003, ADR-0004).
package adapters

import (
	"context"
	"errors"
	"strings"
	"sync"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

var ErrUnauthorizedToken = errors.New("invalid or missing bearer token")

// NoopTelemetryPublisher implements TelemetryPublisherPort in MVP light mode (ADR-0004).
// In Phase 2 (T-38) this is swapped for a Cloud Pub/Sub adapter without changing handlers.
type NoopTelemetryPublisher struct {
	mu        sync.Mutex
	published map[string]int
}

func NewNoopTelemetryPublisher() *NoopTelemetryPublisher {
	return &NoopTelemetryPublisher{
		published: make(map[string]int),
	}
}

func (p *NoopTelemetryPublisher) PublishKeystrokeBatch(_ context.Context, sessionID string, batch []domain.KeystrokeEvent) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.published[sessionID] = len(batch)
	return nil
}

func (p *NoopTelemetryPublisher) PublishedCount(sessionID string) int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.published[sessionID]
}

// StaticJWTVerifier validates bearer tokens in local/CI mode.
// Production swaps in a GCP Identity Platform JWKS verifier behind AuthVerifierPort.
type StaticJWTVerifier struct {
	tokens map[string]domain.AuthenticatedUser
}

func NewStaticJWTVerifier(tokens map[string]domain.AuthenticatedUser) *StaticJWTVerifier {
	return &StaticJWTVerifier{tokens: tokens}
}

func (v *StaticJWTVerifier) VerifyBearerToken(_ context.Context, token string) (domain.AuthenticatedUser, error) {
	cleaned := strings.TrimSpace(token)
	if cleaned == "" {
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}
	user, ok := v.tokens[cleaned]
	if !ok {
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}
	return user, nil
}
