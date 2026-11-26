// File: indexer/src/processors/ezsignEventProcessor.js
// Description: Processor for EzSign smart contract events (LogSaved, AuditRecordCreated, AuditRecordRevoked, BatchLogSaved).

import { ethers } from "ethers";
import { getDbPool } from "../db/connect.js";
import { saveEzSignAuditEvent } from "../db/queries/ezsign.js";

// Definisi ABI event dari kontrak EzSign
export const EZSIGN_EVENT_ABI = [
  "event LogSaved(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed guarantor, uint256 nonce, uint64 timestamp, string contractVersion)",
  "event AuditRecordCreated(bytes32 indexed auditId, bytes32 indexed userHash, bytes32 dataHash, address indexed recordedBy, uint64 recordedAt)",
  "event AuditRecordRevoked(bytes32 indexed auditId, bytes32 indexed userHash, address indexed revokedBy, string reason, uint64 revokedAt)",
  "event BatchLogSaved(uint256 count, address indexed worker, uint64 timestamp, string contractVersion)"
];

export const ezsignInterface = new ethers.Interface(EZSIGN_EVENT_ABI);

// Pemetaan hash topic0 ke nama event
export const EZSIGN_TOPIC_HASHES = new Map([
  [ezsignInterface.getEvent("LogSaved").topicHash, "LogSaved"],
  [ezsignInterface.getEvent("AuditRecordCreated").topicHash, "AuditRecordCreated"],
  [ezsignInterface.getEvent("AuditRecordRevoked").topicHash, "AuditRecordRevoked"],
  [ezsignInterface.getEvent("BatchLogSaved").topicHash, "BatchLogSaved"]
]);

// Statistik pemrosesan event EzSign
export const ezsignProcessingStats = {
  totalLogs: 0,
  ezsignEventsFound: 0,
  successfulProcessed: 0,
  eventsByType: {
    LogSaved: 0,
    AuditRecordCreated: 0,
    AuditRecordRevoked: 0,
    BatchLogSaved: 0
  }
};

export function getEzsignStats() {
  return { ...ezsignProcessingStats };
}

export function resetEzsignStats() {
  ezsignProcessingStats.totalLogs = 0;
  ezsignProcessingStats.ezsignEventsFound = 0;
  ezsignProcessingStats.successfulProcessed = 0;
  ezsignProcessingStats.eventsByType = {
    LogSaved: 0,
    AuditRecordCreated: 0,
    AuditRecordRevoked: 0,
    BatchLogSaved: 0
  };
}

/**
 * Memeriksa apakah alamat log cocok dengan kontrak EzSign yang dikonfigurasi.
 * @param {string} address - Alamat kontrak dari log.
 * @returns {boolean}
 */
export function isEzSignContract(address) {
  if (!address) return false;
  const addr = address.toLowerCase();

  const configured = [
    process.env.EZSIGN_PROXY_ADDRESS,
    process.env.AUDIT_RECORD_LEDGER_ADDRESS,
    process.env.SMART_CONTRACT_ADDRESS
  ].filter(Boolean).map(a => a.toLowerCase());

  return configured.includes(addr);
}

/**
 * Memproses satu event log dan mengindeksnya jika merupakan event EzSign.
 * @param {object} log - Objek event log dari Ethers provider/receipt.
 * @param {number|Date} blockTimestamp - Timestamp blok (detik UNIX atau Date).
 * @param {object} [existingClient=null] - Client database aktif (opsional).
 * @returns {Promise<object>} Hasil pemrosesan log.
 */
