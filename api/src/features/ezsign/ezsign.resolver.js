// File: src/features/ezsign/ezsign.resolver.js
import * as ezsignService from "./ezsign.service.js";

export const resolvers = {
  Query: {
    async auditEvent(_, { auditId }) {
      if (!auditId) throw new Error("Parameter auditId wajib disertakan");
      return ezsignService.getAuditEventByAuditId(auditId);
    },

    async auditEventsByUser(_, { userHash, limit = 50, offset = 0 }) {
      if (!userHash) throw new Error("Parameter userHash wajib disertakan");
      return ezsignService.getAuditEventsByUserHash(userHash, limit, offset);
    },

    async auditEventsByBlock(_, { blockNumber }) {
      if (blockNumber === undefined || blockNumber === null) {
        throw new Error("Parameter blockNumber wajib disertakan");
      }
      return ezsignService.getAuditEventsByBlock(blockNumber);
    },

    async auditCacheByCorrelationId(_, { correlationId }) {
      if (!correlationId) throw new Error("Parameter correlationId wajib disertakan");
      return ezsignService.getAuditCacheByCorrelationId(correlationId);
    },

    async auditCacheByUser(_, { userHash, limit = 50, offset = 0 }) {
      if (!userHash) throw new Error("Parameter userHash wajib disertakan");
      return ezsignService.getAuditCacheByUser(userHash, limit, offset);
    },

    async latestAuditEvents(_, { limit = 20, offset = 0 }) {
      return ezsignService.getLatestAuditEvents(limit, offset);
    },

    async auditEventsByTx(_, { txHash }) {
      if (!txHash) throw new Error("Parameter txHash wajib disertakan");
      return ezsignService.getAuditEventsByTxHash(txHash);
    },

    async auditCacheByTxHash(_, { txHash }) {
      if (!txHash) throw new Error("Parameter txHash wajib disertakan");
      return ezsignService.getAuditCacheByTxHash(txHash);
    },

    async auditStats() {
      return ezsignService.getAuditStats();
    },
  },

  EzSignAuditEvent: {
    txHash: (parent) => parent.tx_hash,
    blockNumber: (parent) => (parent.block_number != null ? parent.block_number.toString() : null),
    blockTimestamp: (parent) =>
      parent.block_timestamp instanceof Date ? parent.block_timestamp.toISOString() : parent.block_timestamp,
    logIndex: (parent) => parent.log_index,
    eventName: (parent) => parent.event_name,
    auditId: (parent) => parent.audit_id,
    userHash: (parent) => parent.user_hash,
    dataHash: (parent) => parent.data_hash,
    recordedBy: (parent) => parent.recorded_by,
    guarantorAddress: (parent) => parent.guarantor_address,
    nonce: (parent) => (parent.nonce != null ? parent.nonce.toString() : null),
    contractVersion: (parent) => parent.contract_version,
    batchCount: (parent) => parent.batch_count,
    revocationReason: (parent) => parent.revocation_reason,
    rawTopics: (parent) => parent.raw_topics,
    createdAt: (parent) =>
      parent.created_at instanceof Date ? parent.created_at.toISOString() : parent.created_at,
  },

  EzSignAuditCache: {
    id: (parent) => (parent.id != null ? parent.id.toString() : null),
    userHash: (parent) => parent.user_hash,
    correlationId: (parent) => parent.correlation_id,
    status: (parent) => parent.status,
    clientType: (parent) => parent.client_type,
    targetQueue: (parent) => parent.target_queue,
    txHash: (parent) => parent.tx_hash,
    blockNumber: (parent) => (parent.block_number != null ? parent.block_number.toString() : null),
    errorMessage: (parent) => parent.error_message,
    queuedAt: (parent) =>
      parent.queued_at instanceof Date ? parent.queued_at.toISOString() : parent.queued_at,
    submittedAt: (parent) =>
      parent.submitted_at instanceof Date ? parent.submitted_at.toISOString() : parent.submitted_at,
    confirmedAt: (parent) =>
      parent.confirmed_at instanceof Date ? parent.confirmed_at.toISOString() : parent.confirmed_at,
    expiresAt: (parent) =>
      parent.expires_at instanceof Date ? parent.expires_at.toISOString() : parent.expires_at,
  },
};

export default resolvers;
