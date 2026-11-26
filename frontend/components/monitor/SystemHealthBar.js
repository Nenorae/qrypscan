// File: frontend/components/monitor/SystemHealthBar.js

import { formatTimeAgo } from "../ezsign/formatters";

export default function SystemHealthBar({ health, summary }) {
  if (!health) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 animate-pulse">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-28 bg-gray-200 dark:bg-gray-800 rounded-xl" />
        ))}
      </div>
    );
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'UP':
      case 'SYNCED':
        return {
          bg: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-500/30',
          dot: 'bg-emerald-500',
          label: status,
        };
      case 'DEGRADED':
      case 'LAGGING':
      case 'STALE':
        return {
          bg: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-500/30',
          dot: 'bg-amber-500 animate-pulse',
          label: status,
        };
      case 'DOWN':
      default:
        return {
          bg: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-300 dark:border-red-500/30',
          dot: 'bg-red-500',
          label: status || 'DOWN',
        };
    }
  };

  const getCardBorder = (status) => {
    if (status === 'UP' || status === 'SYNCED') {
      return 'border-gray-200 dark:border-gray-700 hover:border-emerald-500/40';
    }
    if (status === 'DEGRADED' || status === 'LAGGING' || status === 'STALE') {
      return 'border-amber-300 dark:border-amber-600/50 bg-amber-50/20 dark:bg-amber-950/10';
    }
    return 'border-red-400 dark:border-red-600/50 bg-red-50/30 dark:bg-red-950/20';
  };

  const services = [
    {
      id: 'besu',
      title: '⛓️ Besu RPC',
      status: health.besu?.status || 'DOWN',
      mainValue: health.besu?.status === 'UP' && health.besu?.blockHeight ? `#${health.besu.blockHeight}` : health.besu?.status || 'DOWN',
      mainLabel: health.besu?.status === 'UP' ? 'Block Height' : 'Status',
      subInfo: health.besu?.status === 'UP'
        ? `${health.besu.peerCount ?? 0} peers • ${health.besu.latencyMs ?? 0}ms`
        : (health.besu?.error || 'Koneksi RPC terputus'),
      isError: health.besu?.status !== 'UP',
    },
    {
      id: 'vault',
      title: '🔐 Vault KMS',
      status: health.vault?.status || 'DOWN',
      mainValue: health.vault?.status === 'UP' ? 'UNSEALED' : health.vault?.status || 'DOWN',
      mainLabel: 'Status KMS',
      subInfo: health.vault?.status === 'UP'
        ? `Latensi: ${health.vault.latencyMs ?? 0}ms`
        : (health.vault?.error || 'Vault terkunci / mati'),
      isError: health.vault?.status !== 'UP',
    },
    {
      id: 'rabbitmq',
      title: '📨 RabbitMQ',
      status: health.rabbitmq?.status || 'DOWN',
      mainValue: `${health.rabbitmq?.queueReady ?? 0} ready`,
      mainLabel: 'Antrean Pesan',
      subInfo: `${health.rabbitmq?.queueUnacked ?? 0} unack • ${health.rabbitmq?.dlqCount ?? 0} DLQ`,
      isError: health.rabbitmq?.status !== 'UP' || (health.rabbitmq?.dlqCount ?? 0) > 0 || (health.rabbitmq?.queueReady ?? 0) > 20,
      highlightBadge: (health.rabbitmq?.dlqCount ?? 0) > 0 ? 'DLQ Alert' : (health.rabbitmq?.queueReady ?? 0) > 20 ? 'Antrean Padat' : null,
    },
    {
      id: 'redis',
      title: '💾 Redis Nonce',
      status: health.redis?.status || 'DOWN',
      mainValue: health.redis?.status === 'UP' ? 'ONLINE' : 'OFFLINE',
      mainLabel: 'Cache State',
      subInfo: health.redis?.status === 'UP'
        ? `Latensi: ${health.redis.latencyMs ?? 0}ms`
        : (health.redis?.error || 'Koneksi Redis terputus'),
      isError: health.redis?.status !== 'UP',
    },
    {
      id: 'txWorker',
      title: '⚙️ TX-Worker',
      status: health.txWorker?.status || 'DOWN',
      mainValue: health.txWorker?.status === 'UP' ? 'ACTIVE' : health.txWorker?.status || 'DOWN',
      mainLabel: 'Status Worker',
      subInfo: health.txWorker?.lastHeartbeat
        ? `Detak: ${formatTimeAgo(health.txWorker.lastHeartbeat)}`
        : (health.txWorker?.error || 'Tidak ada detak jantung'),
      isError: health.txWorker?.status !== 'UP',
    },
    {
      id: 'middleware',
      title: '🌐 Middleware',
      status: health.middleware?.status || 'DOWN',
      mainValue: health.middleware?.status === 'UP' ? 'ONLINE' : 'DOWN',
      mainLabel: 'Fastify API',
      subInfo: health.middleware?.status === 'UP'
        ? `Latensi: ${health.middleware.latencyMs ?? 0}ms`
        : (health.middleware?.error || 'Koneksi API gagal'),
      isError: health.middleware?.status !== 'UP',
    },
  ];

  const syncBadge = getStatusBadge(health.syncStatus);

  return (
    <div className="space-y-3">
      {/* 6 Service Health Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {services.map((svc) => {
          const badge = getStatusBadge(svc.status);
          const borderClass = getCardBorder(svc.status);

          return (
            <div
              key={svc.id}
              className={`rounded-xl p-3.5 bg-white dark:bg-gray-800 border shadow-sm transition-all duration-200 flex flex-col justify-between ${borderClass}`}
            >
              {/* Header: Title + Status Badge */}
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 truncate">
                  {svc.title}
                </span>
                <span
                  className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.bg}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                  <span>{badge.label}</span>
                </span>
              </div>

              {/* Main Metric */}
              <div className="my-1">
                <div
                  className={`text-lg sm:text-xl font-extrabold tracking-tight truncate ${
                    svc.isError
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-gray-900 dark:text-white'
                  }`}
                >
                  {svc.mainValue}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500 font-medium">
                  {svc.mainLabel}
                </div>
              </div>

              {/* Sub Info */}
              <div
                className={`text-[11px] truncate mt-1 pt-1.5 border-t border-gray-100 dark:border-gray-700/60 font-mono ${
                  svc.isError
                    ? 'text-red-500 dark:text-red-400 font-medium'
                    : 'text-gray-500 dark:text-gray-400'
                }`}
                title={svc.subInfo}
              >
                {svc.subInfo}
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary Ribbon */}
      <div className="bg-white dark:bg-gray-800 rounded-xl px-4 py-3 border border-gray-200 dark:border-gray-700 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Left: Sync Lag & Pipeline 24h */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          {/* Sync Lag */}
          <div className="flex items-center space-x-2">
            <span className="text-gray-500 dark:text-gray-400 font-medium">Sync Lag:</span>
            <span
              className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${syncBadge.bg}`}
            >
              <span>{health.syncLag !== null && health.syncLag !== undefined ? `${health.syncLag} blok` : 'N/A'}</span>
              <span>[{health.syncStatus || 'UNKNOWN'}]</span>
            </span>
          </div>

          <div className="hidden sm:block h-4 w-px bg-gray-200 dark:bg-gray-700" />

          {/* Pipeline 24h Totals */}
          {summary && (
            <div className="flex items-center space-x-3 text-gray-700 dark:text-gray-300">
              <span className="text-gray-400 dark:text-gray-500 font-medium">Pipeline 24h:</span>
              <span className="inline-flex items-center space-x-1" title="Konfirmasi On-Chain">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-bold">{summary.confirmed}</span>
                <span className="text-gray-500 dark:text-gray-400">sukses</span>
              </span>
              <span className="inline-flex items-center space-x-1" title="Dalam Antrean / Proses Eksekusi">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="font-bold">{summary.queued + summary.submitted}</span>
                <span className="text-gray-500 dark:text-gray-400">aktif</span>
              </span>
              <span className="inline-flex items-center space-x-1" title="Transaksi Gagal">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <span className="font-bold">{summary.failed}</span>
                <span className="text-gray-500 dark:text-gray-400">gagal</span>
              </span>
              {summary.stuck > 0 && (
                <span className="inline-flex items-center space-x-1 text-amber-600 dark:text-amber-400 font-semibold" title="Transaksi Tertahan / Macet">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <span>{summary.stuck} stuck</span>
                </span>
              )}
            </div>
          )}

          <div className="hidden sm:block h-4 w-px bg-gray-200 dark:bg-gray-700" />

          {/* Avg E2E */}
          {summary && (
            <div className="text-gray-600 dark:text-gray-400">
              <span>Avg E2E: </span>
              <span className="font-bold text-gray-900 dark:text-white font-mono">
                {summary.avgDurationMs ? `${summary.avgDurationMs}ms` : '-'}
              </span>
            </div>
          )}
        </div>

        {/* Right: Probe Telemetry Metadata */}
        <div className="flex items-center space-x-2 text-[11px] text-gray-400 dark:text-gray-500 ml-auto">
          {health.cached ? (
            <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 font-medium">
              ⚡ Cache (4s)
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
              🔄 Probe Riil
            </span>
          )}
          <span>Diperiksa {formatTimeAgo(health.checkedAt)}</span>
        </div>
      </div>
    </div>
  );
}
