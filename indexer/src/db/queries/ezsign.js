// File: indexer/src/db/queries/ezsign.js
// Description: Database queries for EzSign audit events and cache.

import { getDbPool } from "../connect.js";

/**
 * Menyimpan rekaman event audit EzSign ke tabel public.ezsign_audit_events.
 * @param {object} client - Node-postgres client (transaction or pool client).
 * @param {object} eventData - Data event audit yang telah didekode.
 * @returns {Promise<object|null>} Data yang tersimpan atau null jika konflik duplikat.
 */
export async function saveEzSignAuditEvent(client, eventData) {
  const query = `
    INSERT INTO public.ezsign_audit_events (
      tx_hash,
      block_number,
      block_timestamp,
      log_index,
      event_name,
      audit_id,
      user_hash,
      data_hash,
      recorded_by,
      guarantor_address,
      nonce,
      contract_version,
      batch_count,
      revocation_reason,
      raw_topics
    )
    VALUES ($1, $2, to_timestamp($3), $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    ON CONFLICT (tx_hash, log_index, block_timestamp) DO NOTHING
    RETURNING *;
  `;

  // Pastikan blockTimestamp dalam detik (standar UNIX epoch)
  let tsSec = eventData.blockTimestamp;
  if (typeof tsSec === "number") {
    if (tsSec > 1e11) tsSec = Math.floor(tsSec / 1000);
  } else if (tsSec instanceof Date) {
    tsSec = Math.floor(tsSec.getTime() / 1000);
  } else {
    tsSec = Math.floor(new Date(tsSec).getTime() / 1000);
  }

  const values = [
    eventData.txHash,
    eventData.blockNumber,
    tsSec,
    eventData.logIndex,
    eventData.eventName,
    eventData.auditId || null,
    eventData.userHash || null,
    eventData.dataHash || null,
    eventData.recordedBy || null,
    eventData.guarantorAddress || null,
    eventData.nonce !== undefined && eventData.nonce !== null ? eventData.nonce.toString() : null,
    eventData.contractVersion || null,
    eventData.batchCount !== undefined && eventData.batchCount !== null ? eventData.batchCount : null,
    eventData.revocationReason || null,
    eventData.rawTopics || []
  ];

  const res = await client.query(query, values);
  return res.rows[0] || null;
}

/**
 * Mengambil daftar event audit berdasarkan user_hash (pseudonim).
 * @param {string} userHash - Hash user (0x...).
 * @param {number} [limit=50] - Batas jumlah data.
 * @param {number} [offset=0] - Offset data pagination.
 * @param {object} [client=null] - Optional client instance.
 * @returns {Promise<Array<object>>}
 */
export async function getAuditEventsByUserHash(userHash, limit = 50, offset = 0, client = null) {
  const db = client || getDbPool();
  const query = `
    SELECT
      tx_hash,
      block_number,
      block_timestamp,
      log_index,
      event_name,
      audit_id,
      user_hash,
      data_hash,
      recorded_by,
      guarantor_address,
      nonce,
      contract_version,
      batch_count,
      revocation_reason,
      raw_topics,
      created_at
    FROM public.ezsign_audit_events
    WHERE user_hash = $1
    ORDER BY block_timestamp DESC, log_index DESC
    LIMIT $2 OFFSET $3;
  `;
  const res = await db.query(query, [userHash, limit, offset]);
  return res.rows;
}

/**
 * Mengambil satu event audit berdasarkan audit_id.
 * @param {string} auditId - Audit ID bytes32 hex string.
 * @param {object} [client=null] - Optional client instance.
 * @returns {Promise<object|null>}
 */
export async function getAuditEventByAuditId(auditId, client = null) {
  const db = client || getDbPool();
  const query = `
    SELECT
      tx_hash,
      block_number,
      block_timestamp,
      log_index,
      event_name,
      audit_id,
      user_hash,
      data_hash,
      recorded_by,
      guarantor_address,
      nonce,
      contract_version,
      batch_count,
      revocation_reason,
      raw_topics,
      created_at
    FROM public.ezsign_audit_events
    WHERE audit_id = $1
    ORDER BY block_timestamp DESC
    LIMIT 1;
  `;
  const res = await db.query(query, [auditId]);
  return res.rows[0] || null;
}

/**
 * Mengambil daftar event audit dalam suatu nomor blok tertentu.
 * @param {number|string|bigint} blockNumber - Nomor blok.
 * @param {object} [client=null] - Optional client instance.
 * @returns {Promise<Array<object>>}
 */
export async function getAuditEventsByBlock(blockNumber, client = null) {
  const db = client || getDbPool();
  const query = `
    SELECT
      tx_hash,
      block_number,
      block_timestamp,
      log_index,
      event_name,
      audit_id,
      user_hash,
      data_hash,
      recorded_by,
      guarantor_address,
      nonce,
      contract_version,
      batch_count,
      revocation_reason,
      raw_topics,
      created_at
    FROM public.ezsign_audit_events
    WHERE block_number = $1
    ORDER BY log_index ASC;
  `;
  const res = await db.query(query, [blockNumber]);
  return res.rows;
}
