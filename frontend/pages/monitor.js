// File: frontend/pages/monitor.js

import { useState, useEffect, useRef } from "react";
import Head from "next/head";
import Link from "next/link";
import { gql, useQuery } from "@apollo/client";
import SystemHealthBar from "../components/monitor/SystemHealthBar";
import PipelineStepper from "../components/monitor/PipelineStepper";
import ErrorInspectorDrawer from "../components/monitor/ErrorInspectorDrawer";
import CopyButton from "../components/ezsign/CopyButton";
import { formatTimeAgo, truncateHash } from "../components/ezsign/formatters";

const MONITOR_QUERY = gql`
  query MonitorDashboard($limit: Int, $status: String, $search: String) {
    systemHealth {
      besu {
        status
        blockHeight
        peerCount
        latencyMs
        error
      }
      vault {
        status
        latencyMs
        error
      }
      rabbitmq {
        status
        queueReady
        queueUnacked
        dlqCount
        latencyMs
        error
      }
      redis {
        status
        latencyMs
        error
      }
      txWorker {
        status
        lastHeartbeat
        error
      }
      middleware {
        status
        latencyMs
        error
      }
      syncLag
      syncStatus
      checkedAt
      cached
    }
    pipelineMonitor(limit: $limit, status: $status, search: $search) {
      id
      correlationId
      userHash
      clientType
      status
      targetQueue
      txHash
      blockNumber
      errorStage
      errorMessage
      queuedAt
      submittedAt
      confirmedAt
      updatedAt
      durationMs
      isStuck
    }
    pipelineSummary {
      queued
      submitted
      confirmed
      failed
      stuck
      avgDurationMs
    }
  }
`;

const POLL_INTERVAL = 4000; // 4 detik auto-polling

