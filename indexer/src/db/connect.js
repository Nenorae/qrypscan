// File: indexer/src/db/connect.js (Versi Perbaikan "Lazy Init")

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import pg from "pg";
const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Muat .env secara robust berbasis path absolut
const envCandidates = [
  process.env.DOTENV_CONFIG_PATH,
  path.resolve(__dirname, "../../../.env"),
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../.env")
].filter(Boolean);

for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, quiet: true });
    break;
  }
}

// Kita tidak langsung membuat pool di sini.
// Kita buat variabel untuk menampungnya.
let pool;

// Kita buat sebuah fungsi untuk mendapatkan pool.
// Ini adalah "Singleton Pattern", artinya pool hanya akan dibuat satu kali.
export function getDbPool() {
  if (!pool) {
    if (!process.env.DB_USER || !process.env.DB_PASSWORD || !process.env.DB_DATABASE) {
      throw new Error(
        "Konfigurasi database tidak lengkap di .env. Pastikan DB_USER, DB_PASSWORD, dan DB_DATABASE telah disetel."
      );
    }

    console.log("🔹 Membuat instance connection pool baru...");
    const maxPool = parseInt(process.env.DB_INDEXER_POOL_MAX || "10", 10);
    pool = new Pool({
      user: process.env.DB_USER,
      host: process.env.DB_HOST || "localhost",
      database: process.env.DB_DATABASE,
      password: process.env.DB_PASSWORD,
      port: parseInt(process.env.DB_PORT || "5432", 10),
      max: maxPool,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on("connect", (client) => {
      console.log("🔗 Client baru terhubung ke database dari pool!");
      client.on("error", (err) => {
        console.error("❌ Terjadi kesalahan pada client database:", err.stack);
      });
    });
  }
  return pool;
}
