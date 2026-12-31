// Package cert implements Zero-Trust synchronous IKI anti-cheat evaluation (< 50 ms)
// and Ed25519 Open Badges 3.0 signing/verification using 100% Go stdlib (ADR-0005, NFR-07, NFR-08).
//
// @adr ADR-0005
// @contract contracts/sql/001_init.sql (skill_badges), contracts/openapi/v1.yaml
// @nfr NFR-07 (integrity_score >= 0.85 + Ed25519), NFR-08 (0 email / 0 raw keystrokes in public badge)
package cert

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

const (
	MinIntegrityScore = 0.85
	MinAccuracyPct    = 95.0
	MinKeystrokes     = 15
	MinAvgIKIMs       = 25.0 // > ~480 WPM sustained is inhuman
	MinStdDevIKIMs    = 8.0  // fixed-interval macro bot detection
)

// IKIReport holds the deterministic server-side evaluation of a keystroke batch.
type IKIReport struct {
	NetWPM         float64
	AccuracyPct    float64
	IntegrityScore float64
	AvgIKIMs       float64
	StdDevIKIMs    float64
	Passed         bool
	Reason         string
}

// EvaluateIKISync recomputes WPM, accuracy, and anti-bot integrity score in < 1 ms (Zero-Trust).
func EvaluateIKISync(batch []domain.KeystrokeEvent) IKIReport {
	if len(batch) < MinKeystrokes {
		return IKIReport{
			IntegrityScore: 0.0,
			Passed:         false,
			Reason:         fmt.Sprintf("insufficient keystrokes (%d < %d)", len(batch), MinKeystrokes),
		}
	}

	var (
		correctCount  int
		nonMonoCount  int
		inhumanFast   int
		ikiValues     = make([]float64, 0, len(batch))
		prevTimestamp = -1.0
	)

	firstTS := batch[0].TimestampMs
	lastTS := batch[len(batch)-1].TimestampMs

	for i, ev := range batch {
		if ev.IsCorrect {
			correctCount++
		}
		if prevTimestamp >= 0 && ev.TimestampMs < prevTimestamp {
			nonMonoCount++
		}
		prevTimestamp = ev.TimestampMs

		if i > 0 {
			iki := ev.IKIMs
			if iki <= 0 && ev.TimestampMs > batch[i-1].TimestampMs {
				iki = ev.TimestampMs - batch[i-1].TimestampMs
			}
			if iki > 0 {
				ikiValues = append(ikiValues, iki)
				if iki < 10.0 {
					inhumanFast++
				}
			}
		}
	}

	accuracy := (float64(correctCount) / float64(len(batch))) * 100.0
	elapsedMs := lastTS - firstTS
	if elapsedMs <= 0 {
		elapsedMs = 1.0
	}
	netWPM := (float64(correctCount) / 5.0) / (elapsedMs / 60000.0)

	avgIKI, stdDevIKI := meanAndStdDev(ikiValues)

	score := 1.0
	reasons := make([]string, 0, 3)

	if nonMonoCount > 0 {
		score -= 0.40
		reasons = append(reasons, "non-monotonic timestamps detected")
	}
	if len(ikiValues) == 0 || avgIKI < MinAvgIKIMs {
		score -= 0.50
		reasons = append(reasons, fmt.Sprintf("inhuman typing speed (avg_iki=%.1fms < %.0fms)", avgIKI, MinAvgIKIMs))
	}
	if float64(inhumanFast)/float64(len(batch)) > 0.25 {
		score -= 0.35
		reasons = append(reasons, "excessive sub-10ms keystroke bursts")
	}
	if len(ikiValues) >= MinKeystrokes-1 && stdDevIKI < MinStdDevIKIMs {
		score -= 0.40
		reasons = append(reasons, fmt.Sprintf("robotic cadence variance (stddev=%.2fms < %.0fms)", stdDevIKI, MinStdDevIKIMs))
	}

	if score < 0 {
		score = 0
	}
	score = math.Round(score*1000) / 1000
	accuracy = math.Round(accuracy*100) / 100
	netWPM = math.Round(netWPM*100) / 100

	passed := score >= MinIntegrityScore && accuracy >= MinAccuracyPct
	if !passed && accuracy < MinAccuracyPct {
		reasons = append(reasons, fmt.Sprintf("accuracy %.1f%% below required %.1f%%", accuracy, MinAccuracyPct))
	}

	return IKIReport{
		NetWPM:         netWPM,
		AccuracyPct:    accuracy,
		IntegrityScore: score,
		AvgIKIMs:       math.Round(avgIKI*100) / 100,
		StdDevIKIMs:    math.Round(stdDevIKI*100) / 100,
		Passed:         passed,
		Reason:         strings.Join(reasons, "; "),
	}
}