export default function MonitorPage() {
  const [isPaused, setIsPaused] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [updatedRowIds, setUpdatedRowIds] = useState(new Set());
  const prevRowsRef = useRef({});

  // Debounce input pencarian
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const { data, loading, error, refetch } = useQuery(MONITOR_QUERY, {
    variables: {
      limit: 50,
      status: statusFilter === "ALL" ? null : statusFilter,
      search: debouncedSearch || null,
    },
    pollInterval: isPaused ? 0 : POLL_INTERVAL,
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });

  const pipeline = data?.pipelineMonitor || [];
  const health = data?.systemHealth;
  const summary = data?.pipelineSummary;

  // Deteksi animasi baris yang diperbarui
  useEffect(() => {
    if (pipeline.length > 0) {
      const newUpdated = new Set();
      pipeline.forEach((item) => {
        const prevUpdatedAt = prevRowsRef.current[item.id];
        if (prevUpdatedAt && prevUpdatedAt !== item.updatedAt) {
          newUpdated.add(item.id);
        }
        prevRowsRef.current[item.id] = item.updatedAt;
      });

      if (newUpdated.size > 0) {
        setUpdatedRowIds(newUpdated);
        const timer = setTimeout(() => {
          setUpdatedRowIds(new Set());
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [pipeline]);

  const filterTabs = [
    {
      key: "ALL",
      label: "Semua",
      icon: "📋",
      count: summary
        ? summary.queued + summary.submitted + summary.confirmed + summary.failed
        : 0,
    },
    { key: "QUEUED", label: "Antrean", icon: "⏳", count: summary?.queued ?? 0 },
    { key: "SUBMITTED", label: "Diproses", icon: "⚙️", count: summary?.submitted ?? 0 },
    { key: "CONFIRMED", label: "Berhasil", icon: "✓", count: summary?.confirmed ?? 0 },
    { key: "FAILED", label: "Gagal", icon: "×", count: summary?.failed ?? 0 },
    { key: "STUCK", label: "Macet", icon: "⚠️", count: summary?.stuck ?? 0 },
  ];

  const getStatusBadge = (status, isStuck) => {
    if (isStuck) {
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 animate-pulse">
          <span>⚠️</span>
          <span>STUCK</span>
        </span>
      );
    }
    switch (status) {
      case "CONFIRMED":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            <span>✓</span>
            <span>CONFIRMED</span>
          </span>
        );
      case "SUBMITTED":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30">
            <span>⚙️</span>
            <span>SUBMITTED</span>
          </span>
        );
      case "QUEUED":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30">
            <span>⏳</span>
            <span>QUEUED</span>
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30">
            <span>×</span>
            <span>FAILED</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-gray-500/20 text-gray-600 dark:text-gray-400 border border-gray-500/30">
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 pb-16">
      <Head>
        <title>Sistem Monitoring Terpadu — Live Pipeline & Service Health</title>
        <meta
          name="description"
          content="Single-Pane-of-Glass monitoring untuk 6 node Besu, EzSign Worker, Vault KMS, Redis, dan Pipeline Transaksi."
        />
      </Head>

      {/* Header Bar */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm sticky top-16 z-40 backdrop-blur-md bg-white/90 dark:bg-gray-800/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          {/* Title & Live Status */}
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <span className="text-xl">⚡</span>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
                  Monitoring Terpadu
                </h1>
                {/* Live Polling Indicator */}
                {isPaused ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    <span>DIJEDA</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>LIVE (4s)</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Single-Pane-of-Glass: Hyperledger Besu × Vault × RabbitMQ × Worker
              </p>
            </div>
          </div>

          {/* Action Controls: Pause/Resume + Refresh */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsPaused(!isPaused)}
              type="button"
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                isPaused
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                  : "bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600"
              }`}
              title={isPaused ? "Lanjutkan auto-polling" : "Jeda auto-polling untuk presentasi"}
            >
              <span>{isPaused ? "▶️" : "⏸️"}</span>
              <span>{isPaused ? "Lanjutkan Polling" : "Jeda (Pause)"}</span>
            </button>

            <button
              onClick={() => refetch()}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white border border-blue-600 transition-colors shadow-sm"
              title="Perbarui data seketika"
            >
              <span>🔄</span>
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* Error Notification if backend unreachable */}
        {error && (
          <div className="p-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-base">⚠️</span>
              <span>
                <strong>Gagal memuat telemetri backend:</strong> {error.message}
              </span>
            </div>
            <button
              onClick={() => refetch()}
              className="px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Section 1: System Health Top Bar */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center space-x-1.5">
              <span>📊</span>
              <span>Status Kesehatan Layanan (6 Komponen)</span>
            </h2>
          </div>
          <SystemHealthBar health={health} summary={summary} />
        </div>

        {/* Section 2: Live Pipeline Tracker */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          {/* Tracker Header & Filters */}
          <div className="p-4 sm:p-5 border-b border-gray-200 dark:border-gray-700 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                  <span>🚀</span>
                  <span>Live Pipeline & Pelacak Kegagalan</span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  50 transaksi audit terbaru dari antrean ezsign.audit_log_cache
                </p>
              </div>

              {/* Search Bar */}
              <div className="w-full sm:w-72 relative">
                <input
                  type="text"
                  placeholder="Cari Correlation ID / Tx Hash..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-8 py-1.5 rounded-lg text-xs bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <span className="absolute left-2.5 top-2 text-gray-400 text-xs">🔍</span>
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2.5 top-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs"
                    title="Bersihkan filter"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center space-x-1 overflow-x-auto pb-1 text-xs">
              {filterTabs.map((tab) => {
                const isActive = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setStatusFilter(tab.key)}
                    type="button"
                    className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/60"
                    }`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-900/60 text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    ID Transaksi
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Alur Pipeline
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Durasi
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Tx Hash On-Chain
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Terakhir Update
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Diagnostik
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {pipeline.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <span className="text-3xl">📭</span>
                        <p className="font-medium text-sm text-gray-600 dark:text-gray-400">
                          Tidak ada data pipeline yang sesuai
                        </p>
                        <p className="text-xs text-gray-400">
                          {searchTerm
                            ? `Pencarian "${searchTerm}" tidak ditemukan.`
                            : `Belum ada transaksi dengan filter ${statusFilter}.`}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pipeline.map((entry) => {
                    const isUpdated = updatedRowIds.has(entry.id);
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => setSelectedEntry(entry)}
                        className={`cursor-pointer transition-colors duration-300 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 ${
                          isUpdated
                            ? "bg-blue-500/10 dark:bg-blue-500/20"
                            : entry.isStuck
                            ? "bg-amber-50/30 dark:bg-amber-950/10"
                            : entry.status === "FAILED"
                            ? "bg-red-50/20 dark:bg-red-950/10"
                            : ""
                        }`}
                      >
                        {/* ID Transaksi */}
                        <td className="px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                entry.clientType === "web3"
                                  ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                                  : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                              }`}
                            >
                              {entry.clientType.toUpperCase()}
                            </span>
                            <span
                              className="font-mono font-medium text-gray-900 dark:text-gray-200 hover:text-blue-600"
                              title={entry.correlationId}
                            >
                              {entry.correlationId.slice(0, 8)}...
                            </span>
                            <CopyButton text={entry.correlationId} iconOnly />
                          </div>
                        </td>

                        {/* Pipeline Stepper */}
                        <td className="px-4 py-3">
                          <PipelineStepper
                            status={entry.status}
                            isStuck={entry.isStuck}
                            errorStage={entry.errorStage}
                          />
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3">
                          {getStatusBadge(entry.status, entry.isStuck)}
                        </td>

                        {/* Durasi */}
                        <td className="px-4 py-3 font-mono text-gray-600 dark:text-gray-300">
                          {entry.durationMs
                            ? entry.durationMs > 1000
                              ? `${(entry.durationMs / 1000).toFixed(1)}s`
                              : `${entry.durationMs}ms`
                            : "-"}
                        </td>

                        {/* Tx Hash */}
                        <td className="px-4 py-3 font-mono">
                          {entry.txHash ? (
                            <div
                              className="flex items-center space-x-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Link
                                href={`/tx/${entry.txHash}`}
                                className="text-blue-600 dark:text-blue-400 hover:underline"
                                title={entry.txHash}
                              >
                                {truncateHash(entry.txHash, 6, 6)}
                              </Link>
                              <CopyButton text={entry.txHash} iconOnly />
                            </div>
                          ) : (
                            <span className="text-gray-400 italic">-</span>
                          )}
                        </td>

                        {/* Terakhir Update */}
                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400 font-mono">
                          {formatTimeAgo(entry.updatedAt)}
                        </td>

                        {/* Diagnostik Button */}
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEntry(entry);
                            }}
                            className={`p-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              entry.status === "FAILED" || entry.isStuck
                                ? "bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20"
                                : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                            }`}
                            title="Buka Diagnostik Pipeline"
                          >
                            <span>🔍 Detail</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Drawer Inspector */}
      <ErrorInspectorDrawer
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}
