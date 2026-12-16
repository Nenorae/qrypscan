# Dokumentasi Teknis Sistem: QrypScan (Pasca-Integrasi EzSign, Monitoring Terpadu, & Verifikasi Kontrak 2026)

**Versi Pembaruan:** 16 Desember 2026 *(Pemutakhiran konsolidasi pasca komit `8ea06af` hingga `9fa7ad3` & pembaruan Desember 2026)*  
**Cakupan:** Backend API (`api/`), Frontend Explorer (`frontend/`), Real-time Indexer (`indexer/`), dan Skema TimescaleDB (`public.*` + `ezsign.*`).

Dokumen ini merupakan konsolidasi dari seluruh dokumentasi teknis modular di ekosistem **QrypScan**, dirancang sebagai referensi arsitektur sistem secara menyeluruh serta pemetaan modul aktual (*Zero Fake-Pass*).

---

## 1. Backend API (`/api/src/`)

### 1.1 Infrastruktur Inti (`core/` & `config/`)

#### A. Manajemen Konfigurasi (`api/src/config/index.js`)
- **Environment Variables:** Memuat `.env` dari root proyek menggunakan `dotenv`.
- **Database Connection:** Membangun string koneksi PostgreSQL dari `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, dan `DB_DATABASE`.
- **Blockchain RPC:** Menentukan URL RPC node Hyperledger Besu melalui prioritas fallback `BESU_HTTP_URL` → `RPC_URL` → default lokal.
- **Export:** Mengekspor objek `config` (`port`, `db.connectionString`, `node.rpcUrl`).

#### B. Layer Database (`api/src/core/db.js`)
- **Singleton Pool:** Menggunakan `pg.Pool` tunggal di seluruh proses API.
- **Error Handling:** Listener `error` pada pool untuk mencegah crash tak terduga saat koneksi idle terputus.

#### C. Sistem Logging (`api/src/core/logger.js` & `api/src/core/serverLogger.js`)
- Menggunakan `winston` dengan dual transport (`Console` berwarna + `verification_log.txt`) dan custom formatter untuk JSON (`util.inspect`) serta stack trace.

#### D. Arsitektur Server & Routing (`api/src/core/server.js`, `apollo.js`, `routes.js`, `middlewares.js`)
- **Express + Apollo Server v4:**
  - `trust proxy` diaktifkan (`app.set("trust proxy", true)`) agar IP klien asli dari `cloudflared` terbaca akurat.
  - Memuat seluruh `*.schema.js` dan `*.resolver.js` secara otomatis dari `api/src/features/` melalui `loadFilesSync`, serta mendaftarkan skalar kustom `JSON` (`graphql-type-json`).
- **Middleware Kustom:** `requestLogger`, `bodyParserWithLogging`, dan `multerLogger` (untuk multi-part verification upload).
- **Routing (`routes.js`):**
  - `POST /graphql` (limit `50mb`): Endpoint GraphQL utama.
  - `/api`, `/verify`, `/contract/verify`: Endpoint REST kompatibel Etherscan untuk verifikasi Hardhat (`GET|POST|PUT`).
  - `/images`: Menyajikan aset PNG statis dari `api/src/tokenAsset/image/`.
  - `GET /health`: Mengembalikan `{ status: "OK", timestamp, uptime, memory, version }` untuk monitoring eksternal & `ezsign-ctl.sh`.

---

### 1.2 Modul Fitur (`api/src/features/`)

#### A. Addresses (`features/addresses/`)
- Mengelola data alamat Ethereum (EOA/Kontrak), saldo real-time via RPC, dan riwayat transaksi (`address.schema.js`, `address.resolver.js`, `address.service.js`, `address.model.js`), lengkap dengan *log suppression* saat node Besu offline.

#### B. Blocks (`features/blocks/`)
- Menyediakan kueri blok (`blocksPaginated`, `blockByNumber`, dll.) beserta *nested resolver* `transactions` yang mendelegasikan pemanggilan ke modul `transactions`.

#### C. Contracts (`features/contracts/` — Pembaruan Desember 2026)
- **Pipeline Verifikasi Linear (`verification.service.js`):**
  `Validate (verification.validator.js)` → `Get Bytecode (verification.bytecode.js)` → `Prepare Solc Input & Compile (verification.compiler.js)` → `Extract Artifact` → `Compare Bytecode (bytecode.utils.js)` → `Save (verification.db.js)`.
- **Pembaruan 4 Desember 2026:**
  1. **`maskImmutableReferences` (`bytecode.utils.js` & `verification.bytecode.js`):** Selain membersihkan metadata Swarm/IPFS (`stripMetadata`), kini menormalkan offset byte `evm.deployedBytecode.immutableReferences` menjadi `"00"` pada bytecode deployed maupun compiled sebelum perbandingan, sehingga kontrak bermodul `immutable` (seperti `EzSignLoggingLogicV1` yang menyimpan alamat modul) tetap terverifikasi `isIdentical: true`.
  2. **Multi-Version Compiler (`verification.compiler.js`):** `findCachedSolcBinary(compilerVersion)` mengecek kecocokan versi `solc` terpasang (`solc.version()`); bila berbeda, mencari binary `solc-linux-amd64-v<semver>` di `$SOLC_CACHE_DIR` atau `~/.cache/hardhat-nodejs/compilers-v2/linux-amd64` dan mengeksekusinya via `execFileSync(..., ["--standard-json"], { maxBuffer: 50 * 1024 * 1024 })`. Pada `prepareSolcInput`, Standard JSON otomatis dilengkapi `outputSelection` (`abi`, `evm.bytecode`, `evm.deployedBytecode`, `metadata`) dan `evmVersion` bila belum terisi.
  3. **Model Query & Proxy Join (`contract.model.js`):** Perbaikan SQL `getContracts()` dengan `LOWER(...)` join serta syarat `c.is_proxy AND c.implementation_address IS NOT NULL` agar proxy tanpa alamat implementasi tidak kehilangan status verifikasi diri sendiri; `saveVerifiedContract` juga menormalkan boolean `optimizationUsed` (`true | '1' | 'true'`) dan `Number.isFinite(parseInt(runs))`.

#### D. EzSign Audit & Cache (`features/ezsign/`)
Menyediakan akses baca GraphQL terhadap data audit on-chain (`public.ezsign_audit_events`) dan siklus status antrean off-chain (`ezsign.audit_log_cache`):
- **Skema & Tipe (`ezsign.schema.js`):** `EzSignAuditEvent`, `EzSignAuditCache`, dan `EzSignAuditStats` (`totalAudits`, `confirmedAudits`, `queuedAudits`, `totalUniqueUsers`, `verifications24h`).
- **9 Kueri Terdaftar (`ezsign.resolver.js` & `ezsign.service.js`):**
  - On-chain events: `auditEvent(auditId)`, `auditEventsByUser(userHash, limit, offset)`, `auditEventsByBlock(blockNumber)`, `latestAuditEvents(limit, offset)`, `auditEventsByTx(txHash)`.
  - Off-chain queue cache: `auditCacheByCorrelationId(correlationId)`, `auditCacheByTxHash(txHash)`, `auditCacheByUser(userHash, limit, offset)`.
  - Statistik agregat: `auditStats` (4 kueri paralel via `Promise.all`).

#### E. Monitoring Terpadu (`features/monitor/`)
Menyediakan telemetri agregasi *Single-Pane-of-Glass* untuk 6 subsistem ekosistem:
- **Skema (`monitor.schema.js`):** `ServiceHealth`, `WalletNonce`, `SystemHealth`, `PipelineEntry`, `PipelineSummary`, dan 3 kueri: `systemHealth`, `pipelineMonitor(limit, offset, status, search)`, `pipelineSummary`.
- **Probing Paralel & Resiliensi (`monitor.service.js`):**
  - `getSystemHealth()` mengeksekusi 6 probe paralel melalui **`Promise.allSettled`**:
    1. `probeBesu()`: JSON-RPC batch (`eth_blockNumber` + `net_peerCount`) ke `BESU_HTTP_URL` / `config.node.rpcUrl`.
    2. `probeVault()`: `GET ${VAULT_ADDR}/v1/sys/health` (mendeteksi status `UP`, `DEGRADED` untuk HTTP `429/472/473/501/503` sealed/standby/uninitialized, atau `DOWN`).
    3. `probeRabbitMQ()`: `GET ${RABBITMQ_MGMT_URL}` (`127.0.0.1:15672/api/queues`) — menghitung `queueReady`, `queueUnacked` (antrean `web2`/`web3`/`tx_log`), dan `dlqCount` (`dlx`/`dead`/`dlq`). Berstatus **`DEGRADED`** bila `dlqCount > 0 || queueReady > 20`.
    4. `probeRedisAndWorker()`: `PING`, membaca kunci heartbeat `ezsign:worker:heartbeat` (`UP` jika umur `< 20.000 ms`, `STALE` jika kedaluwarsa, `DOWN` jika kunci absen), dan `HGETALL ezsign:wallet_nonces`, lalu menutup koneksi ephemeral (`client.disconnect()`).
    5. `probeMiddleware()`: `GET ${MIDDLEWARE_URL}` (`http://127.0.0.1:3000/health`).
    6. `probeDbMaxBlock()`: `SELECT MAX(block_number) FROM public.blocks` via pool DB eksisting (zero leak), menghitung `syncLag` dan `syncStatus` (`SYNCED` `<= 2`, `LAGGING` `<= 10`, `STALE` `> 10`, `UNKNOWN` bila Besu `DOWN`).
  - **Proteksi Latency & Beban:** Setiap probe HTTP memakai `AbortController` timeout **`2.000 ms`** (`fetchWithTimeout`), ditambah **in-memory cache `CACHE_TTL_MS = 4000`** (`4 detik`, ditandai `cached: true`).
  - **Pelacakan Pipeline (`getPipelineEntries` & `getPipelineSummary`):** Mengambil 50 entri terbaru (maks limit 100) dari `ezsign.audit_log_cache`, mendukung filter `status` (`ALL`, `QUEUED`, `SUBMITTED`, `CONFIRMED`, `FAILED`, `STUCK`) dan pencarian `correlation_id`/`tx_hash` (`ILIKE`), serta menandai `isStuck = true` jika `QUEUED > 30s` atau `SUBMITTED > 60s`.

