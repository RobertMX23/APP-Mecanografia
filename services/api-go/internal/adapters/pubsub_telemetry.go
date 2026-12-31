// Package adapters provides Cloud Pub/Sub REST v1 telemetry publishing
// behind TelemetryPublisherPort (ADR-0003, ADR-0004, NFR-08).
//
// @adr ADR-0003, ADR-0004
// @contract docs/arquitectura/inventario-variables-contratos.md (PUBSUB_TOPIC_KEYSTROKES)
// @nfr NFR-08 (0 PII / 0 JWT tokens in telemetry payloads and logs)
package adapters

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

const (
	defaultQueueSize     = 256
	defaultPublishTimout = 3 * time.Second
	defaultMaxRetries    = 2
	defaultTokenRefresh  = 60 * time.Second
	schemaVersionV1      = "1.0.0"
)

// ErrTelemetryQueueFull is returned when the bounded async queue is saturated.
var ErrTelemetryQueueFull = errors.New("telemetry publish queue is full")

// KeystrokeTelemetryEnvelope is the Contract-First, 0-PII event published to Pub/Sub -> BigQuery.
type KeystrokeTelemetryEnvelope struct {
	SchemaVersion string                  `json:"schema_version"`
	SessionID     string                  `json:"session_id"`
	EventCount    int                     `json:"event_count"`
	PublishTime   time.Time               `json:"publish_time"`
	Events        []domain.KeystrokeEvent `json:"events"`
}

// PubSubConfig configures the REST v1 Cloud Pub/Sub publisher (emulator or production GCP).
type PubSubConfig struct {
	ProjectID    string
	TopicID      string
	EmulatorHost string // e.g. "pubsub-emulator:8085" (if empty, uses https://pubsub.googleapis.com)
	Subscription string // optional default pull subscription created in emulator mode
	QueueSize    int
	MaxRetries   int
	RetryBackoff time.Duration // base backoff for transient 5xx/429 errors (default 100ms)
	HTTPClient   *http.Client
	TokenFunc    func(ctx context.Context) (token string, expiresIn time.Duration, err error) // optional Bearer token provider
}

type publishJob struct {
	envelope KeystrokeTelemetryEnvelope
}

// PubSubTelemetryPublisher implements ports.TelemetryPublisherPort asynchronously
// so POST /v1/sessions remains non-blocking (< 50 ms) regardless of Pub/Sub latency.
type PubSubTelemetryPublisher struct {
	cfg         PubSubConfig
	baseURL     string
	client      *http.Client
	queue       chan publishJob
	stopOnce    sync.Once
	wg          sync.WaitGroup
	tokenMu     sync.Mutex
	cachedToken string
	tokenExpiry time.Time
}

// NewPubSubTelemetryPublisher initializes the async worker and, when running against
// a local Pub/Sub emulator, ensures the topic and default pull subscription exist.
func NewPubSubTelemetryPublisher(cfg PubSubConfig) *PubSubTelemetryPublisher {
	if cfg.ProjectID == "" {
		cfg.ProjectID = "app-mecanografia-local"
	}
	if cfg.TopicID == "" {
		cfg.TopicID = "keystroke-events"
	}
	if cfg.Subscription == "" {
		cfg.Subscription = cfg.TopicID + "-analytics-sub"
	}
	if cfg.QueueSize <= 0 {
		cfg.QueueSize = defaultQueueSize
	}
	if cfg.MaxRetries <= 0 {
		cfg.MaxRetries = defaultMaxRetries
	}
	if cfg.RetryBackoff <= 0 {
		cfg.RetryBackoff = 100 * time.Millisecond
	}
	client := cfg.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: defaultPublishTimout}
	}

	baseURL := "https://pubsub.googleapis.com"
	if host := strings.TrimSpace(cfg.EmulatorHost); host != "" {
		if strings.HasPrefix(host, "http://") || strings.HasPrefix(host, "https://") {
			baseURL = strings.TrimRight(host, "/")
		} else {
			baseURL = "http://" + strings.TrimRight(host, "/")
		}
	}

	p := &PubSubTelemetryPublisher{
		cfg:     cfg,
		baseURL: baseURL,
		client:  client,
		queue:   make(chan publishJob, cfg.QueueSize),
	}

	if strings.TrimSpace(cfg.EmulatorHost) != "" {
		initCtx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		p.ensureEmulatorResources(initCtx)
		cancel()
	}

	p.wg.Add(1)
	go p.worker()
	return p
}

