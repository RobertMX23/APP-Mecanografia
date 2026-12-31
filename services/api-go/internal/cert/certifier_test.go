package cert

import (
	"strings"
	"testing"
	"time"

	"github.com/RobertMX23/APP-Mecanografia/services/api-go/internal/domain"
)

func buildHumanBatch(count int) []domain.KeystrokeEvent {
	// Natural human IKI cadence with realistic variance (110ms..240ms)
	pattern := []float64{130, 185, 115, 220, 145, 195, 125, 240, 160, 110}
	out := make([]domain.KeystrokeEvent, 0, count)
	ts := 1000.0
	for i := 0; i < count; i++ {
		iki := 0.0
		if i > 0 {
			iki = pattern[i%len(pattern)]
			ts += iki
		}
		out = append(out, domain.KeystrokeEvent{
			SeqIdx:       i,
			TimestampMs:  ts,
			IKIMs:        iki,
			PhysicalCode: "KeyA",
			ExpectedChar: "a",
			ActualChar:   "a",
			IsCorrect:    true,
			CaretIndex:   i,
		})
	}
	return out
}

func TestEvaluateIKISync_PassesHumanAndRejectsMacroBot(t *testing.T) {
	human := EvaluateIKISync(buildHumanBatch(25))
	if !human.Passed || human.IntegrityScore < MinIntegrityScore || human.AccuracyPct < MinAccuracyPct {
		t.Fatalf("expected human batch to pass, got %+v", human)
	}

	// Fixed-interval macro bot (every keystroke exactly 100.0 ms -> stddev == 0)
	botBatch := make([]domain.KeystrokeEvent, 0, 25)
	ts := 1000.0
	for i := 0; i < 25; i++ {
		iki := 0.0
		if i > 0 {
			iki = 100.0
			ts += iki
		}
		botBatch = append(botBatch, domain.KeystrokeEvent{
			SeqIdx:       i,
			TimestampMs:  ts,
			IKIMs:        iki,
			PhysicalCode: "KeyA",
			ExpectedChar: "a",
			ActualChar:   "a",
			IsCorrect:    true,
		})
	}
	bot := EvaluateIKISync(botBatch)
	if bot.Passed || bot.IntegrityScore >= MinIntegrityScore {
		t.Fatalf("expected fixed-interval macro bot to fail, got %+v", bot)
	}
}

func TestEd25519Signer_SignsVerifiesAndDetectsTampering(t *testing.T) {
	signer := NewEd25519Signer("")
	payload, sig, err := signer.BuildAndSignOpenBadgeV3(
		"badge-uuid-001",
		"Roberto Garcia",
		"fundamentos",
		"ISO",
		68.5,
		98.2,
		"https://app-mecanografia.dev/v1/badges/badge-uuid-001/verify",
		time.Date(2026, 12, 31, 20, 0, 0, 0, time.UTC),
	)
	if err != nil {
		t.Fatalf("BuildAndSignOpenBadgeV3 failed: %v", err)
	}
	if strings.Contains(strings.ToLower(string(payload)), "email") {
		t.Fatalf("NFR-08 violation: public badge payload must not contain email")
	}
	if !signer.VerifySignature(payload, sig) {
		t.Fatalf("expected valid Ed25519 signature to verify")
	}

	// Tamper WPM in payload -> signature MUST fail
	tampered := []byte(strings.Replace(string(payload), "68.5", "199.9", 1))
	if signer.VerifySignature(tampered, sig) {
		t.Fatalf("expected tampered Open Badges payload to FAIL Ed25519 verification")
	}
}
