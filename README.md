# QrypScan — Enterprise Block Explorer, Portal Audit EzSign, & Single-Pane-of-Glass Monitoring

**QrypScan** adalah block explorer, GraphQL/REST API, dan real-time blockchain indexer berbasis TimescaleDB untuk jaringan privat **Hyperledger Besu QBFT (`chainId: 1337`)**, sekaligus menjadi antarmuka verifikasi publik **Portal Audit EzSign** dan dashboard **Monitoring Terpadu (`/monitor`)** lintas layanan ekosistem `ezsign-core` × `besu` × `qrypta`.

---

## 1. Komponen Utama

| Direktori | Peran & Teknologi | Port Default (Loopback) | Dokumentasi Teknis |
| :--- | :--- | :---: | :--- |
| **`indexer/`** | Historical catch-up (`indexer.js`) & real-time WebSocket listener (`listener.js`) dengan `ethers.js` v6, TimescaleDB PostgreSQL 16 (`public.*` + `ezsign.*`), dekoder token ERC-20/721/1155, detektor proxy EIP-1967/UUPS/Beacon/Diamond, prosesor event audit `EzSignLogging` (`ezsignEventProcessor.js`), & job pembersihan (`auditLogCleanupJob.js`, `proxyRecheckerJob.js`). | — | [indexer/src/TECHNICAL_DOCUMENTATION.md](./indexer/src/TECHNICAL_DOCUMENTATION.md), [indexer/src/db/TECHNICAL_DOCUMENTATION.md](./indexer/src/db/TECHNICAL_DOCUMENTATION.md), [indexer/src/processors/TECHNICAL_DOCUMENTATION.md](./indexer/src/processors/TECHNICAL_DOCUMENTATION.md), [indexer/src/jobs/TECHNICAL_DOCUMENTATION.md](./indexer/src/jobs/TECHNICAL_DOCUMENTATION.md) |
| **`api/`** | Server Express + Apollo GraphQL (`/graphql`), REST verifikasi kontrak kompatibel Hardhat Etherscan (`/api`, `/verify`, `/contract/verify`), static token images (`/images`), dan health probe (`/health`). Mencakup fitur `addresses`, `blocks`, `contracts` (solc + masked `immutableReferences` + cached Hardhat binary), `ezsign`, `logs`, `monitor`, `token` (`tokenAsset`), dan `transactions`. | `127.0.0.1:4000` | [api/src/features/TECHNICAL_DOCUMENTATION.md](./api/src/features/TECHNICAL_DOCUMENTATION.md), [api/README.md](./api/README.md) |
| **`frontend/`** | Aplikasi web Next.js `14.2.5` + React 18 + Apollo Client + Tailwind CSS (Dark/Light Mode). Menyediakan penjelajah blok/transaksi/alamat/kontrak, **Portal Audit Publik EzSign** (`/audits`, `/audit/[id]`, `/audit/user/[userHash]`), serta **Dashboard Monitoring Terpadu** (`/monitor`). | `127.0.0.1:3001` | [frontend/TECHNICAL_DOCUMENTATION.md](./frontend/TECHNICAL_DOCUMENTATION.md), [frontend/components/TECHNICAL_DOCUMENTATION.md](./frontend/components/TECHNICAL_DOCUMENTATION.md) |
| **`docs/laporan_monitoring/`** | Rencana arsitektur, analisis interaksi layanan, prosedur reset chain, dan laporan rekap kerja **Milestone 1–4** dashboard `/monitor`. | — | [docs/laporan_monitoring/README.md](./docs/laporan_monitoring/README.md) |

---

## 2. Arsitektur Konsolidasi & Endpoint

Untuk peta arsitektur menyeluruh antar-lapisan (API × Frontend × Indexer × TimescaleDB), lihat:
- **[SYSTEM_TECHNICAL_DOCUMENTATION.md](./SYSTEM_TECHNICAL_DOCUMENTATION.md)**

Endpoint operasional (terpasang di balik Cloudflare Tunnel `*.nenorae.my.id` dengan origin terikat ke `127.0.0.1`):
- **Frontend Explorer, Portal Audit, & Monitor:** `https://explorer.nenorae.my.id` (`http://127.0.0.1:3001`)
- **GraphQL API & Hardhat Verify API:** `https://indexer.nenorae.my.id/graphql` & `https://indexer.nenorae.my.id/api` (`http://127.0.0.1:4000`)
- **PostgreSQL + TimescaleDB (`qrypscan_db`):** Container `qrypscan_db_container` terikat ke `127.0.0.1:5432` (lihat [docker-compose.yml](./docker-compose.yml)).

---

## 3. Menjalankan Layanan & Build Produksi

### Menjalankan Seluruh Stack (`api`, `frontend`, `indexer`)
```bash
./start_services.sh
```
*(Mengikat frontend Next.js ke `-H 127.0.0.1 -p 3001` dengan `dotenv -e ../.env`, API pada `API_PORT=4000`, dan `indexer/src/main.js`.)*

### Menghentikan Layanan
```bash
./stop_services.sh
```

### Build Frontend Produksi (Wajib Memuat `.env` Root)
```bash
cd frontend
npx dotenv -e ../.env -- npm run build
```
*(Variabel `NEXT_PUBLIC_GRAPHQL_API_URL` disuntikkan saat compile-time ke bundle klien dari `../.env`, sedangkan `GRAPHQL_INTERNAL_URL` digunakan saat Server-Side Rendering.)*

### Setup Skema Database TimescaleDB + EzSign
```bash
cd indexer/src/db
./run_schemas.sh
```
*(Mengeksekusi `00_cleanup.sql` hingga `08_ezsign_audit_events.sql` secara berurutan menggunakan kredensial dari `.env`.)*
