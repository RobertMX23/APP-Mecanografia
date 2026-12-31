package adapters

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

func TestPubSubTelemetryPublisher_AsyncNonBlockingAndZeroPII(t *testing.T) {
	var mu sync.Mutex
	var received []KeystrokeTelemetryEnvelope
	var receivedPath string

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPut {
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{}`))
			return
		}
		// Simulate slow Pub/Sub network to prove PublishKeystrokeBatch never blocks caller
		time.Sleep(80 * time.Millisecond)

		var req pubsubPublishRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		if len(req.Messages) != 1 {
			http.Error(w, "expected 1 message", http.StatusBadRequest)
			return
		}
		raw, err := base64.StdEncoding.DecodeString(req.Messages[0].Data)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		// NFR-08: ensure zero PII keys appear in serialized payload
		rawStr := string(raw)
		for _, forbidden := range []string{"email", "display_name", "Authorization", "Bearer"} {
			if strings.Contains(rawStr, forbidden) {
				t.Errorf("NFR-08 violation: found forbidden field %q in telemetry payload", forbidden)
			}
		}

		var env KeystrokeTelemetryEnvelope
		if err := json.Unmarshal(raw, &env); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		mu.Lock()
		receivedPath = r.URL.Path
		received = append(received, env)
		mu.Unlock()

		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"messageIds":["msg-1"]}`))
	}))
	defer srv.Close()

	pub := NewPubSubTelemetryPublisher(PubSubConfig{
		ProjectID:    "test-proj",
		TopicID:      "keystroke-events",
		EmulatorHost: srv.URL,
		QueueSize:    16,
	})

	batch := []domain.KeystrokeEvent{
		{SeqIdx: 0, TimestampMs: 100, IKIMs: 0, PhysicalCode: "KeyJ", ExpectedChar: "j", ActualChar: "j", IsCorrect: true, CaretIndex: 0},
		{SeqIdx: 1, TimestampMs: 220, IKIMs: 120, PhysicalCode: "KeyF", ExpectedChar: "f", ActualChar: "f", IsCorrect: true, CaretIndex: 1},
	}

	start := time.Now()
	if err := pub.PublishKeystrokeBatch(context.Background(), "sess-pubsub-01", batch); err != nil {
		t.Fatalf("PublishKeystrokeBatch returned error: %v", err)
	}
	elapsed := time.Since(start)
	if elapsed > 25*time.Millisecond {
		t.Fatalf("expected non-blocking enqueue (< 25 ms), took %v", elapsed)
	}

	// Graceful drain must wait for in-flight publish
	drainCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := pub.Close(drainCtx); err != nil {
		t.Fatalf("Close failed: %v", err)
	}

	mu.Lock()
	defer mu.Unlock()
	if receivedPath != "/v1/projects/test-proj/topics/keystroke-events:publish" {
		t.Fatalf("unexpected Pub/Sub endpoint path: %s", receivedPath)
	}
	if len(received) != 1 {
		t.Fatalf("expected 1 published envelope, got %d", len(received))
	}
	if received[0].SessionID != "sess-pubsub-01" || received[0].EventCount != 2 || received[0].SchemaVersion != "1.0.0" {
		t.Fatalf("unexpected envelope: %+v", received[0])
	}
}

func TestPubSubTelemetryPublisher_RetriesTransient503(t *testing.T) {
	var mu sync.Mutex
	attempts := 0

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPut {
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{}`))
			return
		}
		mu.Lock()
		attempts++
		cur := attempts
		mu.Unlock()
		if cur < 3 {
			http.Error(w, "service unavailable", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"messageIds":["msg-retry-ok"]}`))
	}))
	defer srv.Close()

	pub := NewPubSubTelemetryPublisher(PubSubConfig{
		ProjectID:    "test-proj",
		TopicID:      "keystroke-events",
		EmulatorHost: srv.URL,
		MaxRetries:   2,
		RetryBackoff: 10 * time.Millisecond,
	})

	_ = pub.PublishKeystrokeBatch(context.Background(), "sess-retry-01", []domain.KeystrokeEvent{
		{SeqIdx: 0, TimestampMs: 50, PhysicalCode: "KeyA", ExpectedChar: "a", ActualChar: "a", IsCorrect: true},
	})

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_ = pub.Close(ctx)

	mu.Lock()
	defer mu.Unlock()
	if attempts != 3 {
		t.Fatalf("expected 3 attempts (2 retries after 503), got %d", attempts)
	}
}

func TestPubSubTelemetryPublisher_CachesGCPToken(t *testing.T) {
	tokenCalls := 0
	pub := NewPubSubTelemetryPublisher(PubSubConfig{
		ProjectID: "prod-proj",
		TopicID:   "keystroke-events",
		TokenFunc: func(_ context.Context) (string, time.Duration, error) {
			tokenCalls++
			return "gcp-oauth-token-123", 1 * time.Hour, nil
		},
	})
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), time.Second)
		defer cancel()
		_ = pub.Close(ctx)
	}()

	tok1, err := pub.resolveGCPToken(context.Background())
	if err != nil || tok1 != "gcp-oauth-token-123" {
		t.Fatalf("unexpected first token: %q err=%v", tok1, err)
	}
	tok2, err := pub.resolveGCPToken(context.Background())
	if err != nil || tok2 != "gcp-oauth-token-123" {
		t.Fatalf("unexpected second token: %q err=%v", tok2, err)
	}
	if tokenCalls != 1 {
		t.Fatalf("expected cached token (1 call), got %d calls", tokenCalls)
	}
}