func meanAndStdDev(vals []float64) (float64, float64) {
	if len(vals) == 0 {
		return 0, 0
	}
	sum := 0.0
	for _, v := range vals {
		sum += v
	}
	mean := sum / float64(len(vals))
	varSq := 0.0
	for _, v := range vals {
		d := v - mean
		varSq += d * d
	}
	return mean, math.Sqrt(varSq / float64(len(vals)))
}

// Ed25519Signer signs and verifies Open Badges 3.0 VerifiableCredentials.
type Ed25519Signer struct {
	privateKey ed25519.PrivateKey
	publicKey  ed25519.PublicKey
}

// NewEd25519Signer loads a 32-byte seed from BADGE_ED25519_PRIVATE_KEY (Base64 or hex),
// or derives a deterministic local dev key so Docker restarts preserve verification parity.
func NewEd25519Signer(rawEnv string) *Ed25519Signer {
	trimmed := strings.TrimSpace(rawEnv)
	var seed []byte
	if trimmed != "" {
		if b, err := base64.StdEncoding.DecodeString(trimmed); err == nil && len(b) == ed25519.SeedSize {
			seed = b
		} else if b, err := hex.DecodeString(trimmed); err == nil && len(b) == ed25519.SeedSize {
			seed = b
		}
	}
	if len(seed) != ed25519.SeedSize {
		h := sha256.Sum256([]byte("app-mecanografia:dev-ed25519-seed:v1"))
		seed = h[:]
	}
	priv := ed25519.NewKeyFromSeed(seed)
	pub := priv.Public().(ed25519.PublicKey)
	return &Ed25519Signer{privateKey: priv, publicKey: pub}
}

func (s *Ed25519Signer) PublicKeyBase64() string {
	return base64.StdEncoding.EncodeToString(s.publicKey)
}

// BuildAndSignOpenBadgeV3 constructs a 0-PII Open Badges 3.0 JSON-LD credential and signs it with Ed25519.
func (s *Ed25519Signer) BuildAndSignOpenBadgeV3(
	badgeID string,
	displayName string,
	trackType string,
	physicalStandard string,
	netWPM float64,
	accuracyPct float64,
	publicVerifyURL string,
	issuedAt time.Time,
) (payloadJSON []byte, signatureHex string, err error) {
	if len(displayName) > 63 {
		displayName = displayName[:63]
	}
	if displayName == "" {
		displayName = "Certified Typist"
	}

	// NFR-08: Zero PII (no email, no raw keystrokes)
	credential := map[string]any{
		"@context": []string{
			"https://www.w3.org/2018/credentials/v1",
			"https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
		},
		"id":           publicVerifyURL,
		"type":         []string{"VerifiableCredential", "OpenBadgeCredential"},
		"name":         fmt.Sprintf("APP-Mecanografia Certified (%s · %.1f WPM)", trackType, netWPM),
		"issuer": map[string]any{
			"id":   "https://app-mecanografia.dev",
			"type": []string{"Profile"},
			"name": "APP-Mecanografia",
		},
		"issuanceDate": issuedAt.UTC().Format(time.RFC3339),
		"credentialSubject": map[string]any{
			"type":              []string{"AchievementSubject"},
			"display_name":      displayName,
			"track_type":        trackType,
			"physical_standard": physicalStandard,
			"net_wpm":           netWPM,
			"accuracy_pct":      accuracyPct,
			"badge_id":          badgeID,
		},
	}

	canonical, err := json.Marshal(credential)
	if err != nil {
		return nil, "", err
	}
	canonical = canonicalizeJSON(canonical)
	sig := ed25519.Sign(s.privateKey, canonical)
	return canonical, hex.EncodeToString(sig), nil
}

// canonicalizeJSON normalizes JSON key order & whitespace so PostgreSQL JSONB round-trips verify 1:1.
func canonicalizeJSON(raw []byte) []byte {
	var parsed any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return raw
	}
	canon, err := json.Marshal(parsed)
	if err != nil {
		return raw
	}
	return canon
}

// VerifySignature checks an Open Badges 3.0 canonical payload against its hex Ed25519 signature.
func (s *Ed25519Signer) VerifySignature(payloadJSON []byte, signatureHex string) bool {
	sig, err := hex.DecodeString(strings.TrimSpace(signatureHex))
	if err != nil || len(sig) != ed25519.SignatureSize {
		return false
	}
	return ed25519.Verify(s.publicKey, canonicalizeJSON(payloadJSON), sig)
}
