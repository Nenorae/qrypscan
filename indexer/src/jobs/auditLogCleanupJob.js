// File: indexer/src/jobs/auditLogCleanupJob.js
// Description: Maintenance job to purge expired audit_log_cache entries (CONFIRMED or FAILED).

import { getDbPool } from "../db/connect.js";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

// Default interval: 24 jam (sekali sehari)
const DEFAULT_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = parseInt(
  process.env.AUDIT_LOG_CLEANUP_INTERVAL_MS || String(DEFAULT_CLEANUP_INTERVAL_MS),
  10
);

/**
 * Menjalankan satu kali siklus pembersihan record kadaluarsa di ezsign.audit_log_cache.
 * @returns {Promise<number>} Jumlah baris yang dihapus.
 */
export async function purgeExpiredAuditLogCache() {
  console.log("--- 🧹 [CLEANUP] Memulai Purge Expired Audit Log Cache ---");
  const pool = getDbPool();
  let client;

  try {
    client = await pool.connect();

    // Prioritaskan pemanggilan stored function ezsign.purge_expired_audit_log_cache()
    let deletedCount = 0;
    try {
      const funcRes = await client.query("SELECT ezsign.purge_expired_audit_log_cache() AS count;");
      deletedCount = parseInt(funcRes.rows[0]?.count || 0, 10);
    } catch (funcErr) {
      console.warn("⚠️  [CLEANUP] Stored function gagal/belum tersedia, menggunakan fallback DELETE query:", funcErr.message);
      const queryRes = await client.query(`
        DELETE FROM ezsign.audit_log_cache
        WHERE expires_at < NOW()
          AND status IN ('CONFIRMED', 'FAILED');
      `);
      deletedCount = queryRes.rowCount || 0;
    }

    console.log(`✅ [CLEANUP] Berhasil membersihkan ${deletedCount} baris audit_log_cache yang kadaluarsa.`);
    return deletedCount;
  } catch (error) {
    console.error("💥 [CLEANUP] Kesalahan saat menjalankan purge audit_log_cache:", error.message);
    throw error;
  } finally {
    if (client) {
      client.release();
    }
    console.log("--- 🧹 [CLEANUP] Purge Expired Audit Log Cache Selesai ---");
  }
}

// Eksekusi langsung jika dipanggil dari command line
const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectRun) {
  const isOnce = process.argv.includes("--once");

  if (isOnce) {
    purgeExpiredAuditLogCache()
      .then(async () => {
        const pool = getDbPool();
        await pool.end();
        process.exit(0);
      })
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  } else {
    console.log(`🕒 [CLEANUP] Job terjadwal aktif setiap ${CLEANUP_INTERVAL_MS / 1000 / 60} menit.`);
    purgeExpiredAuditLogCache().catch(console.error);
    setInterval(() => {
      purgeExpiredAuditLogCache().catch(console.error);
    }, CLEANUP_INTERVAL_MS);
  }
}
