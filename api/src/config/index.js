// File: src/config/index.js

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Memuat file .env secara robust berbasis path absolut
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

// Memastikan variabel kredensial penting diambil dari .env tanpa hardcode
const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD;
const dbHost = process.env.DB_HOST || "localhost";
const dbPort = process.env.DB_PORT || 5432;
const dbDatabase = process.env.DB_DATABASE;

if (!dbUser || !dbPassword || !dbDatabase) {
  throw new Error(
    "Konfigurasi database tidak lengkap di .env. Pastikan DB_USER, DB_PASSWORD, dan DB_DATABASE telah disetel."
  );
}

const connectionString = `postgresql://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${dbDatabase}`;

const config = {
  port: process.env.API_PORT || 4000,
  db: {
    connectionString: connectionString,
    max: parseInt(process.env.DB_API_POOL_MAX || "20", 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  },
  node: {
    rpcUrl: process.env.BESU_HTTP_URL || process.env.RPC_URL || "http://localhost:8545",
  },
};

// Menampilkan konfigurasi yang digunakan (tanpa membocorkan password)
console.log("--- ⚙️  API Configuration Loaded ---");
console.log(`[API] Port: ${config.port}`);
console.log(`[DB] Host: ${dbHost}`);
console.log(`[DB] Port: ${dbPort}`);
console.log(`[DB] User: ${dbUser}`);
console.log(`[DB] Database: ${dbDatabase}`);
console.log(`[NODE] RPC URL: ${config.node.rpcUrl}`);
console.log("------------------------------------");

export default config;
