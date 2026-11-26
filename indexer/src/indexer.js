// File: indexer/src/indexer.js

import { ethers } from "ethers";
import { getLatestBlockNumber, saveContract, processBlock, saveRawLog, updateTransactionReceipt } from "./db/queries/index.js";
import { getDbPool } from "./db/connect.js";
import { processTransactionLog } from "./tokenProcessor.js";
import { processProxyUpgradeLog, processPossibleProxyUpgradeTransaction } from "./proxyProcessor.js"; 
import { processEzSignAuditEventLog } from "./ezsignProcessor.js"; 

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Logika untuk memastikan .env selalu ditemukan dari root proyek
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// Fungsi utama untuk menjalankan proses indexing
async function startIndexer() {
  console.log("--- Memulai Historical Indexer ---");

  const provider = new ethers.JsonRpcProvider(process.env.BESU_HTTP_URL);
  const lastIndexedBlock = await getLatestBlockNumber();
  console.log(`Blok terakhir di database: #${lastIndexedBlock}`);

  const latestBlockOnChain = await provider.getBlockNumber();
  console.log(`Blok terbaru di jaringan: #${latestBlockOnChain}`);

  // Opsi fleksibel: CLI argumen (--from=0, --to=N) atau env var START_BLOCK / END_BLOCK
  const args = process.argv.slice(2);
  const fromArg = args.find((a) => a.startsWith("--from="));
  const toArg = args.find((a) => a.startsWith("--to="));

  let startBlock;
  if (fromArg) {
    startBlock = parseInt(fromArg.split("=")[1], 10);
  } else if (process.env.START_BLOCK !== undefined && process.env.START_BLOCK !== "") {
    startBlock = parseInt(process.env.START_BLOCK, 10);
  } else {
    startBlock = lastIndexedBlock + 1;
  }

  let endBlock = toArg
    ? parseInt(toArg.split("=")[1], 10)
    : (process.env.END_BLOCK !== undefined && process.env.END_BLOCK !== "" ? parseInt(process.env.END_BLOCK, 10) : latestBlockOnChain);

  if (startBlock > endBlock) {
    console.log("✅ Database sudah sinkron. Tidak ada yang perlu di-index.");
    return;
  }

  console.log(`Memulai indexing dari blok #${startBlock} hingga #${endBlock}...`);

  for (let blockNumber = startBlock; blockNumber <= endBlock; blockNumber++) {
    try {
      const progress = (((blockNumber - startBlock + 1) / (endBlock - startBlock + 1)) * 100).toFixed(2);
      if (blockNumber % 50 === 0 || blockNumber === startBlock || blockNumber === endBlock) {
        console.log(`[${progress}%] Mengambil blok #${blockNumber}...`);
      }

      const blockWithTxs = await provider.getBlock(blockNumber, true);

      if (blockWithTxs) {
        const pool = getDbPool();
        const client = await pool.connect();
        try {
          await client.query("BEGIN");

          // 1. Process block and base transactions
          await processBlock(client, blockWithTxs);

          // 2. Process receipts and all logs
          for (const tx of blockWithTxs.prefetchedTransactions) {
            const receipt = await provider.getTransactionReceipt(tx.hash);
            let upgradeFoundInLogs = false;
            if (receipt) {
              // Update receipt (gas_used, status)
              await updateTransactionReceipt(client, receipt);

              // Check for contract creation
              if (tx.to === null && receipt.contractAddress) {
                await saveContract(client, receipt, tx, blockWithTxs.timestamp, provider);
              }

              // Process logs for token transfers and proxy upgrades
              if (receipt.logs) {
                for (const log of receipt.logs) {
                  // Menyimpan raw log untuk fungsionalitas getLogs
                  await saveRawLog(client, log, blockWithTxs.timestamp);
                  
                  await processTransactionLog(log, blockWithTxs.timestamp, provider, client);
                  const result = await processProxyUpgradeLog(log, blockWithTxs.timestamp, provider, client);
                  if (result && result.success) {
                    upgradeFoundInLogs = true;
                  }
                  await processEzSignAuditEventLog(log, blockWithTxs.timestamp, client);
                }
              }
              // New fallback logic: If no upgrade was found in logs, try decoding the transaction directly
              if (!upgradeFoundInLogs) {
                await processPossibleProxyUpgradeTransaction(tx, blockWithTxs.timestamp, provider, client);
              }
            }
          }
          await client.query("COMMIT");
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      } else {
        console.warn(`⚠️ Blok #${blockNumber} tidak ditemukan.`);
      }
    } catch (error) {
      console.error(`🔥 Gagal memproses blok #${blockNumber}:`, error.message);
    }
  }

  console.log("🎉 --- Historical Indexer Selesai --- 🎉");
}

// Menjalankan fungsi utama dan menutup pool database setelah selesai
startIndexer()
  .then(() => {
    getDbPool().end(() => {
      console.log("Connection pool ditutup.");
    });
  })
  .catch((error) => {
    console.error("💥 Terjadi kesalahan fatal pada Indexer:", error);
    getDbPool().end();
    process.exit(1);
  });
