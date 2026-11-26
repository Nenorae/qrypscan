-- File: indexer/src/db/schemas/07_ezsign_schema.sql
-- Description: Sets up the ezsign schema, identity_mappings table, and role permissions.

-- === 1. SCHEMA DEFINITION ===
CREATE SCHEMA IF NOT EXISTS ezsign;

-- === 2. IDENTITY MAPPINGS TABLE ===
CREATE TABLE IF NOT EXISTS ezsign.identity_mappings (
    id BIGSERIAL PRIMARY KEY,
    uuid VARCHAR(128) NOT NULL,
    user_hash VARCHAR(66) NOT NULL,
    doc_type VARCHAR(32) DEFAULT 'KTP',
    client_type VARCHAR(8) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ DEFAULT NOW(),
    verification_count INT DEFAULT 1,
    CONSTRAINT uq_ezsign_identity_uuid UNIQUE (uuid)
);

-- === 3. AUDIT LOG CACHE TABLE ===
CREATE TABLE IF NOT EXISTS ezsign.audit_log_cache (
    id BIGSERIAL PRIMARY KEY,
    user_hash VARCHAR(66) NOT NULL,
    correlation_id VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL, -- 'QUEUED', 'SUBMITTED', 'CONFIRMED', 'FAILED'
    client_type VARCHAR(8) NOT NULL, -- 'web2' or 'web3'
    target_queue VARCHAR(128),
    tx_hash VARCHAR(66),
    block_number BIGINT,
    error_message TEXT,
    queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days'
);

-- === 4. INDEXES ===
CREATE INDEX IF NOT EXISTS idx_ezsign_identity_uuid ON ezsign.identity_mappings (uuid);
CREATE INDEX IF NOT EXISTS idx_ezsign_identity_user_hash ON ezsign.identity_mappings (user_hash);
CREATE INDEX IF NOT EXISTS idx_ezsign_identity_created_at ON ezsign.identity_mappings (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ezsign_cache_user_hash ON ezsign.audit_log_cache (user_hash, queued_at DESC);
CREATE INDEX IF NOT EXISTS idx_ezsign_cache_status ON ezsign.audit_log_cache (status, queued_at DESC);
CREATE INDEX IF NOT EXISTS idx_ezsign_cache_tx_hash ON ezsign.audit_log_cache (tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ezsign_cache_expires_at ON ezsign.audit_log_cache (expires_at);

-- === 5. ROLES AND PERMISSIONS ===
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'ezsign_writer') THEN
        CREATE ROLE ezsign_writer;
    END IF;

    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'ezsign_reader') THEN
        CREATE ROLE ezsign_reader;
    END IF;
END
$$;

-- Grant permissions to ezsign_writer
GRANT USAGE ON SCHEMA ezsign TO ezsign_writer;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA ezsign TO ezsign_writer;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ezsign TO ezsign_writer;
ALTER DEFAULT PRIVILEGES IN SCHEMA ezsign GRANT SELECT, INSERT, UPDATE ON TABLES TO ezsign_writer;
ALTER DEFAULT PRIVILEGES IN SCHEMA ezsign GRANT USAGE, SELECT ON SEQUENCES TO ezsign_writer;

-- Grant permissions to ezsign_reader
GRANT USAGE ON SCHEMA ezsign TO ezsign_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA ezsign TO ezsign_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA ezsign GRANT SELECT ON TABLES TO ezsign_reader;

-- Grant permissions to blockchain_writer (for on-chain confirmation in M3)
GRANT USAGE ON SCHEMA ezsign TO blockchain_writer;
GRANT SELECT, UPDATE ON ezsign.audit_log_cache TO blockchain_writer;

-- Grant permissions to blockchain_reader (for GraphQL API in M3.4)
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'blockchain_reader') THEN
        GRANT USAGE ON SCHEMA ezsign TO blockchain_reader;
        GRANT SELECT ON ezsign.audit_log_cache TO blockchain_reader;
        GRANT SELECT ON ezsign.identity_mappings TO blockchain_reader;
    END IF;
END
$$;

-- === 6. CLEANUP FUNCTION (M3.3) ===
CREATE OR REPLACE FUNCTION ezsign.purge_expired_audit_log_cache()
RETURNS integer AS $$
DECLARE
    deleted_count integer;
BEGIN
    DELETE FROM ezsign.audit_log_cache
    WHERE expires_at < NOW()
      AND status IN ('CONFIRMED', 'FAILED');
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION ezsign.purge_expired_audit_log_cache() TO ezsign_writer, blockchain_writer;

\echo '🔐 ezsign schema and tables configured successfully.'
