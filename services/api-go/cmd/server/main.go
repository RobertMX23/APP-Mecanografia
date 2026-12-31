// Cloud Run entrypoint for APP-Mecanografia Core API (services/api-go).
//
// @adr ADR-0003, ADR-0004, ADR-0006
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/adapters"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/httpapi"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/ports"
	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/repo"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	var store ports.RepositoryPort
	if dsn := os.Getenv("CLOUD_SQL_DSN"); dsn != "" {
		pgStore, err := repo.NewPostgresRepository(dsn, repo.DefaultSeedCapsules())
		if err != nil {
			log.Fatalf("failed to connect to PostgreSQL (CLOUD_SQL_DSN): %v", err)
		}
		defer func() { _ = pgStore.Close() }()
		log.Printf("connected to PostgreSQL (CLOUD_SQL_DSN)")
		store = pgStore
	} else {
		log.Printf("using InMemoryRepository (no CLOUD_SQL_DSN set)")
		store = repo.NewInMemoryRepository(repo.DefaultSeedCapsules())
	}
	var telemetry ports.TelemetryPublisherPort
	var closeTelemetry func(context.Context) error
	if emuHost := os.Getenv("PUBSUB_EMULATOR_HOST"); emuHost != "" || os.Getenv("PUBSUB_TOPIC_KEYSTROKES") != "" {
		ps := adapters.NewPubSubTelemetryPublisher(adapters.PubSubConfig{
			ProjectID:    os.Getenv("GCP_PROJECT_ID"),
			TopicID:      os.Getenv("PUBSUB_TOPIC_KEYSTROKES"),
			EmulatorHost: emuHost,
		})
		log.Printf("using PubSubTelemetryPublisher (topic=%s emulator=%s)", os.Getenv("PUBSUB_TOPIC_KEYSTROKES"), emuHost)
		telemetry = ps
		closeTelemetry = ps.Close
	} else {
		log.Printf("using NoopTelemetryPublisher (no PUBSUB_EMULATOR_HOST / PUBSUB_TOPIC_KEYSTROKES set)")
		telemetry = adapters.NewNoopTelemetryPublisher()
	}

	var auth ports.AuthVerifierPort
	if emuHost := os.Getenv("FIREBASE_AUTH_EMULATOR_HOST"); emuHost != "" {
		log.Printf("using Firebase Auth Emulator at %s", emuHost)
		auth = adapters.NewFirebaseAuthEmulatorVerifier(emuHost)
	} else {
		auth = adapters.NewStaticJWTVerifier(map[string]domain.AuthenticatedUser{
			"dev-token": {
				UserID:      "dev-user-001",
				Email:       "dev@app-mecanografia.dev",
				DisplayName: "Developer Local",
			},
		})
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           httpapi.NewServer(store, telemetry, auth),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		log.Printf("services/api-go listening on :%s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
	if closeTelemetry != nil {
		_ = closeTelemetry(ctx)
	}
}
