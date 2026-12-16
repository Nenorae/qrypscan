// File: frontend/pages/audits.js
import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { gql, useQuery } from "@apollo/client";
import SearchBar from "../components/SearchBar";
import EventBadge from "../components/ezsign/EventBadge";
import CopyButton from "../components/ezsign/CopyButton";
import { formatTimeAgo, formatDateFull, truncateHash } from "../components/ezsign/formatters";

const GET_AUDITS_DATA = gql`
  query GetAuditsData($limit: Int!, $offset: Int!) {
    auditStats {
      totalAudits
      confirmedAudits
      queuedAudits
      totalUniqueUsers
      verifications24h
    }
    latestAuditEvents(limit: $limit, offset: $offset) {
      txHash
      blockNumber
      blockTimestamp
      logIndex
      eventName
      auditId
      userHash
      dataHash
      recordedBy
      guarantorAddress
    }
  }
`;

const PAGE_SIZE = 15;
const EZSIGN_PROXY = process.env.NEXT_PUBLIC_EZSIGN_PROXY_ADDRESS || "0x2E1f232a9439C3D459FcEca0BeEf13acc8259Dd8";
const AUDIT_LEDGER = process.env.NEXT_PUBLIC_AUDIT_RECORD_LEDGER_ADDRESS || "0x9a3DBCa554e9f6b9257aAa24010DA8377C57c17e";

