-- File: indexer/src/db/schemas/08_ezsign_audit_events.sql
-- Description: Sets up public.ezsign_audit_events hypertable, indexes, compression, and permissions.

-- === 1. TABLE DEFINITION ===
CREATE TABLE IF NOT EXISTS public.ezsign_audit_events (
    tx_hash TEXT NOT NULL,
    block_number BIGINT NOT NULL,
    block_timestamp TIMESTAMPTZ NOT NULL,
    log_index INT NOT NULL,
    event_name TEXT NOT NULL, -- 'LogSaved', 'AuditRecordCreated', 'AuditRecordRevoked', 'BatchLogSaved'
    audit_id TEXT,
    user_hash TEXT,
    data_hash TEXT,
    recorded_by TEXT,
    guarantor_address TEXT,
    nonce NUMERIC(78,0),
    contract_version TEXT,
    batch_count INT,
    revocation_reason TEXT,
    raw_topics TEXT[] NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (tx_hash, log_index, block_timestamp)
);

-- === 2. HYPERTABLE SETUP ===
SELECT create_hypertable('public.ezsign_audit_events', 'block_timestamp', chunk_time_interval => INTERVAL '1 day', if_not_exists => TRUE);

-- === 3. COMPRESSION CONFIGURATION ===
ALTER TABLE public.ezsign_audit_events SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'event_name',
    timescaledb.compress_orderby = 'block_timestamp DESC, log_index ASC'
);

SELECT add_compression_policy('public.ezsign_audit_events', INTERVAL '7 days', if_not_exists => TRUE);

-- === 4. PERFORMANCE INDEXES ===
CREATE INDEX IF NOT EXISTS idx_ezsign_audit_user_hash ON public.ezsign_audit_events (user_hash, block_timestamp DESC) WHERE user_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ezsign_audit_audit_id ON public.ezsign_audit_events (audit_id, block_timestamp DESC) WHERE audit_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ezsign_audit_recorded_by ON public.ezsign_audit_events (recorded_by, block_timestamp DESC) WHERE recorded_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ezsign_audit_event_name ON public.ezsign_audit_events (event_name, block_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ezsign_audit_block_number ON public.ezsign_audit_events (block_number, block_timestamp DESC);

-- === 5. ROLES & GRANTS ===
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ezsign_audit_events TO blockchain_writer;
GRANT SELECT ON public.ezsign_audit_events TO blockchain_reader;
GRANT SELECT ON public.ezsign_audit_events TO ezsign_reader;
GRANT SELECT, INSERT, UPDATE ON public.ezsign_audit_events TO ezsign_writer;

\echo '📜 public.ezsign_audit_events hypertable configured successfully.'
