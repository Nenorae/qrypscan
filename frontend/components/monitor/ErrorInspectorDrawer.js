// File: frontend/components/monitor/ErrorInspectorDrawer.js

import { useEffect } from "react";
import Link from "next/link";
import CopyButton from "../ezsign/CopyButton";
import PipelineStepper from "./PipelineStepper";
import { formatTimeAgo, formatDateFull } from "../ezsign/formatters";

const ERROR_STAGE_HINTS = {
  MIDDLEWARE_DB_WRITE: {
    title: "Gagal Tulis Basis Data (PostgreSQL)",
    action: "Periksa koneksi PostgreSQL dan status container database.",
    command: "docker exec -it qrypscan_db_container pg_isready -U postgres",
  },
  MIDDLEWARE_RMQ_PUBLISH: {
    title: "Gagal Terbit ke RabbitMQ Broker",
    action: "Periksa ketersediaan broker RabbitMQ dan status port AMQP 5672.",
    command: "systemctl status rabbitmq-server || docker ps | grep rabbit",
  },
  WORKER_REDIS_NONCE: {
    title: "Gagal Sinkronisasi Nonce di Redis",
    action: "Periksa memori Redis dan konsistensi kunci hash nonces dompet worker.",
    command: "redis-cli HGETALL ezsign:wallet_nonces",
  },
  WORKER_VAULT_SIGN: {
    title: "Gagal Tanda Tangan Transaksi KMS (HashiCorp Vault)",
    action: "Periksa status unseal HashiCorp Vault dan masa berlaku AppRole/Root token.",
    command: "curl -s ${VAULT_ADDR:-<VAULT_INTERNAL_URL>}/v1/sys/health | jq",
  },
  WORKER_BESU_RPC: {
    title: "Gagal Kirim Transaksi ke Besu RPC",
    action: "Periksa status Besu Node 5 (Port 8545), gas limit blok, atau status pool transaksi.",
    command: 'curl -s -X POST ${BESU_RPC_URL:-https://besu.nenorae.my.id} -H "Content-Type: application/json" -d \'{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}\'',
  },
  WORKER_ABI_ENCODE: {
    title: "Gagal Encoding Calldata ABI Smart Contract",
    action: "Payload audit tidak valid. Periksa integritas format userHash (bytes32 hex) dan signature pada pesan broker.",
    command: "tail -n 50 /home/ganen/qrypscan/logs/api.log",
  },
  INDEXER_SYNC_ERROR: {
    title: "Gagal Rekonsiliasi Indexer On-Chain",
    action: "Periksa koneksi WebSocket indexer ke Besu Node 5 (BESU_WS_URL) dan tabel public.blocks.",
    command: "tail -n 50 /home/ganen/qrypscan/logs/indexer.log",
  },
};

