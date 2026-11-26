// File: src/features/ezsign/ezsign.schema.js
import { gql } from "graphql-tag";

export default gql`
  # Tipe data untuk sebuah Audit Event on-chain smart contract EzSign
  type EzSignAuditEvent {
    txHash: String!
    blockNumber: String!
    blockTimestamp: String!
    logIndex: Int!
    eventName: String!
    auditId: String
    userHash: String
    dataHash: String
    recordedBy: String
    guarantorAddress: String
    nonce: String
    contractVersion: String
    batchCount: Int
    revocationReason: String
    rawTopics: [String]
    createdAt: String
  }

  # Tipe data status antrean asinkron EzSign
  type EzSignAuditCache {
    id: String!
    userHash: String!
    correlationId: String!
    status: String!
    clientType: String!
    targetQueue: String
    txHash: String
    blockNumber: String
    errorMessage: String
    queuedAt: String
    submittedAt: String
    confirmedAt: String
    expiresAt: String
  }

  # Tipe data ringkasan statistik audit EzSign
  type EzSignAuditStats {
    totalAudits: Int!
    confirmedAudits: Int!
    queuedAudits: Int!
    totalUniqueUsers: Int!
    verifications24h: Int
  }

  # Ekstensi Query utama
  extend type Query {
    # Meminta satu event audit spesifik berdasarkan auditId (bytes32 hex)
    auditEvent(auditId: String!): EzSignAuditEvent

    # Meminta riwayat audit events milik seorang pengguna berdasarkan userHash (pseudonim)
    auditEventsByUser(userHash: String!, limit: Int, offset: Int): [EzSignAuditEvent]

    # Meminta semua audit events yang tercatat di dalam suatu nomor blok
    auditEventsByBlock(blockNumber: Int!): [EzSignAuditEvent]

    # Meminta daftar audit events terbaru dengan pagination
    latestAuditEvents(limit: Int, offset: Int): [EzSignAuditEvent]

    # Meminta event audit berdasarkan transaction hash
    auditEventsByTx(txHash: String!): [EzSignAuditEvent]

    # Meminta status antrean cache berdasarkan correlationId (idempoten)
    auditCacheByCorrelationId(correlationId: String!): EzSignAuditCache

    # Meminta status antrean cache berdasarkan transaction hash
    auditCacheByTxHash(txHash: String!): EzSignAuditCache

    # Meminta riwayat status antrean cache milik pengguna berdasarkan userHash
    auditCacheByUser(userHash: String!, limit: Int, offset: Int): [EzSignAuditCache]

    # Meminta ringkasan statistik audit EzSign
    auditStats: EzSignAuditStats
  }
`;
