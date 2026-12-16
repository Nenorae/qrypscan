# Dokumentasi Teknis: Frontend Components Module

Dokumen ini merinci arsitektur dan implementasi komponen antarmuka pengguna pada `qrypscan/frontend/components/`.

---

## 1. Navigasi & Pencarian (`layout/Header.js`, `layout/Footer.js`, `SearchBar.js`)

### A. `layout/Header.js`
- Menampilkan menu navigasi utama: `Home` (`/`), `Blocks` (`/blocks`), `Transactions` (`/transactions`), `Contracts` (`/contracts`), **`EzSign Audits`** (`/audits`, lengkap dengan badge `Verified` dan highlight aktif pada seluruh rute `/audit*`), serta **`⚡ Monitor`** (`/monitor`).
- Menyediakan menu dropdown responsif untuk perangkat mobile serta sakelar tema Dark/Light yang terhubung ke `ThemeContext`.

### B. `SearchBar.js`
Mendukung pencarian cerdas multi-entitas dengan dropdown kategori (`all`, `audit`, `user`, `correlation`):
1. **Kategori Eksplisit:** `audit` → `/audit/[query]`; `user` → `/audit/user/[query]`.
2. **Deteksi UUID / Correlation ID:** Regex UUID v1–v5, prefiks `e2e-`/`load-`, atau string bertanda `-` non-`0x` → `/audit/[query]`.
3. **Alamat EVM (42 karakter `0x...`):** → `/address/[address]`.
4. **Hash 66 karakter (`0x...`):** Kontekstual — mengarah ke `/audit/[hash]` apabila pengguna berada di rute `/audit*`, atau `/tx/[hash]` pada rute lainnya.
5. **Nomor Blok (`/^\d+$/`):** → `/block/[number]`.

---

## 2. Komponen Portal Audit EzSign (`LatestAuditEvents.js` & `ezsign/`)

### A. `LatestAuditEvents.js`
- Ditampilkan di kolom ke-3 beranda (`pages/index.js`).
- Menggunakan `useQuery(GET_LATEST_AUDIT_EVENTS, { pollInterval: 4000 })` untuk menampilkan 6 peristiwa audit terbaru (`AuditRecordCreated`, `LogSaved`, `AuditRecordRevoked`) dengan tautan menuju `/audit/[id]`, `/audit/user/[userHash]`, `/block/[blockNumber]`, serta `/audits`.

### B. Utilitas Bersama (`components/ezsign/`)
- **`CopyButton.js`:** Tombol salin clipboard (`navigator.clipboard.writeText`) dengan `e.stopPropagation()` dan indikator `"Tersalin!"` selama 2 detik.
- **`EventBadge.js`:** Badge status berwarna deterministik untuk `AuditRecordCreated` (Emerald), `LogSaved` (Indigo), dan `AuditRecordRevoked` (Rose).
- **`formatters.js`:** Menyediakan `parseTimestamp`, `formatTimeAgo` (dukungan epoch detik/ms maupun ISO-8601), `formatDateFull` (format lokal `id-ID`), `formatIsoUtc` (cap waktu UTC ISO-8601 deterministik untuk mencegah SSR *hydration mismatch*), dan `truncateHash`.

---

## 3. Komponen Monitoring Terpadu (`components/monitor/`)

### A. `SystemHealthBar.js`
- Merender 6 kartu status subsistem: `⛓️ Besu RPC` (block height, peers, latensi), `🔐 Vault KMS` (`UNSEALED`/status), `📨 RabbitMQ` (`queueReady`, `queueUnacked`, `dlqCount`, highlight `DLQ Alert` / `Antrean Padat`), `💾 Redis Nonce`, `⚙️ TX-Worker` (detak jantung terakhir), dan `🌐 Middleware` (Fastify `/health`).
- Merender pita ringkasan (*summary ribbon*): `Sync Lag` (`SYNCED`/`LAGGING`/`STALE`/`UNKNOWN`), agregat `Pipeline 24h` (`confirmed`, `queued + submitted`, `failed`, `stuck`), `Avg E2E` ms, serta badge sumber telemetri (`⚡ Cache (4s)` vs `🔄 Probe Riil`).

### B. `PipelineStepper.js`
- Merender visualisasi stepper 3 tahap (`Antrean` → `Eksekusi` → `On-Chain`) per baris transaksi.
- Memetakan `errorStage` ke posisi langkah yang gagal (`MIDDLEWARE_*` → step 0, `WORKER_*` → step 1, `INDEXER_*` → step 2) serta animasi amber untuk status `isStuck`.

### C. `ErrorInspectorDrawer.js`
- Panel slide-over diagnostik (mendukung tombol `Escape`) untuk memeriksa rincian transaksi `audit_log_cache`: status, `PipelineStepper`, `correlationId`, `clientType`, `durationMs`, kotak `Tahap Gagal` + `Pesan Error Teknis` + rekomendasi perbaikan CLI (`ERROR_STAGE_HINTS`), timeline vertikal (`Queued` → `Submitted` → `Confirmed`), serta `userHash`, `txHash`, `blockNumber`, dan `targetQueue`.
- Seluruh string perintah CLI pada `ERROR_STAGE_HINTS` telah dibersihkan dari IP loopback mentah menjadi placeholder env-aware (`${VAULT_ADDR:-<VAULT_INTERNAL_URL>}`, `${BESU_RPC_URL:-https://besu.nenorae.my.id}`, `BESU_WS_URL`).

---

## 4. Komponen Explorer Umum & Catatan Teknis

### A. Dashboard Explorer (`LatestBlocks.js`, `LatestTransactions.js`)
- Menggunakan `pollInterval: 4000` untuk pembaruan blok dan transaksi terbaru di beranda.

### B. Komponen Kontrak (`ContractDetails.js`, `ContractInteractor.js`, `SourceCodeViewer.js`, `TransactionList.js`)
- `ContractDetails.js`: Orkestrator tab kontrak, `ProxyInfoBanner`, `VerifiedInfo`, `UnverifiedInfo`, dan `VerificationInstructions` env-aware (`NEXT_PUBLIC_BESU_RPC_URL` / `NEXT_PUBLIC_VERIFY_API_URL` / `NEXT_PUBLIC_EXPLORER_URL` dengan default endpoint Cloudflare `*.nenorae.my.id`, `chainId: 1337`, `gasPrice: 0`).
- `ContractInteractor.js`: Form interaksi Read/Write ABI via `ethers` v6 (`JsonRpcProvider` berbasis `NEXT_PUBLIC_BESU_RPC_URL || 'https://besu.nenorae.my.id'`, penggunaan `contract.target || contractAddress`, serialisasi `BigInt`, serta state UI `initError` dan `walletError`).
- `SourceCodeViewer.js` & `TransactionList.js`: Penampil kode multi-file dan daftar transaksi kontrak.
- **Status Sanitasi (`2026-12-16`):** Seluruh sisa URL `http://100.92.191.4:*` dan fallback dev telah dibersihkan 100%.
