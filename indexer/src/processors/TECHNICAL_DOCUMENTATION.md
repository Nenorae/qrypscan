# Dokumentasi Teknis: Indexer Processors

Modul ini berisi logika inti untuk menginterpretasikan data mentah dari blockchain (logs & transactions) menjadi informasi terstruktur di database TimescaleDB. Modul ini terbagi menjadi tiga domain utama: **Token Processing**, **Proxy Processing**, dan **EzSign Audit Event Processing**.

---

## 1. Modul Pemrosesan Token (`processors/token*`)

Indexer mendukung pemrosesan token multi-standar (ERC20, ERC721, ERC1155) dengan mekanisme caching performa tinggi.

### A. Alur Kerja Utama (`tokenMain.js`)
- **Deteksi Standar:** `tokenUtils.detectTokenStandard` menentukan tipe token berdasarkan signature topik log dan jumlah topik (3 topik untuk ERC20 Transfer, 4 topik untuk ERC721 Transfer).
- **Orkestrasi:** Memanggil sub-processor yang sesuai (`processERC20Transfer`, `processERC721Transfer`, atau `processERC1155Transfer`).
- **Idempotensi:** Mengecek keberadaan log di database sebelum memproses untuk mencegah data duplikat.

### B. Manajemen Metadata & Caching (`tokenMetadata.js`, `tokenCache.js`)
- **Hybrid Metadata Retrieval:** Cache memori (`CACHE_TTL` 30 menit) → database → RPC (`name()`, `symbol()`, `decimals()` paralel via `Promise.allSettled`).

### C. Penanganan Standar Token (`tokenTransfers.js`)
- **ERC20**, **ERC721** (`tokenId` + `tokenURI`), dan **ERC1155** (`TransferSingle` & `TransferBatch`).

---

## 2. Modul Pemrosesan Proxy (`processors/proxy*`)

### A. Sistem Deteksi Lanjutan (`processors/proxyDetection/`)
- Pemeriksaan storage slot EIP-1967 (`IMPLEMENTATION_SLOT`, `ADMIN_SLOT`, `BEACON_SLOT`) & legacy, pattern matching bytecode, deteksi opcode `DELEGATECALL`, serta resolusi Beacon Proxy on-chain.

### B. Decoding Transaksi Admin (`proxyDecoder.js`) & Log Upgrade (`proxyMain.js`)
- `ProxyAdminTransactionDecoder` membedah input data transaksi `upgrade`, `upgradeAndCall`, dan `changeProxyAdmin`; `proxyMain.js` memproses `Upgraded`, `DiamondCut`, dan `BeaconUpgraded` ke `proxy_upgrades` dan `contracts`.

---

## 3. Modul Pemrosesan Event Audit EzSign (`processors/ezsignEventProcessor.js`)

Modul khusus untuk mendekode event smart contract ekosistem EzSign dan menutup loop observabilitas siklus status antrean:

### A. Event ABI yang Didukung (`EZSIGN_EVENT_ABI` & `EZSIGN_TOPIC_HASHES`)
Menggunakan `ethers.Interface` untuk mencocokkan `topic0` dan mendekode 4 event resmi:
1. `LogSaved(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed guarantor, uint256 nonce, uint64 timestamp, string contractVersion)`
2. `AuditRecordCreated(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed recordedBy, uint64 recordedAt)`
3. `AuditRecordRevoked(bytes32 indexed auditId, bytes32 indexed userHash, address indexed revokedBy, string reason, uint64 revokedAt)`
4. `BatchLogSaved(uint256 count, address indexed worker, uint64 timestamp, string contractVersion)`

### B. Filter Alamat Kontrak (`isEzSignContract`)
Memastikan log hanya diproses apabila berasal dari alamat kontrak terdaftar di `.env`: `EZSIGN_PROXY_ADDRESS`, `AUDIT_RECORD_LEDGER_ADDRESS`, atau `SMART_CONTRACT_ADDRESS` (perbandingan case-insensitive).

### C. Alur Pemrosesan & Penutupan Loop Status (`processEzSignAuditEventLog`)
1. Validasi `topics` → cocokkan `topic0` di `EZSIGN_TOPIC_HASHES` → validasi `isEzSignContract(log.address)` → parse log dengan `ezsignInterface.parseLog`.
2. Simpan baris terdekode ke hypertable `public.ezsign_audit_events` melalui `saveEzSignAuditEvent(client, eventPayload)` (idempoten `ON CONFLICT DO NOTHING`).
3. **Konfirmasi Cache Off-Chain:** Menjalankan `UPDATE ezsign.audit_log_cache SET status = 'CONFIRMED', block_number = $1, confirmed_at = NOW(), updated_at = NOW() WHERE LOWER(tx_hash) = LOWER($2) AND status != 'CONFIRMED'`.
4. Memperbarui statistik memori `ezsignProcessingStats` (`getEzsignStats()`, `resetEzsignStats()`).

---

## 4. Statistik & Standar Teknis (`tokenStats.js`, `proxyStats.js`)
1. **Concurrency Control & Backoff:** Batas konkurensi batch (default 5) dengan exponential backoff untuk panggilan RPC.
2. **Data Integrity & Zero-PII:** Validasi format EVM via `ethers.isAddress`; payload event EzSign hanya memproses `userHash` pseudonim dan `dataHash` tanpa menyentuh PII.