#### F. Token (`features/token/`) & Status `TOKEN_SERVICES_PLAN.md`
- **Yang Sudah Diimplementasikan:** `tokenAsset(address: String!): TokenAsset` (`token.schema.js`, `token.resolver.js`, `token.service.js`, `token.model.js`) membaca tabel `tokens` dan mengecek aset fisik `api/src/tokenAsset/image/<address>.png` (terpasang: `rupiah-digital.png`).
- **Yang Belum Diimplementasikan:** Rencana lanjutan di `TOKEN_SERVICES_PLAN.md` (`discoverTokens`, `getAddressTokenBalances`, `api/src/core/blockchain.js`) belum diterapkan di backend API (`api/package.json` juga belum menyertakan `ethers`); pembacaan saldo IDRT real-time dilakukan langsung dari aplikasi `qrypta` ke Besu RPC.

#### G. Transactions (`features/transactions/`) & Logs (`features/logs/`)
- `transactions/`: Menyediakan query riwayat transaksi umum, paginasi (`transactionsPaginated`), dan transfer token per kontrak (`transactionsByContractAddress`).
- `logs/`: `log.service.js` menyediakan `getLogs` pada tabel `event_logs` untuk kompatibilitas API log; `log.schema.js` mendefinisikan tipe `Log`.

