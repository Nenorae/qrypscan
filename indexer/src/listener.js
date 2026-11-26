// File: indexer/src/listener.js

import { ethers } from "ethers";
import { getDbPool } from "./db/connect.js";
import { processBlock, saveContract, saveRawLog, updateTransactionReceipt } from "./db/queries/index.js";
import { processTransactionLog } from "./tokenProcessor.js";
import { processProxyUpgradeLog, processPossibleProxyUpgradeTransaction } from "./proxyProcessor.js";
import { processEzSignAuditEventLog } from "./ezsignProcessor.js";

export async function startListener() {
  const BESU_WS_URL = process.env.BESU_WS_URL;
  if (!BESU_WS_URL) {
    throw new Error("❌ Variabel environment BESU_WS_URL tidak ditemukan. Mohon atur di file .env");
  }

  console.log(`📡 Mencoba terhubung ke node Besu via WebSocket di: ${BESU_WS_URL}`);

  const provider = new ethers.WebSocketProvider(BESU_WS_URL);

  console.log("🥣 Mangkuk siap! Mendengarkan blok baru...");

  provider.on("block", async (blockNumber) => {
    try {
      console.log(`📦 Blok baru terdeteksi! Nomor: ${blockNumber}`);

      const blockWithTxs = await provider.getBlock(blockNumber, true);

      if (blockWithTxs) {
        const pool = getDbPool();
        const client = await pool.connect();
        try {
          await client.query("BEGIN");

          // 1. Process the block and its base transactions
          await processBlock(client, blockWithTxs);

          // 2. Process receipts and logs for each transaction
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

              // Process all logs for token transfers, proxy upgrades, and EzSign audit events
              if (receipt.logs) {
                for (const log of receipt.logs) {
                  // Menyimpan raw log
                  await saveRawLog(client, log, blockWithTxs.timestamp);
                  // Pass the DB client to ensure all log processing is in the same transaction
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
          throw e; // Re-throw the error to be caught by the outer catch block
        } finally {
          client.release();
        }
      } else {
        console.warn(`⚠️ Tidak dapat mengambil detail untuk blok #${blockNumber}`);
      }
    } catch (error) {
      console.error(`🔥 Terjadi kesalahan saat memproses blok #${blockNumber}:`, error);
    }
  });

  provider.websocket.on("error", (error) => {
    console.error("WebSocket Error:", error);
  });
}
