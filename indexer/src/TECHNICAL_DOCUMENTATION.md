# Dokumentasi Teknis: Indexer Core Orchestration & Utilities

Dokumen ini menjelaskan komponen orkestrasi utama Indexer (`qrypscan/indexer/src/`) untuk sinkronisasi historis, pemrosesan real-time WebSocket, facade prosesor, dan utilitas.

---

## 1. Komponen Orkestrasi Utama

### `indexer/src/main.js` — Entry Point
- Memuat variabel lingkungan `.env` dari root `qrypscan` dan memulai `startListener()`.
- Menangkap fatal error di level tertinggi dengan `process.exit(1)` agar manajer proses (`systemd`/PM2) dapat me-restart layanan.

### `indexer/src/indexer.js` — Historical Catch-Up Indexer
- Mendukung argumen CLI `--from=<block>` dan `--to=<block>` maupun variabel env `START_BLOCK` / `END_BLOCK` (default mulai dari `lastIndexedBlock + 1` hingga `latestBlockOnChain`).
- Memproses setiap blok dalam **transaksi database atomik** (`BEGIN` → `processBlock` → loop `prefetchedTransactions` & `receipt.logs` → `saveRawLog`, `processTransactionLog`, `processProxyUpgradeLog`, `processEzSignAuditEventLog`, fallback `processPossibleProxyUpgradeTransaction` → `COMMIT` / `ROLLBACK`).

### `indexer/src/listener.js` — Real-Time WebSocket Listener
- Membuka koneksi `ethers.WebSocketProvider(process.env.BESU_WS_URL)` dan mendengarkan event `"block"`.
- Mengeksekusi alur pemrosesan blok, token, proxy, dan event audit EzSign secara atomik per blok identik dengan `indexer.js`.

---

## 2. Lapisan Facade & Processing Aggregators

- **`tokenProcessor.js`:** Facade pemrosesan transfer/approval ERC20, ERC721, ERC1155 serta cache metadata.
- **`proxyProcessor.js`:** Facade deteksi upgrade proxy dari event log maupun analisis calldata (`processPossibleProxyUpgradeTransaction`).
- **`ezsignProcessor.js`:** Facade untuk `processors/ezsignEventProcessor.js` (`processEzSignAuditEventLog`, `getEzsignStats`, `resetEzsignStats`, `isEzSignContract`, `EZSIGN_EVENT_ABI`, `EZSIGN_TOPIC_HASHES`, `ezsignInterface`).

---

## 3. Utilities & ABI

- **`utils/erc20Abi.js`:** Definisi ABI minimal ERC20 (`name`, `symbol`, `decimals`, `totalSupply`).
- **`utils/formatters.js`:** Utilitas pemformatan data blok/log.

---

## 4. Standar Operasional
1. **Atomisitas Transaksi:** Seluruh penyisipan blok, transaksi, log, token, proxy, dan event EzSign dalam satu blok dibungkus dalam satu transaksi SQL (`BEGIN`/`COMMIT`).
2. **Idempotency:** Query penyimpanan memakai `ON CONFLICT DO NOTHING` sehingga catch-up ulang dengan `--from` tidak menggandakan data.
3. **Resilience Note (Chaos M4):** Saat koneksi WebSocket Besu terputus mendadak (*hard drop*), proses listener perlu di-restart dan disusul catch-up `node src/indexer.js --from=<last>` untuk menyapu blok yang tertinggal selama outage.
