# Dokumentasi Teknis: Frontend Core & Pages

Dokumen ini merinci infrastruktur inti dan seluruh halaman pada `qrypscan/frontend` (Next.js `14.2.5`, React 18, Apollo Client, Tailwind CSS, Ethers.js v6). Frontend menggabungkan **Block Explorer** umum, **Portal Audit Publik EzSign**, dan **Dashboard Monitoring Terpadu (`/monitor`)**.

---

## 1. Infrastruktur Inti (`context/` & `lib/`)

### A. Global State: Theme Management (`context/ThemeContext.js`)
- Mengelola tema Dark/Light secara menyeluruh dengan `localStorage` dan `prefers-color-scheme: dark`.
- Menggunakan state `mounted` untuk mencegah *hydration mismatch* antara SSR dan browser.

### B. API Client Configuration (`lib/api.js`)
Mengelola instance `ApolloClient` dengan resolusi URL bertingkat pada fungsi `getApiUrl()`:
1. **Server-Side Rendering (`typeof window === "undefined"`):** Memprioritaskan `process.env.GRAPHQL_INTERNAL_URL` (`http://127.0.0.1:4000/graphql`) agar SSR berkomunikasi langsung dengan API lokal tanpa melalui gateway internet publik.
2. **Browser / Production Bundle:** Menggunakan `process.env.NEXT_PUBLIC_GRAPHQL_API_URL` (`https://indexer.nenorae.my.id/graphql`, disuntikkan saat `npx dotenv -e ../.env -- npm run build`).
3. **Browser Dynamic Hostname Fallback:** ``http://${window.location.hostname}:4000/graphql``.
4. **Default Fallback:** `"http://localhost:4000/graphql"`.
*(Bersih dari IP hardcode lama `100.92.191.4` maupun `console.log`.)*

---

## 2. Struktur Halaman & Logika Routing (`pages/`)

### A. Entry Point & Layout (`_app.js`)
- Membungkus aplikasi dengan `ThemeProvider`, `ApolloProvider`, `Header`, konten utama, dan `Footer`.

### B. Beranda Explorer (`pages/index.js`)
- **Mode:** CSR dengan `GET_HOME_STATS` (`pollInterval: 8000`).
- Menampilkan Hero Search (`SearchBar`), 4 kartu KPI overview (`Total Blok Mined`, `Total Transaksi`, `Audit On-Chain`, `Pseudonim Aktif`), serta grid 3 kolom (`LatestBlocks`, `LatestTransactions`, `LatestAuditEvents`).

### C. Portal Audit Publik EzSign (`pages/audits.js`, `pages/audit/[id].js`, `pages/audit/user/[userHash].js`)
1. **`/audits` (`pages/audits.js`):**
   - Portal direktori utama EzSign dengan `SearchBar` (`defaultCategory="audit"`), 4 kartu metrik KPI (`Total Audits Recorded`, `24h Verifications`, `Confirmation Rate`, `Active Smart Contracts` untuk `EZSIGN_PROXY` & `AUDIT_LEDGER`), dan tabel `Recent Audit Events` dengan paginasi `PAGE_SIZE = 15` (`pollInterval: 5000`).
2. **`/audit/[id]` (`pages/audit/[id].js`):**
   - **SSR Multi-Lookup (`getServerSideProps`):**
     - Input 66-hex (`0x...`): mencari via `auditEvent(auditId)` → fallback `auditEventsByTx(txHash)` → melengkapi cache via `auditCacheByTxHash(txHash)`.
     - Input non-66-hex (UUID / `correlationId`): mencari via `auditCacheByCorrelationId(correlationId)` → jika `cache.txHash` ada, melengkapi data on-chain melalui `auditEventsByTx(cache.txHash)`.
   - **Tampilan Sertifikat (`EzSign Proof of Authenticity`):** Banner validitas (`VERIFIED ON-CHAIN — TAMPER-PROOF`, `AUDIT RECORD REVOKED`, atau `SUBMITTED`), 3-step *Lifecycle Timeline* (`Gateway Ingestion` → `KMS HSM Signing` → `Konsensus On-Chain`), kartu *Cryptographic Proof*, kartu *Parties*, serta tombol `Bagikan Bukti` (`CopyButton`), `Unduh Bukti JSON` (`Blob` download), dan `Cetak Sertifikat` (`window.print()`).
3. **`/audit/user/[userHash]` (`pages/audit/user/[userHash].js`):**
   - Halaman jejak audit pseudonim (Zero PII) berbasis `getServerSideProps` + query `GET_USER_AUDIT_HISTORY` (`pollInterval: 6000`).
   - Menyediakan 2 tab (`On-Chain Audit Events` dan `Status Antrean Off-Chain`) masing-masing dengan paginasi 15 item.

### D. Dashboard Monitoring Terpadu (`pages/monitor.js`)
- **Mode:** CSR dengan kueri `MONITOR_QUERY` (`systemHealth`, `pipelineMonitor`, `pipelineSummary`), auto-polling `4.000 ms` yang dapat dijeda (`Jeda (Pause)` / `Lanjutkan Polling`) + tombol `Refresh` manual.
- Memuat `SystemHealthBar` (6 kartu komponen + ribbon telemetry), filter tab (`ALL`, `QUEUED`, `SUBMITTED`, `CONFIRMED`, `FAILED`, `STUCK`), pencarian *debounced* `300 ms` (`Correlation ID / Tx Hash`), highlight baris yang baru diperbarui (`2.000 ms`), komponen `PipelineStepper`, serta drawer diagnostik `ErrorInspectorDrawer`.

### E. Halaman Block Explorer Umum
- **Detail Alamat (`address/[address].js`):** Validasi `ethers.isAddress`, *intelligent redirect* ke `/contract/[address]` jika merupakan kontrak, serta saldo (`ethers.formatEther`) dan daftar transaksi.
- **Daftar & Detail Blok (`blocks.js`, `block/[blockNumber].js`):** SSR fetching, paginasi `?page=x`, dan `TimestampCell` anti-hydration mismatch.
- **Daftar & Detail Kontrak (`contracts.js`, `contract/[address].js`):** Menampilkan status verifikasi (`VerifiedInfo` vs `UnverifiedInfo`) dan label `PROXY`. *(Catatan: `pages/contract/[address].js` masih memiliki 4 baris `console.log` debug SSR.)*
- **Daftar & Detail Transaksi (`transactions.js`, `tx/[txHash].js`):** Double-pass query SSR untuk dekode `inputData` menggunakan `ethers.Interface` sekaligus memeriksa `auditEventsByTx` dan `auditCacheByTxHash` guna menampilkan banner khusus **"EzSign Audit Action Detected"** dengan tautan langsung ke `/audit/[id]`.
