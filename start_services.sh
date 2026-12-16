#!/bin/bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="${DIR}/logs"
mkdir -p "${LOG_DIR}"

echo "=========================================="
echo "🚀 Memulai Layanan QrypScan Explorer..."
echo "=========================================="

# Hentikan proses lama jika ada
fuser -k 4000/tcp 3001/tcp 2>/dev/null || true
pkill -f "node src/main.js" 2>/dev/null || true

# 1. Jalankan API GraphQL
echo "[1/3] Menjalankan API GraphQL (Port 4000)..."
cd "${DIR}/api"
nohup node src/index.js > "${LOG_DIR}/api.log" 2>&1 &
API_PID=$!
echo "      API PID: ${API_PID}"

# Tunggu API siap
sleep 2

# 2. Jalankan Frontend Explorer
echo "[2/3] Menjalankan Frontend Next.js (Port 3001)..."
cd "${DIR}/frontend"
nohup npx dotenv -e ../.env -- npx next start -p 3001 -H 127.0.0.1 > "${LOG_DIR}/frontend.log" 2>&1 &
FE_PID=$!
echo "      Frontend PID: ${FE_PID}"

# 3. Jalankan Indexer Blockchain
echo "[3/3] Menjalankan Indexer Besu..."
cd "${DIR}/indexer"
nohup node src/main.js > "${LOG_DIR}/indexer.log" 2>&1 &
INDEXER_PID=$!
echo "      Indexer PID: ${INDEXER_PID}"

sleep 3

echo ""
echo "=========================================="
echo "✅ Seluruh Layanan QrypScan Telah Aktif!"
echo "=========================================="
echo "🌐 URL Akses Publik (Cloudflare Tunnel HTTPS):"
echo "   - Explorer Beranda   : https://explorer.nenorae.my.id"
echo "   - Portal Audit EzSign: https://explorer.nenorae.my.id/audits"
echo "   - Monitoring Pipeline: https://explorer.nenorae.my.id/monitor"
echo "   - GraphQL Endpoint   : https://indexer.nenorae.my.id/graphql"
echo "🔒 URL Loopback Lokal (Internal Host):"
echo "   - Frontend Next.js   : http://127.0.0.1:3001"
echo "   - GraphQL Endpoint   : http://127.0.0.1:4000/graphql"
echo ""
echo "📁 File Log:"
echo "   - ${LOG_DIR}/api.log"
echo "   - ${LOG_DIR}/frontend.log"
echo "   - ${LOG_DIR}/indexer.log"
echo "=========================================="