// PublishKeystrokeBatch enqueues a defensive copy of the batch and returns immediately (< 1 ms).
func (p *PubSubTelemetryPublisher) PublishKeystrokeBatch(
	_ context.Context,
	sessionID string,
	batch []domain.KeystrokeEvent,
) error {
	if sessionID == "" || len(batch) == 0 {
		return nil
	}
	copied := make([]domain.KeystrokeEvent, len(batch))
	copy(copied, batch)

	env := KeystrokeTelemetryEnvelope{
		SchemaVersion: schemaVersionV1,
		SessionID:     sessionID,
		EventCount:    len(copied),
		PublishTime:   time.Now().UTC(),
		Events:        copied,
	}

	select {
	case p.queue <- publishJob{envelope: env}:
		return nil
	default:
		p.logEvent("WARNING", "telemetry_queue_full", sessionID, len(copied), 0, "dropped batch")
		return ErrTelemetryQueueFull
	}
}

// Close stops accepting new batches and drains queued messages until drained or ctx expires.
func (p *PubSubTelemetryPublisher) Close(ctx context.Context) error {
	p.stopOnce.Do(func() {
		close(p.queue)
	})
	done := make(chan struct{})
	go func() {
		p.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (p *PubSubTelemetryPublisher) worker() {
	defer p.wg.Done()
	for job := range p.queue {
		var status int
		var err error
		for attempt := 0; attempt <= p.cfg.MaxRetries; attempt++ {
			ctx, cancel := context.WithTimeout(context.Background(), defaultPublishTimout)
			status, err = p.publishREST(ctx, job.envelope)
			cancel()
			if err == nil {
				break
			}
			// Retry only on network errors (status == 0), HTTP 429, or transient 5xx
			retryable := status == 0 || status == http.StatusTooManyRequests || status >= 500
			if !retryable || attempt == p.cfg.MaxRetries {
				break
			}
			time.Sleep(p.cfg.RetryBackoff * time.Duration(attempt+1))
		}
		if err != nil {
			p.logEvent("WARNING", "telemetry_publish_error", job.envelope.SessionID, job.envelope.EventCount, status, err.Error())
		} else {
			p.logEvent("INFO", "telemetry_published", job.envelope.SessionID, job.envelope.EventCount, status, "")
		}
	}
}

type pubsubMessage struct {
	Data       string            `json:"data"`
	Attributes map[string]string `json:"attributes,omitempty"`
}

type pubsubPublishRequest struct {
	Messages []pubsubMessage `json:"messages"`
}

func (p *PubSubTelemetryPublisher) publishREST(ctx context.Context, env KeystrokeTelemetryEnvelope) (int, error) {
	rawPayload, err := json.Marshal(env)
	if err != nil {
		return 0, fmt.Errorf("marshal envelope: %w", err)
	}

	body, err := json.Marshal(pubsubPublishRequest{
		Messages: []pubsubMessage{
			{
				Data: base64.StdEncoding.EncodeToString(rawPayload),
				Attributes: map[string]string{
					"schema_version": env.SchemaVersion,
					"session_id":     env.SessionID,
					"event_count":    fmt.Sprintf("%d", env.EventCount),
				},
			},
		},
	})
	if err != nil {
		return 0, fmt.Errorf("marshal pubsub request: %w", err)
	}

	endpoint := fmt.Sprintf("%s/v1/projects/%s/topics/%s:publish", p.baseURL, p.cfg.ProjectID, p.cfg.TopicID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")

	if strings.TrimSpace(p.cfg.EmulatorHost) == "" {
		token, tokErr := p.resolveGCPToken(ctx)
		if tokErr != nil {
			return 0, tokErr
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
	}

	resp, err := p.client.Do(req)
	if err != nil {
		return 0, err
	}
	defer func() { _ = resp.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode == http.StatusNotFound && strings.TrimSpace(p.cfg.EmulatorHost) != "" {
		p.ensureEmulatorResources(ctx)
		retryReq, rErr := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
		if rErr != nil {
			return resp.StatusCode, rErr
		}
		retryReq.Header.Set("Content-Type", "application/json")
		retryResp, rErr := p.client.Do(retryReq)
		if rErr != nil {
			return 0, rErr
		}
		defer func() { _ = retryResp.Body.Close() }()
		_, _ = io.Copy(io.Discard, io.LimitReader(retryResp.Body, 4096))
		if retryResp.StatusCode < 200 || retryResp.StatusCode >= 300 {
			return retryResp.StatusCode, fmt.Errorf("pubsub retry status %d", retryResp.StatusCode)
		}
		return retryResp.StatusCode, nil
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return resp.StatusCode, fmt.Errorf("pubsub publish status %d", resp.StatusCode)
	}
	return resp.StatusCode, nil
}

func (p *PubSubTelemetryPublisher) ensureEmulatorResources(ctx context.Context) {
	topicPath := fmt.Sprintf("projects/%s/topics/%s", p.cfg.ProjectID, p.cfg.TopicID)
	topicURL := fmt.Sprintf("%s/v1/%s", p.baseURL, topicPath)
	req, err := http.NewRequestWithContext(ctx, http.MethodPut, topicURL, bytes.NewReader([]byte("{}")))
	if err == nil {
		req.Header.Set("Content-Type", "application/json")
		if resp, doErr := p.client.Do(req); doErr == nil {
			_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1024))
			_ = resp.Body.Close()
		}
	}

	if p.cfg.Subscription != "" {
		subURL := fmt.Sprintf("%s/v1/projects/%s/subscriptions/%s", p.baseURL, p.cfg.ProjectID, p.cfg.Subscription)
		subBody, _ := json.Marshal(map[string]string{"topic": topicPath})
		sreq, serr := http.NewRequestWithContext(ctx, http.MethodPut, subURL, bytes.NewReader(subBody))
		if serr == nil {
			sreq.Header.Set("Content-Type", "application/json")
			if sresp, sdoErr := p.client.Do(sreq); sdoErr == nil {
				_, _ = io.Copy(io.Discard, io.LimitReader(sresp.Body, 1024))
				_ = sresp.Body.Close()
			}
		}
	}
}

func (p *PubSubTelemetryPublisher) resolveGCPToken(ctx context.Context) (string, error) {
	p.tokenMu.Lock()
	if p.cachedToken != "" && time.Now().Before(p.tokenExpiry) {
		tok := p.cachedToken
		p.tokenMu.Unlock()
		return tok, nil
	}
	p.tokenMu.Unlock()

	var accessToken string
	var ttl time.Duration
	var err error

	if p.cfg.TokenFunc != nil {
		accessToken, ttl, err = p.cfg.TokenFunc(ctx)
		if err != nil {
			return "", err
		}
	} else {
		// Cloud Run Metadata Server token (zero external SDK dependency)
		req, reqErr := http.NewRequestWithContext(
			ctx,
			http.MethodGet,
			"http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
			nil,
		)
		if reqErr != nil {
			return "", reqErr
		}
		req.Header.Set("Metadata-Flavor", "Google")
		resp, doErr := p.client.Do(req)
		if doErr != nil {
			return "", fmt.Errorf("gcp metadata token: %w", doErr)
		}
		defer func() { _ = resp.Body.Close() }()
		var tok struct {
			AccessToken string `json:"access_token"`
			ExpiresIn   int    `json:"expires_in"`
		}
		if decErr := json.NewDecoder(resp.Body).Decode(&tok); decErr != nil {
			return "", decErr
		}
		accessToken = tok.AccessToken
		if tok.ExpiresIn > 0 {
			ttl = time.Duration(tok.ExpiresIn) * time.Second
		}
	}

	if accessToken != "" {
		if ttl <= defaultTokenRefresh {
			ttl = 5 * time.Minute
		}
		p.tokenMu.Lock()
		p.cachedToken = accessToken
		p.tokenExpiry = time.Now().Add(ttl - defaultTokenRefresh)
		p.tokenMu.Unlock()
	}
	return accessToken, nil
}

func (p *PubSubTelemetryPublisher) logEvent(
	severity string,
	event string,
	sessionID string,
	count int,
	status int,
	errMsg string,
) {
	entry := map[string]any{
		"severity":   severity,
		"event":      event,
		"session_id": sessionID,
		"count":      count,
		"topic":      p.cfg.TopicID,
		"timestamp":  time.Now().UTC().Format(time.RFC3339Nano),
	}
	if status > 0 {
		entry["status"] = status
	}
	if errMsg != "" {
		entry["error"] = errMsg
	}
	if b, err := json.Marshal(entry); err == nil {
		log.Println(string(b))
	}
}
