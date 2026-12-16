# Dokumentasi Teknis: Indexer Jobs

Modul ini berisi tugas-tugas latar belakang (*background jobs*) yang berjalan secara periodik untuk menjaga validitas data dan retensi cache di database Indexer.

---

## 1. Proxy Rechecker Job (`proxyRecheckerJob.js`)

Pekerjaan ini memantau status kontrak proxy yang sudah terdaftar di database dan mendeteksi perubahan implementasi atau admin secara proaktif.

### A. Mekanisme Operasional
- **Interval:** Berjalan setiap 10 menit (default) atau sesuai nilai `PROXY_RECHECK_INTERVAL_MS` di `.env`.
- **Workflow:**
  1. Mengambil semua kontrak dari database dengan `is_proxy = TRUE`.
  2. Menjalankan `detectProxyContract` (dari `processors/proxyDetection/`) terhadap blockchain.
  3. Membandingkan hasil deteksi terbaru (implementasi, admin, tipe proxy) dengan data di database dan memperbarui tabel `contracts` bila ada perubahan.

---

## 2. Audit Log Cache Cleanup Job (`auditLogCleanupJob.js`)

Pekerjaan pemeliharaan yang membersihkan entri kedaluwarsa pada tabel antrean off-chain `ezsign.audit_log_cache` agar ukuran tabel cache tetap ramping.

### A. Mekanisme Pembersihan (`purgeExpiredAuditLogCache()`)
1. Memuat konfigurasi `.env` dari root proyek `qrypscan`.
2. Memanggil stored function PostgreSQL `SELECT ezsign.purge_expired_audit_log_cache() AS count;` (yang menghapus baris dengan `expires_at < NOW()` dan `status IN ('CONFIRMED', 'FAILED')`, default retensi 30 hari dari `queued_at`).
3. **Fallback Aman:** Jika stored function belum tersedia/gagal, mengeksekusi query `DELETE FROM ezsign.audit_log_cache WHERE expires_at < NOW() AND status IN ('CONFIRMED', 'FAILED');` secara langsung.

### B. Mode Eksekusi
- **Mode Sekali Jalan (`--once`):** Menjalankan satu siklus pembersihan lalu menutup `pool.end()` dan keluar bersih (`process.exit(0)`), cocok untuk eksekusi cron OS/systemd timer.
- **Mode Terjadwal (`setInterval`):** Berjalan terus-menerus dengan interval default **24 jam** (`86.400.000 ms`, dapat dikustomisasi melalui `AUDIT_LOG_CLEANUP_INTERVAL_MS`).

```bash
# Eksekusi sekali jalan
node indexer/src/jobs/auditLogCleanupJob.js --once

# Eksekusi sebagai daemon terjadwal
node indexer/src/jobs/auditLogCleanupJob.js
```

---

## 3. Manajemen Koneksi & Graceful Shutdown
- Menggunakan singleton pool `getDbPool()` dari `db/connect.js` dan selalu melepaskan client (`client.release()`) di blok `finally` guna mencegah kebocoran koneksi.
- Mendengarkan sinyal `SIGINT` pada job periodik untuk menutup pool sebelum proses berhenti.
