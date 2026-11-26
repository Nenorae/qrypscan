// File: src/features/monitor/monitor.service.js
import { createClient } from "redis";
import db from "../../core/db.js";
import config from "../../config/index.js";

let cachedHealth = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 4000;

/**
 * Helper fetch dengan timeout berbasis AbortController
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 2000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Probe status Besu Node 5 (JSON-RPC batch)
 */
async function probeBesu() {
  const start = Date.now();
  const rpcUrl = process.env.BESU_HTTP_URL || config.node?.rpcUrl || "http://127.0.0.1:8545";
  try {
    const res = await fetchWithTimeout(
      rpcUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([
          { jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 },
          { jsonrpc: "2.0", method: "net_peerCount", params: [], id: 2 },
        ]),
      },
      2000
    );

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      return {
        status: "DOWN",
        latencyMs,
        error: `HTTP ${res.status}: ${res.statusText}`,
        blockHeight: null,
        peerCount: null,
      };
    }

    const data = await res.json();
    if (!Array.isArray(data)) {
      if (data && data.error) {
        return {
          status: "DOWN",
          latencyMs,
          error: data.error.message || "RPC Error",
          blockHeight: null,
          peerCount: null,
        };
      }
      return {
        status: "DOWN",
        latencyMs,
        error: "Invalid batch JSON-RPC response",
        blockHeight: null,
        peerCount: null,
      };
    }

    const blockRes = data.find((d) => d.id === 1);
    const peerRes = data.find((d) => d.id === 2);

    if (!blockRes || blockRes.error) {
      return {
        status: "DOWN",
        latencyMs,
        error: blockRes?.error?.message || "eth_blockNumber error",
        blockHeight: null,
        peerCount: null,
      };
    }

    const parsedHeight = parseInt(blockRes.result, 16);
    const blockHeight = Number.isNaN(parsedHeight) ? String(blockRes.result) : parsedHeight.toString();
    const peerCount = peerRes?.result ? parseInt(peerRes.result, 16) : 0;

    return {
      status: "UP",
      latencyMs,
      blockHeight,
      peerCount: Number.isNaN(peerCount) ? 0 : peerCount,
      error: null,
    };
  } catch (err) {
    return {
      status: "DOWN",
      latencyMs: Date.now() - start,
      error: err.name === "AbortError" ? "Probe timeout (>2000ms)" : err.message,
      blockHeight: null,
      peerCount: null,
    };
  }
}

/**
 * Probe HashiCorp Vault KMS
 */
async function probeVault() {
  const start = Date.now();
  const vaultAddr = process.env.VAULT_ADDR || "http://127.0.0.1:8200";
  try {
    const res = await fetchWithTimeout(`${vaultAddr}/v1/sys/health`, { method: "GET" }, 2000);
    const latencyMs = Date.now() - start;

    if (res.status === 200) {
      return { status: "UP", latencyMs, error: null };
    }

    // HTTP 429/472/473/501/503: status degraded (sealed, standby, uninitialized)
    if ([429, 472, 473, 501, 503].includes(res.status)) {
      let desc = "Vault degraded";
      try {
        const body = await res.json();
        if (body.sealed) desc = "Vault is sealed";
        else if (!body.initialized) desc = "Vault is uninitialized";
        else if (body.standby) desc = "Vault is in standby mode";
      } catch (_) {}
      return { status: "DEGRADED", latencyMs, error: `${desc} (HTTP ${res.status})` };
    }

    return { status: "DOWN", latencyMs, error: `HTTP ${res.status}: ${res.statusText}` };
  } catch (err) {
    return {
      status: "DOWN",
      latencyMs: Date.now() - start,
      error: err.name === "AbortError" ? "Probe timeout (>2000ms)" : err.message,
    };
  }
}

/**
 * Probe RabbitMQ Management API
 */