export default function AuditsPage() {
  const [page, setPage] = useState(0);

  const { data, loading, error, refetch } = useQuery(GET_AUDITS_DATA, {
    variables: {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    pollInterval: 5000,
  });

  const stats = data?.auditStats || {
    totalAudits: 0,
    confirmedAudits: 0,
    queuedAudits: 0,
    totalUniqueUsers: 0,
    verifications24h: 0,
  };

  const events = data?.latestAuditEvents || [];
  const totalPipeline = (stats.confirmedAudits || 0) + (stats.queuedAudits || 0);
  const rawConfirmationRate =
    totalPipeline > 0
      ? (stats.confirmedAudits / totalPipeline) * 100
      : stats.totalAudits > 0
      ? 100
      : 0;
  const confirmationRate = Number.isInteger(rawConfirmationRate)
    ? `${rawConfirmationRate}%`
    : `${rawConfirmationRate.toFixed(1)}%`;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 pb-16">
      <Head>
        <title>EzSign Audit Explorer — Portal Verifikasi & Bukti Digital Publik</title>
        <meta
          name="description"
          content="Verifikasi keaslian dokumen, identitas pseudonim, dan jejak waktu digital pada konsensus Hyperledger Besu."
        />
      </Head>

      {/* Hero Section */}
      <div className="bg-gradient-to-b from-blue-900/20 via-blue-900/5 to-transparent border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12">
          <div className="text-center max-w-3xl mx-auto mb-8">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-semibold uppercase tracking-wider mb-4">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
              <span>Hyperledger Besu On-Chain Audit Trail</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              EzSign On-Chain Audit Explorer
            </h1>
            <p className="mt-4 text-base sm:text-lg text-gray-600 dark:text-gray-300">
              Verifikasi keaslian dokumen, identitas pseudonim, dan jejak waktu digital pada konsensus Hyperledger Besu.
            </p>
          </div>

          {/* Dedicated Audit Search Bar */}
          <div className="max-w-3xl mx-auto">
            <SearchBar
              defaultCategory="audit"
              placeholder="Masukkan Audit ID (0x...), User Hash (0x...), atau UUID Correlation ID..."
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-8">
        {/* KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Audits */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Total Audits Recorded
                </p>
                <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-2">
                  {stats.totalAudits.toLocaleString("id-ID")}
                </p>
              </div>
              <div className="p-3 bg-blue-50 dark:bg-blue-500/10 rounded-xl text-blue-600 dark:text-blue-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400 flex items-center space-x-1">
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">✓ Immuted on-chain</span>
              <span>QBFT Besu</span>
            </p>
          </div>

          {/* Card 2: 24h Verifications */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  24h Verifications
                </p>
                <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-2">
                  {(stats.verifications24h ?? stats.totalAudits).toLocaleString("id-ID")}
                </p>
              </div>
              <div className="p-3 bg-purple-50 dark:bg-purple-500/10 rounded-xl text-purple-600 dark:text-purple-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              Transaksi audit tercatat 24 jam terakhir
            </p>
          </div>

          {/* Card 3: Confirmation Rate */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Confirmation Rate
                </p>
                <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">
                  {confirmationRate}
                </p>
              </div>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              {(stats.confirmedAudits || 0).toLocaleString("id-ID")} confirmed / {(stats.queuedAudits || 0).toLocaleString("id-ID")} queued · {stats.totalUniqueUsers} Identitas Pseudonim Aktif
            </p>
          </div>

          {/* Card 4: Active Contracts */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
              Active Smart Contracts
            </p>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-gray-500 dark:text-gray-400 block font-medium">EzSignLoggingProxy:</span>
                <div className="flex items-center space-x-1 font-mono">
                  <Link
                    href={`/contract/${EZSIGN_PROXY}`}
                    className="text-blue-600 dark:text-blue-400 hover:underline truncate"
                  >
                    {truncateHash(EZSIGN_PROXY, 8, 6)}
                  </Link>
                  <CopyButton text={EZSIGN_PROXY} iconOnly />
                </div>
              </div>
              <div>
                <span className="text-gray-500 dark:text-gray-400 block font-medium">AuditRecordLedger:</span>
                <div className="flex items-center space-x-1 font-mono">
                  <Link
                    href={`/contract/${AUDIT_LEDGER}`}
                    className="text-blue-600 dark:text-blue-400 hover:underline truncate"
                  >
                    {truncateHash(AUDIT_LEDGER, 8, 6)}
                  </Link>
                  <CopyButton text={AUDIT_LEDGER} iconOnly />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Audit Events Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>🛡️</span>
                <span>Tabel Peristiwa Audit On-Chain (Recent Audit Events)</span>
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Daftar rekaman bukti integritas dokumen yang ditambang ke dalam konsensus blok Besu.
              </p>
            </div>
            <button
              onClick={() => refetch()}
              className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors flex items-center space-x-1"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Segarkan</span>
            </button>
          </div>

          {loading && !data ? (
            <div className="p-12 text-center text-gray-500 dark:text-gray-400">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-3"></div>
              <p>Memuat rekaman audit dari database blockchain...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center text-red-600 dark:text-red-400">
              <p className="font-semibold">Gagal memuat data audit:</p>
              <p className="text-sm mt-1">{error.message}</p>
            </div>
          ) : events.length === 0 ? (
            <div className="p-12 text-center text-gray-500 dark:text-gray-400">
              Belum ada peristiwa audit yang tercatat di jaringan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/60 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Audit ID</th>
                    <th scope="col" className="px-6 py-3.5">Tipe Event</th>
                    <th scope="col" className="px-6 py-3.5">User Hash (Pseudonim)</th>
                    <th scope="col" className="px-6 py-3.5">Nomor Blok</th>
                    <th scope="col" className="px-6 py-3.5">Transaksi</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Waktu On-Chain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {events.map((evt, idx) => (
                    <tr
                      key={`${evt.txHash}-${evt.logIndex}-${idx}`}
                      className="hover:bg-gray-50/80 dark:hover:bg-gray-750/50 transition-colors"
                    >
                      {/* Audit ID */}
                      <td className="px-6 py-4 font-mono text-xs font-medium">
                        {evt.auditId ? (
                          <div className="flex items-center space-x-1.5">
                            <Link
                              href={`/audit/${evt.auditId}`}
                              className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                              title={evt.auditId}
                            >
                              {truncateHash(evt.auditId, 10, 10)}
                            </Link>
                            <CopyButton text={evt.auditId} iconOnly />
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">N/A</span>
                        )}
                      </td>

                      {/* Event Type */}
                      <td className="px-6 py-4">
                        <EventBadge eventName={evt.eventName} />
                      </td>

                      {/* User Hash */}
                      <td className="px-6 py-4 font-mono text-xs">
                        {evt.userHash ? (
                          <div className="flex items-center space-x-1.5">
                            <Link
                              href={`/audit/user/${evt.userHash}`}
                              className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                              title={`Lihat seluruh audit untuk identitas ini: ${evt.userHash}`}
                            >
                              {truncateHash(evt.userHash, 8, 8)}
                            </Link>
                            <CopyButton text={evt.userHash} iconOnly />
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">-</span>
                        )}
                      </td>

                      {/* Block Number */}
                      <td className="px-6 py-4 font-mono text-xs">
                        <Link
                          href={`/block/${evt.blockNumber}`}
                          className="text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          #{evt.blockNumber}
                        </Link>
                      </td>

                      {/* Tx Hash */}
                      <td className="px-6 py-4 font-mono text-xs">
                        <div className="flex items-center space-x-1.5">
                          <Link
                            href={`/tx/${evt.txHash}`}
                            className="text-blue-600 dark:text-blue-400 hover:underline"
                            title={evt.txHash}
                          >
                            {truncateHash(evt.txHash, 8, 6)}
                          </Link>
                          <CopyButton text={evt.txHash} iconOnly />
                        </div>
                      </td>

                      {/* Timestamp */}
                      <td className="px-6 py-4 text-xs text-right text-gray-500 dark:text-gray-400">
                        <span
                          title={formatDateFull(evt.blockTimestamp)}
                          className="cursor-help underline decoration-dotted decoration-gray-400"
                        >
                          {formatTimeAgo(evt.blockTimestamp)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 flex items-center justify-between">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Menampilkan halaman <span className="font-semibold text-gray-700 dark:text-gray-200">{page + 1}</span>
            </p>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                &larr; Sebelumnya
              </button>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={events.length < PAGE_SIZE}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Berikutnya &rarr;
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
