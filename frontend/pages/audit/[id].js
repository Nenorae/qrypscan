// File: frontend/pages/audit/[id].js
import Head from "next/head";
import Link from "next/link";
import { gql } from "@apollo/client";
import client from "../../lib/api";
import EventBadge from "../../components/ezsign/EventBadge";
import CopyButton from "../../components/ezsign/CopyButton";
import { formatTimeAgo, formatDateFull, formatIsoUtc, truncateHash } from "../../components/ezsign/formatters";

const GET_AUDIT_EVENT_BY_ID = gql`
  query GetAuditEventById($auditId: String!) {
    auditEvent(auditId: $auditId) {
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
      batchCount
      revocationReason
      rawTopics
      createdAt
    }
  }
`;

const GET_AUDIT_EVENTS_BY_TX = gql`
  query GetAuditEventsByTx($txHash: String!) {
    auditEventsByTx(txHash: $txHash) {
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
      batchCount
      revocationReason
      createdAt
    }
  }
`;

const GET_AUDIT_CACHE_BY_TX = gql`
  query GetAuditCacheByTx($txHash: String!) {
    auditCacheByTxHash(txHash: $txHash) {
      id
      userHash
      correlationId
      status
      clientType
      targetQueue
      txHash
      blockNumber
      errorMessage
      queuedAt
      submittedAt
      confirmedAt
      expiresAt
    }
  }
`;

const GET_AUDIT_CACHE_BY_CORRELATION = gql`
  query GetAuditCacheByCorrelation($correlationId: String!) {
    auditCacheByCorrelationId(correlationId: $correlationId) {
      id
      userHash
      correlationId
      status
      clientType
      targetQueue
      txHash
      blockNumber
      errorMessage
      queuedAt
      submittedAt
      confirmedAt
      expiresAt
    }
  }
`;

const EZSIGN_PROXY = process.env.NEXT_PUBLIC_EZSIGN_PROXY_ADDRESS || "0x2E1f232a9439C3D459FcEca0BeEf13acc8259Dd8";