async function probeRabbitMQ() {
  const start = Date.now();
  const mgmtUrl = process.env.RABBITMQ_MGMT_URL || "http://127.0.0.1:15672/api/queues";
  const user = process.env.RABBITMQ_USER || "guest";
  const pass = process.env.RABBITMQ_PASS || "guest";
  const authHeader = "Basic " + Buffer.from(`${user}:${pass}`).toString("base64");

  try {
    const res = await fetchWithTimeout(
      mgmtUrl,
      {
        method: "GET",
        headers: { Authorization: authHeader },
      },
      2000
    );

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      return {
        status: "DOWN",
        latencyMs,
        error: `HTTP ${res.status}: ${res.statusText}`,
        queueReady: null,
        queueUnacked: null,
        dlqCount: null,
      };
    }

    const queues = await res.json();
    if (!Array.isArray(queues)) {
      return {
        status: "DOWN",
        latencyMs,
        error: "Invalid JSON array from RabbitMQ management API",
        queueReady: null,
        queueUnacked: null,
        dlqCount: null,
      };
    }

    let queueReady = 0;
    let queueUnacked = 0;
    let dlqCount = 0;

    for (const q of queues) {
      const qName = (q.name || "").toLowerCase();
      if (qName.includes("dlx") || qName.includes("dead") || qName.includes("dlq")) {
        dlqCount += (q.messages_ready || 0) + (q.messages_unacknowledged || 0);
      } else if (
        qName.includes("web2") ||
        qName.includes("web3") ||
        qName.includes("tx_log")
      ) {
        queueReady += q.messages_ready || 0;
        queueUnacked += q.messages_unacknowledged || 0;
      }
    }

    const isDegraded = dlqCount > 0 || queueReady > 20;
    return {
      status: isDegraded ? "DEGRADED" : "UP",
      latencyMs,
      queueReady,
      queueUnacked,
      dlqCount,
      error: dlqCount > 0 ? `${dlqCount} pesan di DLQ` : queueReady > 20 ? `Antrean menumpuk (${queueReady} pesan ready)` : null,
    };
  } catch (err) {
    return {
      status: "DOWN",
      latencyMs: Date.now() - start,
      error: err.name === "AbortError" ? "Probe timeout (>2000ms)" : err.message,
      queueReady: null,
      queueUnacked: null,
      dlqCount: null,
    };
  }
}

/**
 * Probe Redis Server & TX-Worker Heartbeat
 */
async function probeRedisAndWorker() {
  const start = Date.now();
  const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";
  const client = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: false,
    },
  });

  let timeoutTimer;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutTimer = setTimeout(() => reject(new Error("Redis connection timeout (>2000ms)")), 2000);
  });

  try {
    await Promise.race([client.connect(), timeoutPromise]);
    clearTimeout(timeoutTimer);

    await client.ping();
    const redisLatency = Date.now() - start;

    // Baca heartbeat tx-worker
    const hb = await client.get("ezsign:worker:heartbeat");
    let workerStatus = "DOWN";
    let workerLastSeen = null;
    let workerError = null;

    if (hb) {
      const hbTime = new Date(hb).getTime();
      const diff = Date.now() - hbTime;
      workerStatus = diff < 20000 ? "UP" : "STALE";
      workerLastSeen = hb;
      if (workerStatus === "STALE") {
        workerError = `Worker heartbeat expired (${Math.round(diff / 1000)}s ago)`;
      }
    } else {
      workerStatus = "DOWN";
      workerError = "No worker heartbeat key found";
    }

    // Ambil nonces
    const nonces = await client.hGetAll("ezsign:wallet_nonces");
    const walletNonces = Object.entries(nonces || {}).map(([address, nonce]) => ({
      address,
      redisNonce: parseInt(nonce, 10) || 0,
    }));

    return {
      redis: {
        status: "UP",
        latencyMs: redisLatency,
        error: null,
      },
      txWorker: {
        status: workerStatus,
        lastHeartbeat: workerLastSeen,
        error: workerError,
      },
      walletNonces,
    };
  } catch (err) {
    clearTimeout(timeoutTimer);
    return {
      redis: {
        status: "DOWN",
        latencyMs: Date.now() - start,
        error: err.message,
      },
      txWorker: {
        status: "DOWN",
        lastHeartbeat: null,
        error: "Redis unreachable",
      },
      walletNonces: [],
    };
  } finally {
    clearTimeout(timeoutTimer);
    await client.disconnect().catch(() => {});
  }
}

/**
 * Probe Fastify Middleware API
 */
