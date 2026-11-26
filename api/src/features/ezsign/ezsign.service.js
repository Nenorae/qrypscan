// File: src/features/ezsign/ezsign.service.js
import db from "../../core/db.js";

/**
 * Mengambil satu event audit berdasarkan auditId (bytes32 hex).
 * @param {string} auditId
 * @returns {Promise<object|null>}
 */
export const getAuditEventByAuditId = async (auditId) => {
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
  const { rows } = await db.query(query, [auditId]);
  return rows[0] || null;
};

/**
 * Mengambil daftar event audit berdasarkan userHash pseudonim.
 * @param {string} userHash
 * @param {number} limit
 * @param {number} offset
 * @returns {Promise<Array<object>>}
 */
export const getAuditEventsByUserHash = async (userHash, limit = 50, offset = 0) => {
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
  const { rows } = await db.query(query, [userHash, limit, offset]);
  return rows;
};

/**
 * Mengambil daftar event audit pada nomor blok tertentu.
 * @param {number} blockNumber
 * @returns {Promise<Array<object>>}
 */
export const getAuditEventsByBlock = async (blockNumber) => {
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
  const { rows } = await db.query(query, [blockNumber]);
  return rows;
};

/**
 * Mengambil status antrean cache berdasarkan correlationId.
 * @param {string} correlationId
 * @returns {Promise<object|null>}
 */
export const getAuditCacheByCorrelationId = async (correlationId) => {
  const query = `
    SELECT
      id,
      user_hash,
      correlation_id,
      status,
      client_type,
      target_queue,
      tx_hash,
      block_number,
      error_message,
      queued_at,
      submitted_at,
      confirmed_at,
      expires_at
    FROM ezsign.audit_log_cache
    WHERE correlation_id = $1;
  `;
  const { rows } = await db.query(query, [correlationId]);
  return rows[0] || null;
};

/**
 * Mengambil status antrean cache berdasarkan userHash.
 * @param {string} userHash
 * @param {number} limit
 * @param {number} offset
 * @returns {Promise<Array<object>>}
 */
export const getAuditCacheByUser = async (userHash, limit = 50, offset = 0) => {
  const query = `
    SELECT
      id,
      user_hash,
      correlation_id,
      status,
      client_type,
      target_queue,
      tx_hash,
      block_number,
      error_message,
      queued_at,
      submitted_at,
      confirmed_at,
      expires_at
    FROM ezsign.audit_log_cache
    WHERE user_hash = $1
    ORDER BY queued_at DESC
    LIMIT $2 OFFSET $3;
  `;
  const { rows } = await db.query(query, [userHash, limit, offset]);
  return rows;
};

/**
 * Mengambil daftar event audit terbaru dengan paginasi.
 * @param {number} limit
 * @param {number} offset
 * @returns {Promise<Array<object>>}
 */
export const getLatestAuditEvents = async (limit = 20, offset = 0) => {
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
    ORDER BY block_timestamp DESC, log_index DESC
    LIMIT $1 OFFSET $2;
  `;
  const { rows } = await db.query(query, [limit, offset]);
  return rows;
};

/**
 * Mengambil daftar event audit berdasarkan tx_hash.
 * @param {string} txHash
 * @returns {Promise<Array<object>>}
 */
export const getAuditEventsByTxHash = async (txHash) => {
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
    WHERE tx_hash = $1
    ORDER BY log_index ASC;
  `;
  const { rows } = await db.query(query, [txHash]);
  return rows;
};

/**
 * Mengambil status antrean cache berdasarkan tx_hash.
 * @param {string} txHash
 * @returns {Promise<object|null>}
 */
export const getAuditCacheByTxHash = async (txHash) => {
  const query = `
    SELECT
      id,
      user_hash,
      correlation_id,
      status,
      client_type,
      target_queue,
      tx_hash,
      block_number,
      error_message,
      queued_at,
      submitted_at,
      confirmed_at,
      expires_at
    FROM ezsign.audit_log_cache
    WHERE tx_hash = $1
    LIMIT 1;
  `;
  const { rows } = await db.query(query, [txHash]);
  return rows[0] || null;
};

/**
 * Mengambil ringkasan statistik audit EzSign.
 * @returns {Promise<object>}
 */
export const getAuditStats = async () => {
  const queryTotal = `SELECT count(*) as total FROM public.ezsign_audit_events;`;
  const queryUsers = `SELECT count(DISTINCT user_hash) as unique_users FROM public.ezsign_audit_events WHERE user_hash IS NOT NULL;`;
  const queryCache = `
    SELECT
      count(*) FILTER (WHERE status = 'CONFIRMED') as confirmed_count,
      count(*) FILTER (WHERE status = 'QUEUED') as queued_count
    FROM ezsign.audit_log_cache;
  `;
  const query24h = `SELECT count(*) as count_24h FROM public.ezsign_audit_events WHERE block_timestamp >= NOW() - INTERVAL '24 HOURS';`;

  const [totalRes, usersRes, cacheRes, res24h] = await Promise.all([
    db.query(queryTotal),
    db.query(queryUsers),
    db.query(queryCache),
    db.query(query24h),
  ]);

  const totalAudits = parseInt(totalRes.rows[0]?.total || "0", 10);
  const totalUniqueUsers = parseInt(usersRes.rows[0]?.unique_users || "0", 10);
  const confirmedAudits = parseInt(cacheRes.rows[0]?.confirmed_count || "0", 10);
  const queuedAudits = parseInt(cacheRes.rows[0]?.queued_count || "0", 10);
  const verifications24h = parseInt(res24h.rows[0]?.count_24h || "0", 10);

  return {
    totalAudits,
    confirmedAudits,
    queuedAudits,
    totalUniqueUsers,
    verifications24h,
  };
};