export default function ErrorInspectorDrawer({ entry, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (entry) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [entry, onClose]);

  if (!entry) return null;

  const stageHint = entry.errorStage ? ERROR_STAGE_HINTS[entry.errorStage] : null;

  const getStatusBadge = (status, isStuck) => {
    if (isStuck) {
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse">
          <span>⚠️</span>
          <span>MACET (STUCK)</span>
        </span>
      );
    }
    switch (status) {
      case "CONFIRMED":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            <span>✓</span>
            <span>CONFIRMED</span>
          </span>
        );
      case "SUBMITTED":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
            <span>⚙️</span>
            <span>SUBMITTED</span>
          </span>
        );
      case "QUEUED":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30">
            <span>⏳</span>
            <span>QUEUED</span>
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30">
            <span>×</span>
            <span>FAILED</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-500/20 text-gray-600 dark:text-gray-400 border border-gray-500/30">
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-xl bg-white dark:bg-gray-800 shadow-2xl border-l border-gray-200 dark:border-gray-700 flex flex-col">
          {/* Header */}
          <div className="px-6 py-5 bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <span className="text-xl">🔍</span>
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  Diagnostik Pipeline
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  ID Database: #{entry.id}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              title="Tutup (Esc)"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Status & Stepper Overview */}
            <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700 space-y-4">
              <div className="flex items-center justify-between">
                <div>{getStatusBadge(entry.status, entry.isStuck)}</div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Pipeline State:</span>
                  <PipelineStepper
                    status={entry.status}
                    isStuck={entry.isStuck}
                    errorStage={entry.errorStage}
                  />
                </div>
              </div>

              {/* Correlation ID */}
              <div>
                <label className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold block mb-1">
                  Correlation ID
                </label>
                <div className="flex items-center justify-between bg-white dark:bg-gray-800 p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 font-mono text-xs break-all">
                  <span className="text-gray-900 dark:text-gray-200">{entry.correlationId}</span>
                  <CopyButton text={entry.correlationId} iconOnly />
                </div>
              </div>

              {/* Client & Target Queue */}
              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-gray-400 block text-[11px]">Tipe Klien:</span>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[11px] font-bold ${
                      entry.clientType === 'web3'
                        ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                    }`}
                  >
                    {entry.clientType.toUpperCase()}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Durasi Eksekusi:</span>
                  <span className="font-mono font-bold text-gray-800 dark:text-gray-200">
                    {entry.durationMs ? `${entry.durationMs}ms` : '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* Error Diagnostics Box (Only if FAILED or STUCK) */}
            {(entry.status === 'FAILED' || entry.isStuck) && (
              <div className="rounded-xl border border-red-300 dark:border-red-500/50 bg-red-50/40 dark:bg-red-950/20 p-4 space-y-3">
                <div className="flex items-center space-x-2 text-red-600 dark:text-red-400 font-bold text-sm">
                  <span>❌</span>
                  <span>
                    Tahap Gagal: {entry.errorStage || (entry.isStuck ? 'PIPELINE_STUCK_TIMEOUT' : 'UNKNOWN')}
                  </span>
                </div>

                {/* Error Message Snippet */}
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-red-600/80 dark:text-red-400/80 font-semibold block mb-1">
                    Pesan Error Teknis
                  </label>
                  <pre className="p-3 bg-red-950/40 text-red-200 text-xs font-mono rounded-lg border border-red-500/30 whitespace-pre-wrap break-all overflow-x-auto">
                    {entry.errorMessage || (entry.isStuck ? 'Transaksi tertahan melebihi ambang batas toleransi (>30s di antrean atau >60s eksekusi submission). Kemungkinan silent failure pada TX-Worker atau koneksi RPC.' : 'Tidak ada pesan error rinci tercatat.')}
                  </pre>
                </div>

                {/* Actionable Suggestions */}
                <div className="bg-white/80 dark:bg-gray-900/80 p-3 rounded-lg border border-red-200 dark:border-red-900/50 text-xs space-y-1.5">
                  <div className="font-semibold text-gray-800 dark:text-gray-200 flex items-center space-x-1.5">
                    <span>💡</span>
                    <span>Saran Tindakan:</span>
                  </div>
                  <p className="text-gray-600 dark:text-gray-300">
                    {stageHint?.action || (entry.isStuck
                      ? 'Periksa apakah tx-worker berjalan, periksa queue RabbitMQ via management console (Port 15672), dan periksa kunci ezsign:wallet_nonces di Redis.'
                      : 'Periksa log sistem layanan terkait.')}
                  </p>
                  {(stageHint?.command || entry.isStuck) && (
                    <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                      <code>
                        {stageHint?.command || 'pkill -f "node tx-worker/src/index.js" && node tx-worker/src/index.js'}
                      </code>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Vertical Timeline */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                Jejak Waktu Pipeline (Lifecycle)
              </h3>
              <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200 dark:before:bg-gray-700">
                {/* 1. Queued */}
                <div className="relative">
                  <div className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-purple-500 ring-4 ring-white dark:ring-gray-800" />
                  <div className="text-xs font-semibold text-gray-900 dark:text-white">
                    Masuk Antrean (Queued)
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                    {formatDateFull(entry.queuedAt)} ({formatTimeAgo(entry.queuedAt)})
                  </div>
                </div>

                {/* 2. Submitted */}
                <div className="relative">
                  <div
                    className={`absolute -left-6 top-1 w-3 h-3 rounded-full ring-4 ring-white dark:ring-gray-800 ${
                      entry.submittedAt ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  />
                  <div className="text-xs font-semibold text-gray-900 dark:text-white">
                    Eksekusi Transaksi (Submitted)
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                    {entry.submittedAt
                      ? `${formatDateFull(entry.submittedAt)} (${formatTimeAgo(entry.submittedAt)})`
                      : 'Belum diproses / Menunggu worker'}
                  </div>
                </div>

                {/* 3. Confirmed */}
                <div className="relative">
                  <div
                    className={`absolute -left-6 top-1 w-3 h-3 rounded-full ring-4 ring-white dark:ring-gray-800 ${
                      entry.confirmedAt ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  />
                  <div className="text-xs font-semibold text-gray-900 dark:text-white">
                    Konsensus On-Chain (Confirmed)
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                    {entry.confirmedAt
                      ? `${formatDateFull(entry.confirmedAt)} (${formatTimeAgo(entry.confirmedAt)})`
                      : 'Belum terkonfirmasi di blok'}
                  </div>
                </div>
              </div>
            </div>

            {/* Blockchain Metadata (If available) */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Informasi Blockchain & Payload
              </h3>

              {/* User Hash */}
              <div>
                <label className="text-[11px] text-gray-500 dark:text-gray-400 block mb-1">
                  User Hash (Keccak-256)
                </label>
                <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-900/60 p-2 rounded-lg border border-gray-200 dark:border-gray-700 font-mono text-xs break-all">
                  <span className="text-gray-800 dark:text-gray-300">{entry.userHash}</span>
                  <CopyButton text={entry.userHash} iconOnly />
                </div>
              </div>

              {/* Tx Hash */}
              <div>
                <label className="text-[11px] text-gray-500 dark:text-gray-400 block mb-1">
                  Transaction Hash
                </label>
                {entry.txHash ? (
                  <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-900/60 p-2 rounded-lg border border-gray-200 dark:border-gray-700 font-mono text-xs break-all">
                    <Link
                      href={`/tx/${entry.txHash}`}
                      className="text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {entry.txHash}
                    </Link>
                    <CopyButton text={entry.txHash} iconOnly />
                  </div>
                ) : (
                  <span className="text-xs text-gray-400 italic">Belum tersedia (belum on-chain)</span>
                )}
              </div>

              {/* Block Number & Queue */}
              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div>
                  <span className="text-gray-400 block text-[11px]">Nomor Blok:</span>
                  {entry.blockNumber ? (
                    <Link
                      href={`/block/${entry.blockNumber}`}
                      className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      #{entry.blockNumber}
                    </Link>
                  ) : (
                    <span className="text-gray-400 italic">-</span>
                  )}
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">Antrean Tujuan:</span>
                  <span className="font-mono text-gray-700 dark:text-gray-300">
                    {entry.targetQueue || '-'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-gray-50 dark:bg-gray-900/60 border-t border-gray-200 dark:border-gray-700 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
