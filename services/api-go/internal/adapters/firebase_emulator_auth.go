// FirebaseAuthEmulatorVerifier implements AuthVerifierPort against the local
// Firebase Auth Emulator (or GCP Identity Platform accounts:lookup endpoint).
//
// @adr ADR-0003, ADR-0006
package adapters

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

// FirebaseAuthVerifier verifies ID tokens via Identity Toolkit accounts:lookup.
type FirebaseAuthVerifier struct {
	baseURL string
	apiKey  string
	client  *http.Client
}

// NewFirebaseAuthEmulatorVerifier targets FIREBASE_AUTH_EMULATOR_HOST (e.g. "firebase-auth:9099").
func NewFirebaseAuthEmulatorVerifier(emulatorHost string) *FirebaseAuthVerifier {
	host := strings.TrimSpace(emulatorHost)
	if !strings.HasPrefix(host, "http://") && !strings.HasPrefix(host, "https://") {
		host = "http://" + host
	}
	return &FirebaseAuthVerifier{
		baseURL: strings.TrimRight(host, "/"),
		apiKey:  "fake-api-key",
		client:  &http.Client{Timeout: 5 * time.Second},
	}
}

func (v *FirebaseAuthVerifier) VerifyBearerToken(ctx context.Context, token string) (domain.AuthenticatedUser, error) {
	cleaned := strings.TrimSpace(token)
	if cleaned == "" {
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}

	payload, _ := json.Marshal(map[string]string{"idToken": cleaned})
	endpoint := fmt.Sprintf("%s/identitytoolkit.googleapis.com/v1/accounts:lookup?key=%s", v.baseURL, v.apiKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := v.client.Do(req)
	if err != nil || resp.StatusCode != http.StatusOK {
		if resp != nil {
			_ = resp.Body.Close()
		}
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}
	defer resp.Body.Close()

	var parsed struct {
		Users []struct {
			LocalID     string `json:"localId"`
			Email       string `json:"email"`
			DisplayName string `json:"displayName"`
		} `json:"users"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil || len(parsed.Users) == 0 {
		return domain.AuthenticatedUser{}, ErrUnauthorizedToken
	}

	u := parsed.Users[0]
	displayName := strings.TrimSpace(u.DisplayName)
	if displayName == "" {
		displayName = u.Email
	}
	if len(displayName) > 63 {
		displayName = displayName[:63]
	}

	return domain.AuthenticatedUser{
		UserID:      u.LocalID,
		Email:       u.Email,
		DisplayName: displayName,
	}, nil
}
