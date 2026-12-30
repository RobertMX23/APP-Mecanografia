-- APP-Mecanografia — Migración Inicial PostgreSQL (Cloud SQL)
-- Versión de contrato: v1.0.1 (Contract-First — Fuente de verdad para ERD #9)
-- Convención: Entidad de dominio = Singular (User) | Tabla SQL = Plural snake_case (users).
-- Nota: KEYSTROKE_EVENT_BQ vive en BigQuery vía Cloud Pub/Sub en Fase 2 (ADR-0004).

CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    auth_provider VARCHAR(32) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE keyboard_profiles (
    profile_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    physical_standard VARCHAR(8) NOT NULL CHECK (physical_standard IN ('ANSI', 'ISO', 'JIS')),
    layout_id VARCHAR(64) NOT NULL,
    charset_mode VARCHAR(16) NOT NULL CHECK (charset_mode IN ('ascii', 'unicode')),
    is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE content_capsules (
    capsule_id UUID PRIMARY KEY,
    track_type VARCHAR(32) NOT NULL,
    language VARCHAR(16) NOT NULL,
    charset_mode VARCHAR(16) NOT NULL CHECK (charset_mode IN ('ascii', 'unicode')),
    difficulty_level SMALLINT NOT NULL CHECK (difficulty_level BETWEEN 1 AND 10),
    validate_newlines BOOLEAN NOT NULL DEFAULT FALSE,
    raw_text_nfc TEXT NOT NULL,
    grapheme_count INTEGER NOT NULL CHECK (grapheme_count > 0),
    source_type VARCHAR(32) NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE typing_sessions (
    session_id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    guest_id VARCHAR(64),
    profile_id UUID NOT NULL REFERENCES keyboard_profiles(profile_id),
    capsule_id UUID NOT NULL REFERENCES content_capsules(capsule_id),
    error_policy VARCHAR(24) NOT NULL CHECK (error_policy IN ('flow', 'strict', 'diacritic-tolerant')),
    gross_wpm REAL NOT NULL,
    net_wpm REAL NOT NULL,
    accuracy_pct REAL NOT NULL,
    integrity_score REAL NOT NULL DEFAULT 1.0,
    is_certifiable BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ghost_tracks (
    ghost_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    capsule_id UUID NOT NULL REFERENCES content_capsules(capsule_id),
    session_id UUID NOT NULL REFERENCES typing_sessions(session_id) ON DELETE CASCADE,
    net_wpm REAL NOT NULL,
    timeline_blob_uri TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE certification_challenges (
    challenge_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    capsule_id UUID NOT NULL REFERENCES content_capsules(capsule_id),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE skill_badges (
    badge_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    session_id UUID NOT NULL UNIQUE REFERENCES typing_sessions(session_id),
    track_type VARCHAR(32) NOT NULL,
    physical_standard VARCHAR(8) NOT NULL CHECK (physical_standard IN ('ANSI', 'ISO', 'JIS')),
    net_wpm REAL NOT NULL,
    accuracy_pct REAL NOT NULL,
    open_badge_v3_payload JSONB NOT NULL,
    signature_hash VARCHAR(256) NOT NULL,
    public_verify_url TEXT NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE weak_key_profiles (
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    bigram_key VARCHAR(16) NOT NULL,
    avg_iki_ms REAL NOT NULL,
    error_rate REAL NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, bigram_key)
);
