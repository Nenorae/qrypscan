# Dokumentasi Teknis: Indexer Database Module

Dokumen ini merinci arsitektur koneksi, skema database PostgreSQL + TimescaleDB (skema `public` & `ezsign`), serta lapisan query pada `qrypscan/indexer/src/db/`.

---

## 1. Konektivitas Database (`connect.js`)

Indexer berinteraksi dengan PostgreSQL menggunakan `pg` dengan pola **Lazy Initialization Singleton (`getDbPool()`)**, membaca kredensial `DB_USER`, `DB_HOST`, `DB_DATABASE`, `DB_PASSWORD`, dan `DB_PORT` dari `.env`.

---

## 2. Arsitektur Skema (`schemas/`)

### A. Core Blockchain Tables (`01_tables.sql` – `06_roles_and_permissions.sql`)
- **Tabel Inti (`01_tables.sql`):** `blocks`, `transactions`, `event_logs`, `contracts`, `tokens`, `token_transfers`, serta pelacakan proxy (`proxy_upgrades`, dll.).
- **TimescaleDB Setup (`02_timescaledb_setup.sql`):** Mengubah `blocks`, `transactions`, `token_transfers`, dan `event_logs` menjadi *hypertables* (partisi 1 hari berbasis `block_timestamp`), kebijakan kompresi 7 hari, dan kebijakan retensi 1 tahun.
- **Integritas & Agregasi (`03`–`06`):** Indeks performa, fungsi validasi (`validate_ethereum_address`, `validate_transaction_integrity`), *continuous aggregates* (`daily_blockchain_stats`, `hourly_transaction_stats`), serta peran `blockchain_writer` dan `blockchain_reader`.

### B. Skema Domain EzSign (`07_ezsign_schema.sql`)
Menyiapkan skema terpisah `ezsign` beserta tabel, peran, dan fungsi pemeliharaan:
- **`ezsign.identity_mappings`:** Memetakan `uuid` asli ke pseudonim `user_hash` (HMAC-SHA256), `doc_type`, `client_type`, `verification_count`, dan constraint unik `uq_ezsign_identity_uuid`.
- **`ezsign.audit_log_cache`:** Melacak siklus hidup asinkron setiap permintaan (`correlation_id`, `user_hash`, `status`, `client_type`, `target_queue`, `tx_hash`, `block_number`, `error_message`, `queued_at`, `submitted_at`, `confirmed_at`, `expires_at` 30 hari). *(Catatan: kolom `error_stage` & `updated_at` untuk dashboard `/monitor` ditambahkan via migrasi M1 serta `DatabaseRepository.ensureSchema()` di `ezsign-core`.)*
- **Peran & Hak Akses:** Menetapkan `ezsign_writer`, `ezsign_reader`, hak `SELECT, UPDATE` pada `audit_log_cache` untuk `blockchain_writer`, serta `SELECT` untuk `blockchain_reader`.
- **Stored Function Cleanup:** `ezsign.purge_expired_audit_log_cache()` untuk membersihkan baris kedaluwarsa (`CONFIRMED`/`FAILED`).

### C. Hypertable Event Audit On-Chain (`08_ezsign_audit_events.sql`)
- **`public.ezsign_audit_events`:** Menyimpan event terdekode (`LogSaved`, `AuditRecordCreated`, `AuditRecordRevoked`, `BatchLogSaved`) dengan primary key `(tx_hash, log_index, block_timestamp)`.
- Dikonversi menjadi **hypertable TimescaleDB** interval **1 hari** berbasis `block_timestamp` dengan kebijakan kompresi **7 hari** (`compress_segmentby = 'event_name'`, `compress_orderby = 'block_timestamp DESC, log_index ASC'`) dan 5 indeks (`user_hash`, `audit_id`, `recorded_by`, `event_name`, `block_number`).

---

## 3. Lapisan Query (`queries/`)

- **`block.js`:** `saveBlock`, `processBlock`, `getLatestBlockNumber`.
- **`transaction.js`:** `saveTransaction` (kompatibel `tx.index` ethers v6 & `safeGasValue`), `updateTransactionReceipt`, `batchProcessTransactions`.
- **`contract.js`:** Penyimpanan kontrak baru & deteksi proxy otomatis.
- **`token.js`:** Metadata token dan `batchProcessTokenTransfers`.
- **`proxy.js`:** Pembaruan implementasi proxy, riwayat upgrade, Diamond facets, dan Beacon info.
- **`log.js`:** Penyimpanan raw log ke `event_logs`.
- **`ezsign.js`:**
  - `saveEzSignAuditEvent(client, eventData)` (`ON CONFLICT (tx_hash, log_index, block_timestamp) DO NOTHING`, normalisasi timestamp epoch detik).
  - `getAuditEventsByUserHash(userHash, limit, offset)`, `getAuditEventByAuditId(auditId)`, `getAuditEventsByBlock(blockNumber)`.

---

## 4. Manajemen & Inisialisasi Skema (`run_schemas.sh`)

Skrip `indexer/src/db/run_schemas.sh` memuat kredensial PostgreSQL dari root `.env` (tanpa nilai hardcode) dan mengeksekusi berurutan:
1. `schemas/00_cleanup.sql`
2. `schemas/01_tables.sql`
3. `schemas/02_timescaledb_setup.sql`
4. `schemas/03_indexes.sql`
5. `schemas/04_functions_and_triggers.sql`
6. `schemas/05_views.sql`
7. `schemas/06_roles_and_permissions.sql`
8. `schemas/07_ezsign_schema.sql`
9. `schemas/08_ezsign_audit_events.sql`