export default function AuditDetailsPage({ event, cache, queryId, verifiedAt }) {
  if (!event && !cache) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 p-8 flex items-center justify-center">
        <Head>
          <title>Bukti Audit Tidak Ditemukan — QrypScan</title>
        </Head>
        <div className="max-w-md w-full bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 text-center">
          <div className="w-16 h-16 mx-auto bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center text-3xl mb-4">
            ✕
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Bukti Audit Tidak Ditemukan
          </h1>
          <p className="text-sm font-mono text-gray-500 dark:text-gray-400 break-all mb-6 bg-gray-100 dark:bg-gray-900 p-2 rounded">
            {queryId}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
            Pastikan format Audit ID (0x...), Tx Hash, atau UUID Correlation ID sudah benar dan telah disinkronkan ke blockchain.
          </p>
          <div className="space-y-3">
            <Link
              href="/audits"
              className="block w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors text-sm"
            >
              Lihat Direktori EzSign Audits
            </Link>
            <Link
              href="/"
              className="block w-full py-2.5 px-4 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors text-sm"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isConfirmed = Boolean(event?.blockNumber || cache?.status === "CONFIRMED");
  const isRevoked = event?.eventName === "AuditRecordRevoked";
  const auditId = event?.auditId || queryId;
  const userHash = event?.userHash || cache?.userHash;
  const dataHash = event?.dataHash;
  const txHash = event?.txHash || cache?.txHash;
  const blockNumber = event?.blockNumber || cache?.blockNumber;
  const correlationId = cache?.correlationId;
  const authoritativeTimestamp =
    event?.blockTimestamp || cache?.confirmedAt || cache?.submittedAt || cache?.queuedAt || event?.createdAt || null;
  const authoritativeIsoUtc = formatIsoUtc(authoritativeTimestamp);

  // Unduh Bukti JSON
  const handleDownloadProof = () => {
    const proofData = {
      title: "EzSign Digital Verification Certificate Proof",
      status: isRevoked ? "REVOKED" : isConfirmed ? "CONFIRMED_ON_CHAIN" : cache?.status || "PENDING",
      verified: isConfirmed && !isRevoked,
      network: "Hyperledger Besu Enterprise (QBFT Consensus)",
      auditId,
      userHash,
      dataHash,
      transactionHash: txHash,
      blockNumber,
      blockTimestamp: event?.blockTimestamp || cache?.confirmedAt,
      guarantorAddress: event?.guarantorAddress,
      workerSubmitter: event?.recordedBy,
      targetContract: EZSIGN_PROXY,
      contractVersion: event?.contractVersion || "1.0.0",
      nonce: event?.nonce,
      correlationId: correlationId || null,
      rawCacheTimeline: cache || null,
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(proofData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ezsign-proof-${(auditId || correlationId || "audit").slice(0, 16)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 pb-16">
      <Head>
        <title>Sertifikat Bukti Audit {truncateHash(auditId, 8, 8)} — EzSign</title>
      </Head>

      {/* Screen Only Navigation / Header */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-gray-200 dark:border-gray-800">
          <div>
            <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 mb-1">
              <Link href="/audits" className="hover:text-blue-600 dark:hover:text-blue-400">
                &larr; EzSign Audits
              </Link>
              <span>/</span>
              <span>Bukti Verifikasi</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white flex items-center space-x-3">
              <span>📜 Sertifikat Bukti Digital</span>
            </h1>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              text={typeof window !== "undefined" ? window.location.href : ""}
              label="Bagikan Bukti"
              className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
            />
            <button
              onClick={handleDownloadProof}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 transition-colors"
            >
              <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Unduh Bukti JSON</span>
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span>Cetak Sertifikat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Certificate Container (Styled for both Screen & Print) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden print:border-2 print:border-gray-900 print:shadow-none print:m-0 print:p-0">
          
          {/* Official Certificate Header (Appears prominently in Print) */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-gray-900 text-white p-6 sm:p-8 border-b border-gray-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-3xl shadow-inner">
                🛡️
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-blue-200 font-semibold">
                  Hyperledger Besu QBFT Consensus
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-0.5">
                  EzSign Proof of Authenticity
                </h2>
                <p className="text-xs text-blue-300 mt-1">
                  Surat Bukti Kriptografis Keabsahan & Integritas Dokumen Elektronik
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono text-xs text-blue-200 bg-white/10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white/10">
              <p>STANDAR: EIP-712 / QBFT</p>
              <p className="font-semibold text-white">KEKUATAN HUKUM PASAL 5 & 6 ITE</p>
            </div>
          </div>

          {/* Top Validity Banner */}
          <div className={`p-4 sm:p-5 flex items-center justify-between gap-4 border-b ${
            isRevoked
              ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200"
              : isConfirmed
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200"
          }`}>
            <div className="flex items-center space-x-3">
              <span className="text-2xl flex-shrink-0">
                {isRevoked ? "⚠️" : isConfirmed ? "✓" : "⏳"}
              </span>
              <div>
                <p className="text-sm font-bold uppercase tracking-wide">
                  {isRevoked
                    ? "AUDIT RECORD REVOKED — DIBATALKAN"
                    : isConfirmed
                    ? "VERIFIED ON-CHAIN — TAMPER-PROOF"
                    : "SUBMITTED — MENUNGGU FINALITAS KONSENSUS"}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {isRevoked
                    ? `Alasan pencabutan: ${event?.revocationReason || "Dibatalkan oleh otoritas yang sah"}`
                    : isConfirmed
                    ? "Rekaman audit ini telah tertambang secara permanen pada konsensus blok Hyperledger Besu tanpa celah manipulasi."
                    : "Transaksi telah dikirim ke node jaringan dan sedang dalam antrean penambangan blok QBFT."}
                </p>
              </div>
            </div>

            {event?.eventName && (
              <div className="hidden sm:block">
                <EventBadge eventName={event.eventName} />
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8 space-y-8">
            {/* Visualisasi Timeline Siklus Hidup (Progress Stepper) */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-4 flex items-center space-x-1.5">
                <span>⏱️</span>
                <span>Siklus Hidup Verifikasi Asinkron (Lifecycle Timeline)</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Step 1: Gateway Ingestion */}
                <div className={`p-4 rounded-xl border transition-all ${
                  cache?.queuedAt || isConfirmed
                    ? "bg-blue-50/60 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/50"
                    : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 opacity-60"
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      Gateway Ingestion
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-gray-600 dark:text-gray-400">
                    <p><strong className="text-gray-700 dark:text-gray-300">Status:</strong> QUEUED</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Target:</strong> {cache?.targetQueue || "web2_pending_signature_queue"}</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Waktu:</strong> {formatDateFull(cache?.queuedAt || event?.createdAt || event?.blockTimestamp)}</p>
                  </div>
                </div>

                {/* Step 2: KMS HSM Signing */}
                <div className={`p-4 rounded-xl border transition-all ${
                  cache?.submittedAt || txHash
                    ? "bg-indigo-50/60 dark:bg-indigo-900/10 border-indigo-200 dark:border-indigo-800/50"
                    : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 opacity-60"
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      KMS HSM Signing
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-gray-600 dark:text-gray-400">
                    <p><strong className="text-gray-700 dark:text-gray-300">Status:</strong> SUBMITTED</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Submitter:</strong> {event?.recordedBy ? truncateHash(event.recordedBy, 8, 6) : "Menunggu TX-Worker"}</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Waktu:</strong> {formatDateFull(cache?.submittedAt || event?.blockTimestamp)}</p>
                  </div>
                </div>

                {/* Step 3: Besu Consensus Mining */}
                <div className={`p-4 rounded-xl border transition-all ${
                  isConfirmed
                    ? "bg-emerald-50/60 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/50"
                    : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 opacity-60"
                }`}>
                  <div className="flex items-center space-x-2 mb-2">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      Konsensus On-Chain
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-gray-600 dark:text-gray-400">
                    <p><strong className="text-gray-700 dark:text-gray-300">Status:</strong> {isRevoked ? "REVOKED" : "CONFIRMED"}</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Blok:</strong> #{blockNumber || "-"}</p>
                    <p><strong className="text-gray-700 dark:text-gray-300">Waktu:</strong> {formatDateFull(event?.blockTimestamp || cache?.confirmedAt)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Grid 2 Kolom: Cryptographic Proof & Authorization Parties */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Kartu 1: Cryptographic Proof Card */}
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-5 border border-gray-200 dark:border-gray-700 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                    <span>🔐</span>
                    <span>Bukti Kriptografis (Cryptographic Proof)</span>
                  </h4>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                    Immutable Digest
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Audit ID */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      Audit ID (Bytes32 Primary Key):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      <span className="text-blue-600 dark:text-blue-400 font-semibold break-all">
                        {auditId || "-"}
                      </span>
                      {auditId && <CopyButton text={auditId} iconOnly />}
                    </div>
                  </div>

                  {/* User Hash */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      User Hash (Identitas Pseudonim HMAC-SHA256):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      <span className="text-gray-800 dark:text-gray-200 break-all">
                        {userHash || "-"}
                      </span>
                      {userHash && (
                        <div className="flex items-center space-x-1">
                          <Link
                            href={`/audit/user/${userHash}`}
                            title="Buka riwayat audit untuk identitas ini"
                            className="p-1 text-gray-400 hover:text-blue-500"
                          >
                            ↗
                          </Link>
                          <CopyButton text={userHash} iconOnly />
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                      Identitas pengguna dilindungi secara kriptografis (Zero PII on-chain).
                    </p>
                  </div>

                  {/* Data Hash */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      Data Hash (Integritas Dokumen):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      <span className="text-gray-800 dark:text-gray-200 break-all">
                        {dataHash || "Data hash disimpan terenkripsi"}
                      </span>
                      {dataHash && <CopyButton text={dataHash} iconOnly />}
                    </div>
                  </div>

                  {/* Correlation ID & Nonce */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400 font-medium block">
                        Nonce Registrasi:
                      </span>
                      <span className="font-mono text-gray-800 dark:text-gray-200 font-semibold">
                        {event?.nonce != null ? event.nonce : "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 dark:text-gray-400 font-medium block">
                        Versi Kontrak:
                      </span>
                      <span className="font-mono text-gray-800 dark:text-gray-200 font-semibold">
                        {event?.contractVersion || "1.0.0"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Kartu 2: Validasi Otorisasi (Parties & Signers) */}
              <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-5 border border-gray-200 dark:border-gray-700 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-700">
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                    <span>✍️</span>
                    <span>Entitas Penandatangan & Eksekutor (Parties)</span>
                  </h4>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                    EIP-712 Verified
                  </span>
                </div>

                <div className="space-y-3 text-xs">
                  {/* Guarantor Address */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      Guarantor Address (Pihak Penjamin Hukum):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      {event?.guarantorAddress ? (
                        <>
                          <Link
                            href={`/address/${event.guarantorAddress}`}
                            className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                          >
                            {event.guarantorAddress}
                          </Link>
                          <CopyButton text={event.guarantorAddress} iconOnly />
                        </>
                      ) : (
                        <span className="text-gray-500 dark:text-gray-400">(Otorisasi Sistem EzSign)</span>
                      )}
                    </div>
                  </div>

                  {/* Worker Submitter */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      Worker Submitter (Node Wallet Eksekutor):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      {event?.recordedBy ? (
                        <>
                          <Link
                            href={`/address/${event.recordedBy}`}
                            className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                          >
                            {event.recordedBy}
                          </Link>
                          <CopyButton text={event.recordedBy} iconOnly />
                        </>
                      ) : (
                        <span className="text-gray-500 dark:text-gray-400">(Menunggu eksekusi TX-Worker KMS)</span>
                      )}
                    </div>
                  </div>

                  {/* Target Smart Contract */}
                  <div>
                    <span className="text-gray-500 dark:text-gray-400 font-medium block mb-1">
                      Target Smart Contract (Logging Proxy):
                    </span>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-mono flex items-center justify-between">
                      <Link
                        href={`/contract/${EZSIGN_PROXY}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                      >
                        {EZSIGN_PROXY}
                      </Link>
                      <CopyButton text={EZSIGN_PROXY} iconOnly />
                    </div>
                  </div>

                  {/* Blockchain Anchor */}
                  <div className="pt-2 border-t border-gray-200 dark:border-gray-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Transaksi Besu:</span>
                      {txHash ? (
                        <div className="flex items-center space-x-1 font-mono">
                          <Link href={`/tx/${txHash}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                            {truncateHash(txHash, 10, 8)}
                          </Link>
                          <CopyButton text={txHash} iconOnly />
                        </div>
                      ) : (
                        <span className="font-mono text-gray-500 dark:text-gray-400">Menunggu submit on-chain</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Nomor Blok:</span>
                      {blockNumber != null ? (
                        <Link href={`/block/${blockNumber}`} className="font-mono text-blue-600 dark:text-blue-400 hover:underline font-semibold">
                          #{blockNumber}
                        </Link>
                      ) : (
                        <span className="font-mono text-gray-500 dark:text-gray-400">Pending blok</span>
                      )}
                    </div>
                    {correlationId && (
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500 dark:text-gray-400">Correlation ID:</span>
                        <div className="flex items-center space-x-1 font-mono text-[11px]">
                          <span>{correlationId}</span>
                          <CopyButton text={correlationId} iconOnly />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Legal Statement & Footer Certificate */}
            <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 text-xs text-gray-700 dark:text-gray-300 space-y-2">
              <p className="font-semibold text-blue-900 dark:text-blue-300">
                Pernyataan Hukum Bukti Digital:
              </p>
              <p className="leading-relaxed">
                Bukti digital ini diterbitkan secara otomatis oleh sistem pencatatan terdistribusi (Distributed Ledger Technology) Hyperledger Besu melalui smart contract EzSign. Berdasarkan ketentuan Undang-Undang Informasi dan Transaksi Elektronik (UU ITE), catatan kriptografis ini memiliki nilai pembuktian otentik dan tidak dapat disangkal (non-repudiation) karena dilindungi oleh segel konsensus QBFT.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 text-[11px] text-gray-500 dark:text-gray-400 border-t border-blue-200 dark:border-blue-900/30">
                <span>Divalidasi oleh QrypScan Block Explorer Engine</span>
                <span className="font-mono">
                  {authoritativeIsoUtc
                    ? `Waktu Konsensus On-Chain: ${authoritativeIsoUtc}`
                    : verifiedAt
                    ? `Diverifikasi pada: ${verifiedAt}`
                    : "Menunggu konfirmasi blok"}
                </span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export async function getServerSideProps(context) {
  const { id } = context.params;

  if (!id) {
    return { props: { event: null, cache: null, queryId: null, verifiedAt: new Date().toISOString() } };
  }

  try {
    let event = null;
    let cache = null;

    const isHex66 = typeof id === "string" && id.startsWith("0x") && id.length === 66;

    if (isHex66) {
      // 1. Coba ambil sebagai auditId
      try {
        const res = await client.query({
          query: GET_AUDIT_EVENT_BY_ID,
          variables: { auditId: id },
          fetchPolicy: "no-cache",
        });
        event = res.data?.auditEvent || null;
      } catch (e) {
        // Abaikan jika tidak ditemukan
      }

      // 2. Jika tidak ditemukan sebagai auditId, coba cari sebagai txHash
      if (!event) {
        try {
          const resTx = await client.query({
            query: GET_AUDIT_EVENTS_BY_TX,
            variables: { txHash: id },
            fetchPolicy: "no-cache",
          });
          const events = resTx.data?.auditEventsByTx || [];
          event = events.find((e) => e.auditId) || events[0] || null;
        } catch (e) {
          // Abaikan jika tidak ditemukan
        }
      }

      // 3. Jika txHash diketahui, cari status cache
      const targetTx = event?.txHash || (isHex66 ? id : null);
      if (targetTx) {
        try {
          const resCache = await client.query({
            query: GET_AUDIT_CACHE_BY_TX,
            variables: { txHash: targetTx },
            fetchPolicy: "no-cache",
          });
          cache = resCache.data?.auditCacheByTxHash || null;
        } catch (e) {
          // Abaikan
        }
      }
    } else {
      // Input bukan 66-hex: Anggap sebagai correlationId
      try {
        const resCache = await client.query({
          query: GET_AUDIT_CACHE_BY_CORRELATION,
          variables: { correlationId: id },
          fetchPolicy: "no-cache",
        });
        cache = resCache.data?.auditCacheByCorrelationId || null;
      } catch (e) {
        // Abaikan
      }

      // Jika cache memiliki txHash, cari event on-chain
      if (cache?.txHash) {
        try {
          const resTx = await client.query({
            query: GET_AUDIT_EVENTS_BY_TX,
            variables: { txHash: cache.txHash },
            fetchPolicy: "no-cache",
          });
          const events = resTx.data?.auditEventsByTx || [];
          event = events.find((e) => e.auditId) || events[0] || null;
        } catch (e) {
          // Abaikan
        }
      }
    }

    return {
      props: {
        event: event || null,
        cache: cache || null,
        queryId: id,
        verifiedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error("Gagal mengambil rincian audit:", error);
    return { props: { event: null, cache: null, queryId: id, verifiedAt: new Date().toISOString() } };
  }
}
