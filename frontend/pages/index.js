// File: frontend/pages/index.js
import Head from "next/head";
import Link from "next/link";
import { gql, useQuery } from "@apollo/client";
import SearchBar from "../components/SearchBar";
import LatestBlocks from "../components/LatestBlocks";
import LatestTransactions from "../components/LatestTransactions";
import LatestAuditEvents from "../components/LatestAuditEvents";

const GET_HOME_STATS = gql`
  query GetHomeOverviewStats {
    blocksPaginated(page: 1, limit: 1) {
      totalCount
    }
    transactionsPaginated(page: 1, limit: 1) {
      totalCount
    }
    auditStats {
      totalAudits
      confirmedAudits
      totalUniqueUsers
      verifications24h
    }
  }
`;

export default function HomePage() {
  const { data } = useQuery(GET_HOME_STATS, {
    pollInterval: 8000,
  });

  const totalBlocks = data?.blocksPaginated?.totalCount ?? 0;
  const totalTx = data?.transactionsPaginated?.totalCount ?? 0;
  const totalAudits = data?.auditStats?.totalAudits ?? 0;
  const uniqueUsers = data?.auditStats?.totalUniqueUsers ?? 0;

  return (
    <div className="bg-gray-50 text-gray-900 min-h-screen dark:bg-gray-900 dark:text-gray-100 pb-16">
      <Head>
        <title>QrypScan — Block & Audit Explorer</title>
        <meta
          name="description"
          content="Block Explorer dan Portal Verifikasi Audit Publik untuk Jaringan Hyperledger Besu"
        />
      </Head>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Header / Hero Section */}
        <header className="mb-8 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-semibold mb-3">
            <span>⚡</span>
            <span>Hyperledger Besu Enterprise QBFT Explorer</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-gray-900 dark:text-white tracking-tight">
            QrypScan Explorer
          </h1>
          <p className="text-base sm:text-lg text-gray-600 mt-2 dark:text-gray-300">
            Penjelajah Blok Terdistribusi & Portal Pembuktian Bukti Digital EzSign
          </p>
        </header>

        {/* Universal Search Bar */}
        <div className="max-w-3xl mx-auto mb-10">
          <SearchBar />
        </div>

        {/* Baris 1: Ringkasan Metrik Jaringan & Audit EzSign */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {/* Card 1: Total Blok */}
          <Link
            href="/blocks"
            className="group bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-blue-500 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">📦</span>
              <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                Lihat &rarr;
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-3">
              {totalBlocks.toLocaleString("id-ID")}
            </p>
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">
              Total Blok Mined
            </p>
          </Link>

          {/* Card 2: Total Transaksi */}
          <Link
            href="/transactions"
            className="group bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-blue-500 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">📄</span>
              <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                Lihat &rarr;
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-3">
              {totalTx.toLocaleString("id-ID")}
            </p>
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">
              Total Transaksi
            </p>
          </Link>

          {/* Card 3: Total Audit Terverifikasi */}
          <Link
            href="/audits"
            className="group bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-emerald-500 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">🛡️</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                Verified
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-3">
              {totalAudits.toLocaleString("id-ID")}
            </p>
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">
              Audit On-Chain
            </p>
          </Link>

          {/* Card 4: Pseudonim Unik */}
          <Link
            href="/audits"
            className="group bg-white dark:bg-gray-800 p-5 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md hover:border-purple-500 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-2xl">👤</span>
              <span className="text-xs text-purple-600 dark:text-purple-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                Privasi &rarr;
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-3">
              {uniqueUsers.toLocaleString("id-ID")}
            </p>
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">
              Pseudonim Aktif
            </p>
          </Link>
        </div>

        {/* Baris 2: Tiga Kolom Modular (Latest Blocks, Latest Transactions, Latest EzSign Logs) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Kolom 1: Blok Terbaru */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>📦</span>
                <span>Blok Terbaru</span>
              </h2>
              <Link href="/blocks" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
                Semua &rarr;
              </Link>
            </div>
            <LatestBlocks />
          </div>

          {/* Kolom 2: Transaksi Terbaru */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>📄</span>
                <span>Transaksi Terbaru</span>
              </h2>
              <Link href="/transactions" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
                Semua &rarr;
              </Link>
            </div>
            <LatestTransactions />
          </div>

          {/* Kolom 3: Log Audit EzSign Terbaru */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                <span>🛡️</span>
                <span>EzSign Audit Logs</span>
              </h2>
              <Link href="/audits" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
                Portal &rarr;
              </Link>
            </div>
            <LatestAuditEvents />
          </div>
        </div>
      </div>
    </div>
  );
}