---

## 2. Frontend Explorer (`frontend/`)

### 2.1 Infrastruktur Inti & Pemisahan URL SSR vs Publik

#### A. Global Theme (`frontend/context/ThemeContext.js`)
- Sistem Dark/Light Mode berbasis `localStorage` dan `prefers-color-scheme: dark` dengan state `mounted` guna mencegah *hydration mismatch*.

#### B. Konfigurasi Klien Apollo (`frontend/lib/api.js`)
Menyelesaikan kebuntuan loopback SSR vs domain publik HTTPS dengan resolusi berurutan pada `getApiUrl()`:
1. **SSR Server-Side (`typeof window === "undefined"`):** Memprioritaskan `process.env.GRAPHQL_INTERNAL_URL` → `NEXT_PUBLIC_GRAPHQL_API_URL` → fallback `"http://127.0.0.1:4000/graphql"` (menghindari mismatch IPv6 `::1` terhadap bind `HOST=127.0.0.1`; cabang ini otomatis tereliminasi dari bundle klien saat Next build).
2. **Client-Side Build (`NEXT_PUBLIC_GRAPHQL_API_URL`):** Disuntikkan saat `npx dotenv -e ../.env -- npm run build` ke bundle JS (`https://indexer.nenorae.my.id/graphql`).
3. **Browser Protocol-Safe Fallback:** Bila env build belum disetel pada runtime browser HTTPS, memakai `https://indexer.nenorae.my.id/graphql` (domain `.nenorae.my.id`) atau `${window.location.origin}/graphql`; untuk HTTP dev lokal memakai `http://${window.location.hostname}:4000/graphql`.
4. **Cloudflare Origin Default:** `"https://indexer.nenorae.my.id/graphql"`.
*(Catatan: Seluruh modul `frontend/` kini bersih 100% dari hardcode IP lama `100.92.191.4`, `100.73.28.17`, fallback dev address palsu, maupun `console.log` SSR.)*

