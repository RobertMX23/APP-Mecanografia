package adapters_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/adapters"
)

func TestFirebaseAuthEmulatorVerifier_ValidAndInvalidTokens(t *testing.T) {
	mockEmulator := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]string
		_ = json.NewDecoder(r.Body).Decode(&body)
		if body["idToken"] != "real-emu-jwt" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"users": []map[string]string{
				{
					"localId":     "uid-emu-123",
					"email":       "roberto@app-mecanografia.dev",
					"displayName": "Roberto Garcia",
				},
			},
		})
	}))
	defer mockEmulator.Close()

	verifier := adapters.NewFirebaseAuthEmulatorVerifier(mockEmulator.URL)

	user, err := verifier.VerifyBearerToken(context.Background(), "real-emu-jwt")
	if err != nil {
		t.Fatalf("expected valid user, got error: %v", err)
	}
	if user.UserID != "uid-emu-123" || user.DisplayName != "Roberto Garcia" {
		t.Fatalf("unexpected user: %+v", user)
	}

	if _, err := verifier.VerifyBearerToken(context.Background(), "bad-token"); err == nil {
		t.Fatalf("expected error for invalid token")
	}
}