async function probeMiddleware() {
  const start = Date.now();
  const middlewareUrl = process.env.MIDDLEWARE_URL || "http://127.0.0.1:3000/health";
  try {
    const res = await fetchWithTimeout(middlewareUrl, { method: "GET" }, 2000);
    const latencyMs = Date.now() - start;

    if (!res.ok) {
      return { status: "DOWN", latencyMs, error: `HTTP ${res.status}: ${res.statusText}` };
    }

    const data = await res.json();
    const status = data && data.status === "UP" ? "UP" : "DEGRADED";

    return { status, latencyMs, error: null };
  } catch (err) {
    return {
      status: "DOWN",
      latencyMs: Date.now() - start,
      error: err.name === "AbortError" ? "Probe timeout (>2000ms)" : err.message,
    };
  }
}

/**
 * Probe DB Max Block Number
 */
async function probeDbMaxBlock() {
  const { rows } = await db.query("SELECT MAX(block_number) AS max_block FROM public.blocks;");
  return rows[0]?.max_block ?? 0;
}

/**
 * Ekstraksi aman hasil Promise.allSettled
 */
function extractResult(settledResult, defaultObj = {}) {
  if (settledResult && settledResult.status === "fulfilled") {
    return settledResult.value;
  }
  return {
    status: "DOWN",
    latencyMs: null,
    error: settledResult?.reason?.message || "Probe execution failed",
    ...defaultObj,
  };
}

/**
 * Query Agregasi Status Kesehatan Sistem
 */
export async function getSystemHealth() {
  const now = Date.now();
  if (cachedHealth && now - cacheTimestamp < CACHE_TTL_MS) {
    return { ...cachedHealth, cached: true };
  }

  const [besuRes, vaultRes, rabbitRes, redisRes, middlewareRes, dbBlockRes] = await Promise.allSettled([
    probeBesu(),
    probeVault(),
    probeRabbitMQ(),
    probeRedisAndWorker(),
    probeMiddleware(),
    probeDbMaxBlock(),
  ]);

  const besu = extractResult(besuRes, { blockHeight: null, peerCount: null });
  const vault = extractResult(vaultRes);
  const rabbitmq = extractResult(rabbitRes, { queueReady: null, queueUnacked: null, dlqCount: null });

  const redisAndWorker =
    redisRes.status === "fulfilled"
      ? redisRes.value
      : {
          redis: { status: "DOWN", latencyMs: null, error: redisRes.reason?.message || "Failed" },
          txWorker: { status: "DOWN", lastHeartbeat: null, error: "Redis unreachable" },
          walletNonces: [],
        };

  const middleware = extractResult(middlewareRes);

  let syncLag = null;
  let syncStatus = null;
  if (besu.status === "UP" && besu.blockHeight != null && dbBlockRes.status === "fulfilled") {
    const besuHeight = parseInt(besu.blockHeight, 10);
    const dbHeight = parseInt(dbBlockRes.value || 0, 10);
    syncLag = Math.max(0, besuHeight - dbHeight);
    syncStatus = syncLag <= 2 ? "SYNCED" : syncLag <= 10 ? "LAGGING" : "STALE";
  } else if (besu.status === "DOWN") {
    syncStatus = "UNKNOWN";
  }

  const health = {
    besu,
    vault,
    rabbitmq,
    redis: redisAndWorker.redis,
    txWorker: redisAndWorker.txWorker,
    middleware,
    syncLag,
    syncStatus,
    walletNonces: redisAndWorker.walletNonces,
    checkedAt: new Date().toISOString(),
    cached: false,
  };

  cachedHealth = health;
  cacheTimestamp = now;
  return health;
}

/**
 * Query Pipeline Monitor (Daftar Transaksi + Status STUCK & Error Visibility)
 */