export async function processEzSignAuditEventLog(log, blockTimestamp, existingClient = null) {
  ezsignProcessingStats.totalLogs++;

  if (!log || !log.topics || log.topics.length === 0) {
    return { success: false, reason: "no_topics" };
  }

  const topic0 = log.topics[0];
  const detectedEventName = EZSIGN_TOPIC_HASHES.get(topic0);

  if (!detectedEventName) {
    return { success: false, reason: "not_ezsign_event" };
  }

  // Filter alamat kontrak peng-emit log
  if (!isEzSignContract(log.address)) {
    console.log(`ℹ️  [EZSIGN-INFO] Topik cocok (${detectedEventName}) tetapi alamat ${log.address} bukan kontrak EzSign yang terdaftar, dilewati.`);
    return { success: false, reason: "unregistered_contract_address" };
  }

  ezsignProcessingStats.ezsignEventsFound++;
  console.log(`🎯 [EZSIGN-DETECT] Terdeteksi event EzSign '${detectedEventName}' di ${log.address} (tx: ${log.transactionHash})`);

  let parsed;
  try {
    parsed = ezsignInterface.parseLog({
      topics: log.topics,
      data: log.data
    });
  } catch (parseErr) {
    console.error(`❌ [EZSIGN-ERROR] Gagal mendecode payload event ${detectedEventName}:`, parseErr.message);
    return { success: false, reason: "decode_error", error: parseErr.message };
  }

  let auditId = null;
  let userHash = null;
  let dataHash = null;
  let recordedBy = null;
  let guarantorAddress = null;
  let nonce = null;
  let contractVersion = null;
  let batchCount = null;
  let revocationReason = null;

  switch (parsed.name) {
    case "LogSaved":
      auditId = parsed.args.auditId;
      userHash = parsed.args.userHash;
      dataHash = parsed.args.dataHash;
      guarantorAddress = parsed.args.guarantor;
      nonce = parsed.args.nonce;
      contractVersion = parsed.args.contractVersion;
      break;

    case "AuditRecordCreated":
      auditId = parsed.args.auditId;
      userHash = parsed.args.userHash;
      dataHash = parsed.args.dataHash;
      recordedBy = parsed.args.recordedBy;
      break;

    case "AuditRecordRevoked":
      auditId = parsed.args.auditId;
      userHash = parsed.args.userHash;
      recordedBy = parsed.args.revokedBy;
      revocationReason = parsed.args.reason;
      break;

    case "BatchLogSaved":
      batchCount = Number(parsed.args.count);
      recordedBy = parsed.args.worker;
      contractVersion = parsed.args.contractVersion;
      break;

    default:
      return { success: false, reason: "unsupported_event" };
  }

  const client = existingClient || (await getDbPool().connect());
  const ownClient = !existingClient;

  try {
    const eventPayload = {
      txHash: log.transactionHash,
      blockNumber: log.blockNumber,
      blockTimestamp,
      logIndex: log.index ?? log.logIndex ?? 0,
      eventName: parsed.name,
      auditId,
      userHash,
      dataHash,
      recordedBy,
      guarantorAddress,
      nonce,
      contractVersion,
      batchCount,
      revocationReason,
      rawTopics: log.topics
    };

    const savedRow = await saveEzSignAuditEvent(client, eventPayload);

    // M3.2: Konfirmasi status di ezsign.audit_log_cache jika ada tx_hash yang cocok
    try {
      const cacheUpdateRes = await client.query(`
        UPDATE ezsign.audit_log_cache
        SET status = 'CONFIRMED',
            block_number = $1,
            confirmed_at = NOW(),
            updated_at = NOW()
        WHERE LOWER(tx_hash) = LOWER($2) AND status != 'CONFIRMED';
      `, [log.blockNumber, log.transactionHash]);
      if (cacheUpdateRes.rowCount > 0) {
        console.log(`🔗 [EZSIGN-CACHE] audit_log_cache terkonfirmasi (CONFIRMED) untuk tx ${log.transactionHash} (blok #${log.blockNumber})`);
      }
    } catch (cacheErr) {
      console.warn(`[EZSIGN-CACHE] Gagal konfirmasi audit_log_cache: ${cacheErr.message}`);
    }

    ezsignProcessingStats.successfulProcessed++;
    if (ezsignProcessingStats.eventsByType[parsed.name] !== undefined) {
      ezsignProcessingStats.eventsByType[parsed.name]++;
    }

    console.log(`✅ [EZSIGN-SUCCESS] Berhasil mengindeks event '${parsed.name}' (Audit ID: ${auditId || 'N/A'}, User Hash: ${userHash || 'N/A'})`);

    return {
      success: true,
      eventName: parsed.name,
      saved: Boolean(savedRow),
      data: savedRow || eventPayload
    };
  } catch (dbErr) {
    console.error(`💥 [EZSIGN-ERROR] Gagal menyimpan event ${parsed.name} ke database:`, dbErr.message);
    return { success: false, reason: "db_error", error: dbErr.message };
  } finally {
    if (ownClient) {
      client.release();
    }
  }
}
