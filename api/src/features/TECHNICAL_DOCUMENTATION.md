# Dokumentasi Teknis: API Module (Core & Features)

Dokumen ini merinci arsitektur, konfigurasi, dan implementasi teknis dari backend `qrypscan/api`. Sistem ini dibangun menggunakan Node.js, Express, dan Apollo Server v4 dengan pola **Schema → Resolver → Service → Model**, didukung oleh infrastruktur inti di folder `core/` dan `config/`.

---

## 1. Infrastruktur Inti (`core/` & `config/`)

### A. Manajemen Konfigurasi (`config/index.js`)
- **Environment Variables:** Memuat `.env` dari root direktori `qrypscan` menggunakan `dotenv`.
- **Database Connection:** Membangun string koneksi PostgreSQL dari `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, dan `DB_DATABASE`.
- **Blockchain RPC:** Menentukan URL RPC node (Besu) dengan prioritas fallback `BESU_HTTP_URL` → `RPC_URL` → default.
- **Export:** Mengekspor objek `config` (`port`, `db.connectionString`, `node.rpcUrl`).

### B. Layer Database (`core/db.js`)
- **Singleton Pool:** Menggunakan `pg.Pool` tunggal di seluruh aplikasi serta listener `error` untuk mencegah crash akibat koneksi database idle terputus.

### C. Sistem Logging (`core/logger.js` & `core/serverLogger.js`)
- `winston` dengan dual transport (`Console` + `verification_log.txt`), custom formatter (`util.inspect` + stack trace), serta kontrol `LOG_LEVEL`.

### D. Arsitektur Server & Routing (`core/server.js`, `core/apollo.js`, `core/routes.js`, `core/middlewares.js`)
- **Express + Apollo Server:**
  - Mengaktifkan `app.set("trust proxy", true)` untuk pembacaan IP klien dari proxy (`cloudflared`).
  - `createApolloServer()` memuat seluruh `*.schema.js` dan `*.resolver.js` dari `features/` via `loadFilesSync`, serta mengaktifkan skalar `JSON` (`graphql-type-json`).
- **Middleware Kustom:** `requestLogger`, `bodyParserWithLogging`, dan `multerLogger`.
- **Routing (`routes.js`):**
  - `POST /graphql` (`express.json({ limit: "50mb" })`): Endpoint GraphQL utama.
  - `/api`, `/verify`, `/contract/verify`: Endpoint REST kompatibel Etherscan untuk verifikasi kontrak Hardhat (`GET|POST|PUT`).
  - `/images`: Static file server untuk logo token di `api/src/tokenAsset/image/`.
  - `GET /health`: Health probe JSON (`status: "OK"`, `timestamp`, `uptime`, `memory`, `version`).

---

## 2. Modul Fitur (`api/src/features/`)

### A. Addresses (`addresses/`)
Mengelola data alamat Ethereum (EOA/Kontrak), saldo real-time, dan riwayat transaksi dengan agregasi DB + RPC paralel dan *log suppression* saat node offline.

### B. Blocks (`blocks/`)
Menyediakan query blok (`blocksPaginated`, dll.) dan *nested resolver* `transactions` pada `block.resolver.js`.

### C. Contracts (`contracts/` — Termasuk Pembaruan Verifikasi 4 Des 2026)
Modul metadata kontrak, proxy tracking, dan kompilasi verifikasi source code (`contract.schema.js`, `contract.resolver.js`, `contract.service.js`, `contract.model.js`, `hardhat.handler.js`, `verification.*.js`, `bytecode.utils.js`):
- **Pipeline Verifikasi (`verification.service.js`):** `validateAndDefault` → `getDeployedBytecode` → `prepareSolcInput` → `compile` → `extractContractArtifact` → `compareBytecodes` → `saveVerificationResult`.
- **Normalisasi `immutableReferences` (`bytecode.utils.js` & `verification.bytecode.js`):** Fungsi `maskImmutableReferences(hex, immutableReferences)` menormalkan offset byte variabel `immutable` menjadi `"00"` pada bytecode deployed dan compiled setelah `stripMetadata()`, memungkinkan verifikasi kontrak modular seperti `EzSignLoggingLogicV1`.
- **Multi-Version Solc Compiler (`verification.compiler.js`):** `findCachedSolcBinary(requestedVersion)` memanfaatkan binary `solc-linux-amd64-v<semver>` dari `$SOLC_CACHE_DIR` atau `~/.cache/hardhat-nodejs/compilers-v2/linux-amd64` melalui `execFileSync(..., ["--standard-json"])` bila versi compiler yang diminta berbeda dari `solc` terpaket; `prepareSolcInput` juga melengkapi `outputSelection` & `evmVersion` pada Standard JSON input.
- **Perbaikan Query & Penyimpanan (`contract.model.js`):** `getContracts()` memakai join `LOWER(...)` dan kondisi `c.is_proxy AND c.implementation_address IS NOT NULL`; `saveVerifiedContract()` memparsing `optimizationUsed` secara fleksibel (`true | '1' | 'true'`) dan `Number.isFinite(parseInt(runs))`.

### D. EzSign Audit & Cache (`ezsign/`)
Modul kueri GraphQL untuk Portal Audit EzSign (`ezsign.schema.js`, `ezsign.resolver.js`, `ezsign.service.js`):
- **Tipe Data:** `EzSignAuditEvent`, `EzSignAuditCache`, dan `EzSignAuditStats` (`totalAudits`, `confirmedAudits`, `queuedAudits`, `totalUniqueUsers`, `verifications24h`).
- **9 Kueri GraphQL:**
  - `auditEvent(auditId)` — detail event on-chain dari `public.ezsign_audit_events`.
  - `auditEventsByUser(userHash, limit, offset)` — riwayat audit pseudonim.
  - `auditEventsByBlock(blockNumber)` — daftar audit per blok.
  - `latestAuditEvents(limit, offset)` — paginasi event terbaru (`ORDER BY block_timestamp DESC, log_index DESC`).
  - `auditEventsByTx(txHash)` — daftar event audit dalam suatu transaksi.
  - `auditCacheByCorrelationId(correlationId)`, `auditCacheByTxHash(txHash)`, `auditCacheByUser(userHash, limit, offset)` — status antrean asinkron dari `ezsign.audit_log_cache`.
  - `auditStats` — agregasi total audit, unique `user_hash`, status `CONFIRMED`/`QUEUED` cache, dan jumlah 24 jam terakhir.

### E. Monitor (`monitor/`)
Modul telemetri *Single-Pane-of-Glass* (`monitor.schema.js`, `monitor.resolver.js`, `monitor.service.js`):
- **3 Kueri GraphQL:** `systemHealth`, `pipelineMonitor(limit, offset, status, search)`, dan `pipelineSummary`.
- **Resiliensi & Timeout:**
  - Menggunakan `fetchWithTimeout(..., 2000)` (`AbortController` `2.000 ms`) dan `Promise.allSettled` untuk probe paralel terhadap Besu RPC (`eth_blockNumber` + `net_peerCount`), HashiCorp Vault (`/v1/sys/health`), RabbitMQ Management API (`/api/queues`, menandai **`DEGRADED`** jika `dlqCount > 0 || queueReady > 20`), Redis (`PING`, heartbeat key `ezsign:worker:heartbeat` dengan batas `< 20s` vs `STALE`, serta hash `ezsign:wallet_nonces`), Fastify Middleware (`/health`), dan `MAX(block_number)` DB (`syncLag`/`syncStatus`).
  - **In-Memory Cache (`CACHE_TTL_MS = 4000`):** Mencegah bombardir probe saat dashboard `/monitor` melakukan polling setiap 4 detik.
  - **Pipeline STUCK Detection:** Menandai `isStuck: true` jika `QUEUED` `> 30 detik` atau `SUBMITTED` `> 60 detik`.

### F. Token (`token/`)
Menyediakan query `tokenAsset(address: String!): TokenAsset` (`token.schema.js`, `token.resolver.js`, `token.service.js`, `token.model.js`) yang membaca metadata dari tabel `tokens` dan mengecek aset logo `<address>.png` di `api/src/tokenAsset/image/` (`rupiah-digital.png`), dengan dukungan `API_PUBLIC_URL` (contoh `https://indexer.nenorae.my.id`) agar URL gambar valid di balik proxy HTTPS tanpa port `:4000`.
*(Catatan: Fitur `discoverTokens` dan `getAddressTokenBalances` pada `TOKEN_SERVICES_PLAN.md` belum diimplementasikan.)*

### G. Transactions (`transactions/`) & Logs (`logs/`)
- `transactions/`: Kueri transaksi umum, paginasi (`transactionsPaginated`), dan transfer token per kontrak (`transactionsByContractAddress`).
- `logs/`: `log.service.js` mengeksekusi kueri ke tabel `event_logs` dengan filter `address`, `fromBlock`, `toBlock`, dan `topic0`.

---

## 3. Standar Implementasi Global
1. **Separation of Concerns:** `Schema` (GraphQL) → `Resolver` (Mapping & Validasi Argumen) → `Service` (Logika & Agregasi) → `Model` (Parameterized SQL).
2. **Naming Convention:** Database `snake_case`, API/GraphQL `camelCase`.
3. **Security & Pool Safety:** Parameterized queries di semua SQL; probe eksternal memakai koneksi ephemeral (`Redis`) atau pool tunggal (`pg`) tanpa *connection leak*.
4. **Resiliency:** Strict timeout `2.000 ms` pada probe health check dan isolasi kegagalan per subsistem melalui `Promise.allSettled`.