export async function getPipelineEntries({ limit = 50, offset = 0, status, search } = {}) {
  const safeLimit = Math.min(Math.max(1, limit || 50), 100);
  const safeOffset = Math.max(0, offset || 0);

  const whereClauses = ["1=1"];
  const params = [];
  let idx = 1;

  if (status && status !== "ALL") {
    if (status === "STUCK") {
      whereClauses.push(`(
        (status = 'QUEUED' AND updated_at < NOW() - INTERVAL '30 seconds')
        OR (status = 'SUBMITTED' AND updated_at < NOW() - INTERVAL '60 seconds')
      )`);
    } else {
      whereClauses.push(`status = $${idx++}`);
      params.push(status.toUpperCase());
    }
  }

  if (search && search.trim()) {
    whereClauses.push(`(correlation_id ILIKE $${idx} OR tx_hash ILIKE $${idx})`);
    params.push(`%${search.trim()}%`);
    idx++;
  }

  const limitIdx = idx++;
  const offsetIdx = idx++;
  params.push(safeLimit, safeOffset);

  const query = `
    SELECT id, correlation_id, user_hash, client_type, status,
           target_queue, tx_hash, block_number,
           error_stage, error_message,
           queued_at, submitted_at, confirmed_at, updated_at
    FROM ezsign.audit_log_cache
    WHERE ${whereClauses.join(" AND ")}
    ORDER BY updated_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx};
  `;

  const { rows } = await db.query(query, params);

  return rows.map((r) => {
    const queuedTime = r.queued_at ? new Date(r.queued_at).getTime() : null;
    const endTime = r.confirmed_at || r.updated_at ? new Date(r.confirmed_at || r.updated_at).getTime() : Date.now();
    const durationMs = queuedTime ? Math.max(0, Math.round(endTime - queuedTime)) : 0;

    const age = Date.now() - new Date(r.updated_at || r.queued_at).getTime();
    const isStuck = (r.status === "QUEUED" && age > 30000) || (r.status === "SUBMITTED" && age > 60000);

    return {
      id: r.id != null ? r.id.toString() : "",
      correlationId: r.correlation_id,
      userHash: r.user_hash,
      clientType: r.client_type,
      status: r.status,
      targetQueue: r.target_queue,
      txHash: r.tx_hash,
      blockNumber: r.block_number != null ? r.block_number.toString() : null,
      errorStage: r.error_stage,
      errorMessage: r.error_message,
      queuedAt: r.queued_at instanceof Date ? r.queued_at.toISOString() : r.queued_at ? new Date(r.queued_at).toISOString() : "",
      submittedAt:
        r.submitted_at instanceof Date
          ? r.submitted_at.toISOString()
          : r.submitted_at
          ? new Date(r.submitted_at).toISOString()
          : null,
      confirmedAt:
        r.confirmed_at instanceof Date
          ? r.confirmed_at.toISOString()
          : r.confirmed_at
          ? new Date(r.confirmed_at).toISOString()
          : null,
      updatedAt:
        r.updated_at instanceof Date
          ? r.updated_at.toISOString()
          : r.updated_at
          ? new Date(r.updated_at).toISOString()
          : new Date().toISOString(),
      durationMs,
      isStuck,
    };
  });
}

/**
 * Query Pipeline Summary (Statistik agregat 24 jam)
 */
export async function getPipelineSummary() {
  const query = `
    SELECT
      COUNT(*) FILTER (WHERE status = 'QUEUED') AS queued,
      COUNT(*) FILTER (WHERE status = 'SUBMITTED') AS submitted,
      COUNT(*) FILTER (WHERE status = 'CONFIRMED') AS confirmed,
      COUNT(*) FILTER (WHERE status = 'FAILED') AS failed,
      COUNT(*) FILTER (
        WHERE (status = 'QUEUED' AND updated_at < NOW() - INTERVAL '30 seconds')
           OR (status = 'SUBMITTED' AND updated_at < NOW() - INTERVAL '60 seconds')
      ) AS stuck,
      ROUND(AVG(
        EXTRACT(EPOCH FROM (COALESCE(confirmed_at, NOW()) - queued_at)) * 1000
      ) FILTER (WHERE status = 'CONFIRMED')) AS avg_duration_ms
    FROM ezsign.audit_log_cache
    WHERE queued_at >= NOW() - INTERVAL '24 hours';
  `;

  const { rows } = await db.query(query);
  const row = rows[0] || {};

  return {
    queued: parseInt(row.queued || 0, 10),
    submitted: parseInt(row.submitted || 0, 10),
    confirmed: parseInt(row.confirmed || 0, 10),
    failed: parseInt(row.failed || 0, 10),
    stuck: parseInt(row.stuck || 0, 10),
    avgDurationMs: row.avg_duration_ms != null ? Math.round(Number(row.avg_duration_ms)) : null,
  };
}