### 2.2 Peta Halaman (`frontend/pages/`)

| Rute / Berkas | Mode Render | Deskripsi Fungsional |
| :--- | :---: | :--- |
| `/` (`index.js`) | CSR + Polling | Hero Search, 4 kartu KPI (`Total Blok Mined`, `Total Transaksi`, `Audit On-Chain`, `Pseudonim Aktif` — `pollInterval: 8000`), dan grid 3 kolom (`LatestBlocks`, `LatestTransactions`, `LatestAuditEvents`). |
| `/blocks`, `/block/[blockNumber]` | SSR + CSR | Daftar blok terpaginasi dan detail blok beserta `TimestampCell` anti-hydration error. |
| `/transactions`, `/tx/[txHash]` | SSR + CSR | Daftar transaksi dan detail transaksi (`DecodedInputData` via `ethers.Interface`). Jika transaksi melibatkan `EZSIGN_PROXY`, `AUDIT_LEDGER`, atau `auditEventsByTx`, menampilkan banner **"EzSign Audit Action Detected"** dengan tautan ke sertifikat `/audit/[id]`. |
| `/contracts`, `/contract/[address]` | SSR | Daftar kontrak terindeks & proxy badge, detail ABI/source code (`VerifiedInfo`), atau form verifikasi proxy (`UnverifiedInfo`). |
| `/address/[address]` | SSR | Saldo EOA & daftar transaksi, atau *intelligent redirect* ke `/contract/[address]` jika terdeteksi sebagai kontrak. |
| **`/audits`** (`audits.js`) | CSR (`pollInterval: 5000`) | **Portal Utama Audit EzSign:** Search kategori `audit`, 4 KPI cards (`Total Audits Recorded`, `24h Verifications`, `Confirmation Rate`, `Active Smart Contracts`), dan tabel `Recent Audit Events` dengan paginasi 15 baris. |
| **`/audit/[id]`** (`audit/[id].js`) | SSR | **Sertifikat Bukti Digital (`EzSign Proof of Authenticity`):** Multi-lookup `auditId` (66-hex) → fallback `txHash` → `correlationId` (UUID), banner validitas (`VERIFIED ON-CHAIN` / `REVOKED` / `SUBMITTED`), 3-step *Lifecycle Timeline*, kartu *Cryptographic Proof* & *Parties*, *Share URL*, *Download JSON* (`Blob`), dan *Print View* (`window.print()`). |
| **`/audit/user/[userHash]`** (`audit/user/[userHash].js`) | SSR + CSR (`pollInterval: 6000`) | **Jejak Audit Pseudonim:** Menampilkan riwayat lengkap per `userHash` (Zero PII) dalam 2 tab: `On-Chain Audit Events` dan `Status Antrean Off-Chain`, masing-masing dengan paginasi 15 baris. |
| **`/monitor`** (`monitor.js`) | CSR (`pollInterval: 4000`) | **Single-Pane-of-Glass Monitoring:** Header sticky dengan indikator `LIVE (4s)` / `DIJEDA` + kontrol Pause/Resume & Refresh, `SystemHealthBar` (6 service cards + summary ribbon), tabel `Live Pipeline` (filter `ALL/QUEUED/SUBMITTED/CONFIRMED/FAILED/STUCK` + debounced search 300ms + highlight baris update), dan `ErrorInspectorDrawer`. |

