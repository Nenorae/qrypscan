#!/bin/bash

echo "🛑 Menghentikan seluruh layanan QrypScan..."
fuser -k 4000/tcp 3001/tcp 2>/dev/null || true
pkill -f "node src/main.js" 2>/dev/null || true
echo "✅ Seluruh layanan QrypScan telah dihentikan."
