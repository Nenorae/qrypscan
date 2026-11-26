// File: frontend/pages/audit/user/[userHash].js
import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { gql, useQuery } from "@apollo/client";
import EventBadge from "../../../components/ezsign/EventBadge";
import CopyButton from "../../../components/ezsign/CopyButton";
import { formatTimeAgo, formatDateFull, truncateHash } from "../../../components/ezsign/formatters";

const GET_USER_AUDIT_HISTORY = gql`
  query GetUserAuditHistory($userHash: String!, $limit: Int, $offset: Int) {
    auditEventsByUser(userHash: $userHash, limit: $limit, offset: $offset) {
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
      nonce
      contractVersion
    }
    auditCacheByUser(userHash: $userHash, limit: $limit, offset: $offset) {
      id
      correlationId
      status
      clientType
      targetQueue
      txHash
      blockNumber
      queuedAt
      submittedAt
      confirmedAt
    }
  }
`;

const PAGE_SIZE = 15;

export default function UserAuditHistoryPage({ initialUserHash }) {
  const [page, setPage] = useState(0);
  const [activeTab, setActiveTab] = useState("events"); // "events" | "queue"

  const { data, loading, error, refetch } = useQuery(GET_USER_AUDIT_HISTORY, {
    variables: {
      userHash: initialUserHash,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    skip: !initialUserHash,
    pollInterval: 6000,
  });

  const events = data?.auditEventsByUser || [];
  const cacheItems = data?.auditCacheByUser || [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 pb-16">
      <Head>
        <title>Riwayat Jejak Audit: {truncateHash(initialUserHash, 8, 8)} — EzSign</title>
      </Head>

      {/* Header & User Hash Profile */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 mb-3">
            <Link href="/audits" className="hover:text-blue-600 dark:hover:text-blue-400">
              &larr; EzSign Audits
            </Link>
            <span>/</span>
            <span>Jejak Pengguna Pseudonim</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-semibold">
                <span>👤</span>
                <span>Identitas Pseudonim (Zero PII on-chain)</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>Jejak Riwayat Audit</span>
              </h1>
              <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 font-mono text-xs sm:text-sm text-gray-800 dark:text-gray-200 flex items-center justify-between gap-3 max-w-3xl">
                <span className="break-all font-semibold">{initialUserHash}</span>
                <CopyButton text={initialUserHash} iconOnly />
              </div>
            </div>

            {/* Privacy Guarantee Note */}
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 max-w-sm space-y-1">
              <p className="font-bold flex items-center space-x-1">
                <span>🛡️</span>
                <span>Privasi Terjaga Penuh</span>
              </p>
              <p className="leading-relaxed">
                Identitas asli (KTP/Nama) tersimpan aman di sistem off-chain berizin. Explorer hanya memverifikasi hash kriptografis ini.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex items-center space-x-4 border-b border-gray-200 dark:border-gray-700 pb-2">
          <button
            onClick={() => { setActiveTab("events"); setPage(0); }}
            className={`pb-2 px-1 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === "events"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            📋 On-Chain Audit Events ({events.length})
          </button>
          <button
            onClick={() => { setActiveTab("queue"); setPage(0); }}
            className={`pb-2 px-1 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === "queue"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
          >
            ⏱️ Status Antrean Off-Chain ({cacheItems.length})
          </button>
        </div>

        {/* Content Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          {loading && !data ? (
            <div className="p-12 text-center text-gray-500 dark:text-gray-400">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-3"></div>
              <p>Memuat riwayat audit pengguna...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center text-red-600 dark:text-red-400">
              <p className="font-semibold">Terjadi kesalahan saat memuat data:</p>
              <p className="text-sm mt-1">{error.message}</p>
            </div>
          ) : activeTab === "events" ? (
            events.length === 0 ? (
              <div className="p-12 text-center text-gray-500 dark:text-gray-400">
                Tidak ada riwayat peristiwa audit on-chain untuk user hash ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-900/60 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Audit ID</th>
                      <th scope="col" className="px-6 py-3.5">Tipe Event</th>
                      <th scope="col" className="px-6 py-3.5">Data Hash</th>
                      <th scope="col" className="px-6 py-3.5">Nomor Blok</th>
                      <th scope="col" className="px-6 py-3.5">Transaksi</th>
                      <th scope="col" className="px-6 py-3.5 text-right">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {events.map((evt, idx) => (
                      <tr key={`${evt.txHash}-${evt.logIndex}-${idx}`} className="hover:bg-gray-50/80 dark:hover:bg-gray-750/50">
                        <td className="px-6 py-4 font-mono text-xs font-semibold">
                          <div className="flex items-center space-x-1.5">
                            <Link href={`/audit/${evt.auditId}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                              {truncateHash(evt.auditId, 10, 10)}
                            </Link>
                            <CopyButton text={evt.auditId} iconOnly />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <EventBadge eventName={evt.eventName} />
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-gray-600 dark:text-gray-400">
                          {evt.dataHash ? truncateHash(evt.dataHash, 8, 8) : "-"}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">
                          <Link href={`/block/${evt.blockNumber}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                            #{evt.blockNumber}
                          </Link>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">
                          <div className="flex items-center space-x-1.5">
                            <Link href={`/tx/${evt.txHash}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                              {truncateHash(evt.txHash, 8, 6)}
                            </Link>
                            <CopyButton text={evt.txHash} iconOnly />
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs text-right text-gray-500 dark:text-gray-400">
                          <span title={formatDateFull(evt.blockTimestamp)}>
                            {formatTimeAgo(evt.blockTimestamp)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            cacheItems.length === 0 ? (
              <div className="p-12 text-center text-gray-500 dark:text-gray-400">
                Tidak ada riwayat antrean asinkron untuk user hash ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-900/60 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th scope="col" className="px-6 py-3.5">Correlation ID</th>
                      <th scope="col" className="px-6 py-3.5">Status</th>
                      <th scope="col" className="px-6 py-3.5">Target Antrean</th>
                      <th scope="col" className="px-6 py-3.5">Transaksi Besu</th>
                      <th scope="col" className="px-6 py-3.5 text-right">Waktu Masuk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {cacheItems.map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-gray-50/80 dark:hover:bg-gray-750/50">
                        <td className="px-6 py-4 font-mono text-xs">
                          <div className="flex items-center space-x-1.5">
                            <Link href={`/audit/${item.correlationId}`} className="text-blue-600 dark:text-blue-400 hover:underline font-semibold">
                              {item.correlationId}
                            </Link>
                            <CopyButton text={item.correlationId} iconOnly />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            item.status === "CONFIRMED"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
                              : item.status === "SUBMITTED"
                              ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300"
                          }`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs font-mono text-gray-600 dark:text-gray-400">
                          {item.targetQueue || "-"}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs">
                          {item.txHash ? (
                            <Link href={`/tx/${item.txHash}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                              {truncateHash(item.txHash, 8, 6)}
                            </Link>
                          ) : (
                            <span className="text-gray-400 italic">Pending submit</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-xs text-right text-gray-500 dark:text-gray-400">
                          <span title={formatDateFull(item.queuedAt)}>
                            {formatTimeAgo(item.queuedAt)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* Pagination */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 flex items-center justify-between">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Halaman <span className="font-semibold text-gray-700 dark:text-gray-200">{page + 1}</span>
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
                disabled={(activeTab === "events" ? events.length : cacheItems.length) < PAGE_SIZE}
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

export async function getServerSideProps(context) {
  const { userHash } = context.params;
  return {
    props: {
      initialUserHash: userHash || "",
    },
  };
}