### 2.3 Komponen Antarmuka (`frontend/components/`)
- **`layout/Header.js`:** Menambahkan tab `EzSign Audits` (badge `Verified`, aktif pada `/audit*`) dan `⚡ Monitor` (`/monitor`) pada desktop bar & mobile dropdown.
- **`SearchBar.js`:** Dropdown kategori (`all`, `audit`, `user`, `correlation`), deteksi regex UUID & correlation ID (`e2e-`/`load-`/`-`), 42-hex → `/address/`, 66-hex kontekstual (`/audit` jika sedang berada di halaman audit, else `/tx/`), dan desimal → `/block/`.
- **`LatestAuditEvents.js` & `components/ezsign/*`:** Komponen `LatestAuditEvents` (`limit: 6`, `pollInterval: 4000`), `CopyButton.js`, `EventBadge.js`, dan `formatters.js`.
- **`components/monitor/*`:**
  - `SystemHealthBar.js`: 6 kartu status (`Besu RPC`, `Vault KMS`, `RabbitMQ`, `Redis Nonce`, `TX-Worker`, `Middleware`) + ribbon `Sync Lag`, `Pipeline 24h`, `Avg E2E`, dan indikator `⚡ Cache (4s)` vs `🔄 Probe Riil`.
  - `PipelineStepper.js`: Stepper 3 titik (`Antrean`, `Eksekusi`, `On-Chain`) dengan pemetaan warna `errorStage` (`MIDDLEWARE_*`, `WORKER_*`, `INDEXER_*`) dan animasi `STUCK`.
  - `ErrorInspectorDrawer.js`: Panel samping inspeksi error dengan `ERROR_STAGE_HINTS` env-aware (`${VAULT_ADDR:-<VAULT_INTERNAL_URL>}`, `${BESU_RPC_URL:-https://besu.nenorae.my.id}`, `BESU_WS_URL` — bersih dari hardcode `127.0.0.1` pada bundle klien).

- **Perbaikan Kualitas Lintas Modul Frontend (`2026-12-16`):** Snippet Hardhat pada `ContractDetails.js` dan provider read-only pada `ContractInteractor.js` kini menggunakan variabel `NEXT_PUBLIC_BESU_RPC_URL` (`https://besu.nenorae.my.id`), `NEXT_PUBLIC_VERIFY_API_URL` (`https://indexer.nenorae.my.id/api`), dan `NEXT_PUBLIC_EXPLORER_URL` (`https://explorer.nenorae.my.id`) + perbaikan `contract.target` & serialisasi `BigInt` Ethers v6; seluruh `console.log` SSR pada `pages/contract/[address].js` telah dihapus; `confirmationRate` pada `audits.js` dihitung dinamis dari `confirmedAudits`/`queuedAudits`; serta `audit/[id].js` menampilkan `Waktu Konsensus On-Chain` deterministik via `formatIsoUtc` tanpa fallback alamat dev `0xFE3B...`.

---

## 3. Indexer & Skema Database (`indexer/`)

### 3.1 Orkestrasi Utama (`indexer/src/`)
- **`main.js`:** Entry point yang memuat `.env` root dan menjalankan `startListener()`.
- **`indexer.js`:** Historical catch-up indexer mendukung `--from=<block>` / `--to=<block>` serta env `START_BLOCK`/`END_BLOCK`. Setiap blok diproses atomik (`BEGIN` → `processBlock` → loop `prefetchedTransactions` & `receipt.logs` → `saveRawLog`, `processTransactionLog`, `processProxyUpgradeLog`, `processEzSignAuditEventLog`, fallback `processPossibleProxyUpgradeTransaction` → `COMMIT`/`ROLLBACK`).
- **`listener.js`:** Real-time WebSocket listener (`ethers.WebSocketProvider(process.env.BESU_WS_URL)`) yang menjalankan pipeline pemrosesan blok identik secara *event-driven*.

### 3.2 Prosesor Event EzSign (`ezsignProcessor.js` & `processors/ezsignEventProcessor.js`)
- **`ezsignProcessor.js`:** Facade yang mengekspor simbol dari `processors/ezsignEventProcessor.js`.
- **Dekoder & Filter Event (`ezsignEventProcessor.js`):**
  - Mendekode 4 event resmi smart contract `EzSignLogging`:
    1. `LogSaved(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed guarantor, uint256 nonce, uint64 timestamp, string contractVersion)`
    2. `AuditRecordCreated(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed recordedBy, uint64 recordedAt)`
    3. `AuditRecordRevoked(bytes32 indexed auditId, bytes32 indexed userHash, address indexed revokedBy, string reason, uint64 revokedAt)`
    4. `BatchLogSaved(uint256 count, address indexed worker, uint64 timestamp, string contractVersion)`
  - Memfilter alamat kontrak peng-emit (`isEzSignContract`) terhadap `EZSIGN_PROXY_ADDRESS`, `AUDIT_RECORD_LEDGER_ADDRESS`, dan `SMART_CONTRACT_ADDRESS`.
  - Menyimpan event terdekode via `saveEzSignAuditEvent(client, eventPayload)` ke `public.ezsign_audit_events` (`ON CONFLICT DO NOTHING`) dan langsung menutup loop status cache off-chain dengan memperbarui `ezsign.audit_log_cache` menjadi `status = 'CONFIRMED'`, `block_number`, `confirmed_at = NOW()`, `updated_at = NOW()` berdasarkan kecocokan `LOWER(tx_hash)`.

