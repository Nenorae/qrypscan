import { gql } from "graphql-tag";

export default gql`
  type ServiceHealth {
    status: String!
    latencyMs: Int
    error: String
    blockHeight: String
    peerCount: Int
    lastHeartbeat: String
    queueReady: Int
    queueUnacked: Int
    dlqCount: Int
  }

  type WalletNonce {
    address: String!
    redisNonce: Int!
  }

  type SystemHealth {
    besu: ServiceHealth!
    vault: ServiceHealth!
    rabbitmq: ServiceHealth!
    redis: ServiceHealth!
    txWorker: ServiceHealth!
    middleware: ServiceHealth!
    syncLag: Int
    syncStatus: String
    walletNonces: [WalletNonce]
    checkedAt: String!
    cached: Boolean!
  }

  type PipelineEntry {
    id: String!
    correlationId: String!
    userHash: String!
    clientType: String!
    status: String!
    targetQueue: String
    txHash: String
    blockNumber: String
    errorStage: String
    errorMessage: String
    queuedAt: String!
    submittedAt: String
    confirmedAt: String
    updatedAt: String!
    durationMs: Int
    isStuck: Boolean!
  }

  type PipelineSummary {
    queued: Int!
    submitted: Int!
    confirmed: Int!
    failed: Int!
    stuck: Int!
    avgDurationMs: Int
  }

  extend type Query {
    systemHealth: SystemHealth!
    pipelineMonitor(
      limit: Int = 50
      offset: Int = 0
      status: String
      search: String
    ): [PipelineEntry]!
    pipelineSummary: PipelineSummary!
  }
`;