### 3.3 Skema & Query Database (`indexer/src/db/`)
`run_schemas.sh` mengeksekusi berurutan `00_cleanup.sql` hingga `08_ezsign_audit_events.sql`:
- **Skema Inti (`01`–`06`):** Hypertable TimescaleDB `blocks`, `transactions`, `token_transfers`, `event_logs` (partisi 1 hari, kompresi 7 hari, retensi 1 tahun), tabel `contracts` & `tokens`, trigger validasi, continuous aggregates, serta peran `blockchain_writer` & `blockchain_reader`.
- **Skema `ezsign` (`07_ezsign_schema.sql`):**
  - `ezsign.identity_mappings` & `ezsign.audit_log_cache` (ekspansi `error_stage` dan `updated_at` untuk monitoring dikelola di migrasi/ensureSchema).
  - Role `ezsign_writer`, `ezsign_reader`, serta grant lintas schema untuk `blockchain_writer` & `blockchain_reader`.
  - Stored function `ezsign.purge_expired_audit_log_cache()` untuk membersihkan baris kedaluwarsa (`CONFIRMED`/`FAILED`).
  *(Catatan: 5 tabel domain Qrypta — `btid_credentials`, `konsorsium_merchants`, `verification_requests`, `device_push_tokens`, `idempotency_keys` — ditambahkan via migrasi `002_qrypta_backend_tables.sql` dan `DatabaseRepository.ensureSchema()` di `ezsign-core`.)*
- **Hypertable Audit EzSign (`08_ezsign_audit_events.sql`):**
  - Tabel `public.ezsign_audit_events` (`PRIMARY KEY (tx_hash, log_index, block_timestamp)`), hypertable TimescaleDB 1 hari berbasis `block_timestamp`, kompresi otomatis 7 hari (`segmentby = 'event_name'`), serta 5 indeks (`user_hash`, `audit_id`, `recorded_by`, `event_name`, `block_number`).
- **Query Module (`db/queries/ezsign.js` & `transaction.js`):**
  - `ezsign.js`: `saveEzSignAuditEvent`, `getAuditEventsByUserHash`, `getAuditEventByAuditId`, `getAuditEventsByBlock`.
  - `transaction.js`: Pembaruan `saveTransaction` untuk kompatibilitas `tx.index` (ethers v6) vs `tx.transactionIndex` serta `safeGasValue`.

### 3.4 Background Jobs (`indexer/src/jobs/`)
- **`proxyRecheckerJob.js`:** Audit berkala kontrak `is_proxy = TRUE` setiap 10 menit (`PROXY_RECHECK_INTERVAL_MS`).
- **`auditLogCleanupJob.js`:** Memanggil `ezsign.purge_expired_audit_log_cache()` (atau fallback query `DELETE` langsung) untuk menghapus rekaman `CONFIRMED`/`FAILED` yang melewati `expires_at`. Mendukung mode `--once` (sekali jalan lalu exit) maupun scheduler interval 24 jam (`AUDIT_LOG_CLEANUP_INTERVAL_MS`).

---

## 4. Standar & Konvensi Lintas Modul
1. **Pola Arsitektur:** API mengikuti alur `Schema → Resolver → Service → Model`; Indexer mengikuti `Orchestrator (indexer/listener) → Processor → Query`.
2. **Keamanan & Zero-Exposure Origin:** Seluruh layanan API (`:4000`), Frontend (`:3001`), dan PostgreSQL (`:5432`) terikat ke `127.0.0.1` dan diekspos keluar hanya melalui Cloudflare Tunnel (`https://explorer.nenorae.my.id`, `https://indexer.nenorae.my.id`).
3. **Zero PII & Data Integrity:** `public.ezsign_audit_events` dan portal `/audits` hanya menyimpan serta menampilkan `userHash` (HMAC-SHA256) dan `dataHash` tanpa data identitas mentah.
