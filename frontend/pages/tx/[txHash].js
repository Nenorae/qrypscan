// File: frontend/pages/tx/[txHash].js
import Head from "next/head";
import client from "../../lib/api";
import { gql } from "@apollo/client";
import Link from "next/link";
import { ethers } from "ethers";
import EventBadge from "../../components/ezsign/EventBadge";
import CopyButton from "../../components/ezsign/CopyButton";
import { truncateHash } from "../../components/ezsign/formatters";

const GET_TRANSACTION_DETAILS = gql`
  query GetTransactionAndContract($hash: String!, $address: String!) {
    transactionByHash(hash: $hash) {
      hash
      blockNumber
      blockTimestamp
      fromAddress
      toAddress
      value
      gas
      gasPrice
      transactionIndex
      inputData
    }
    contract(address: $address) {
      abi
    }
    auditEventsByTx(txHash: $hash) {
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
    auditCacheByTxHash(txHash: $hash) {
      correlationId
      status
      targetQueue
    }
  }
`;

function DecodedInputData({ inputData, contractAbi }) {
  if (!contractAbi || inputData === "0x") {
    return (
      <textarea
        readOnly
        value={inputData}
        className="w-full h-32 font-mono bg-gray-100 text-gray-900 p-3 rounded-md border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-700 dark:text-gray-100 dark:border-gray-600 text-xs"
      />
    );
  }

  try {
    const iface = new ethers.Interface(contractAbi);
    const decoded = iface.parseTransaction({ data: inputData });

    if (!decoded) {
      return (
        <textarea
          readOnly
          value={inputData}
          className="w-full h-32 font-mono bg-gray-100 text-gray-900 p-3 rounded-md border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-700 dark:text-gray-100 dark:border-gray-600 text-xs"
        />
      );
    }

    return (
      <div className="p-3 bg-gray-100 rounded-md border border-gray-300 dark:bg-gray-700 dark:border-gray-600 text-xs font-mono">
        <p><strong>Function:</strong> {decoded.name}</p>
        <p className="mt-1"><strong>Arguments:</strong></p>
        <ul className="mt-1 space-y-0.5">
          {decoded.args.map((arg, i) => (
            <li key={i} className="ml-4 break-all">- {arg.toString()}</li>
          ))}
        </ul>
      </div>
    );
  } catch (error) {
    return (
      <textarea
        readOnly
        value={inputData}
        className="w-full h-32 font-mono bg-gray-100 text-gray-900 p-3 rounded-md border border-gray-300 focus:outline-none focus:border-blue-500 dark:bg-gray-700 dark:text-gray-100 dark:border-gray-600 text-xs"
      />
    );
  }
}

const EZSIGN_PROXY = (process.env.NEXT_PUBLIC_EZSIGN_PROXY_ADDRESS || "0x2E1f232a9439C3D459FcEca0BeEf13acc8259Dd8").toLowerCase();
const AUDIT_LEDGER = (process.env.NEXT_PUBLIC_AUDIT_RECORD_LEDGER_ADDRESS || "0x9a3DBCa554e9f6b9257aAa24010DA8377C57c17e").toLowerCase();

export default function TransactionDetailsPage({ tx, contract, auditEvents = [], auditCache = null }) {
  if (!tx) {
    return (
      <div className="bg-gray-50 text-gray-900 min-h-screen p-8 text-center dark:bg-gray-900 dark:text-gray-100">
        <Head>
          <title>Transaksi Tidak Ditemukan — QrypScan</title>
        </Head>
        <h1 className="text-3xl font-bold mb-4 text-gray-800 dark:text-gray-100">❌ Transaksi Tidak Ditemukan</h1>
        <Link href="/" className="text-blue-600 hover:underline dark:text-blue-400">
          Kembali ke Halaman Utama
        </Link>
      </div>
    );
  }

  const toAddressLower = (tx.toAddress || "").toLowerCase();
  const isEzSignAction =
    auditEvents.length > 0 ||
    toAddressLower === EZSIGN_PROXY ||
    toAddressLower === AUDIT_LEDGER;

  const primaryAudit = auditEvents.find((e) => e.auditId) || auditEvents[0];

  return (
    <div className="font-sans p-4 md:p-8 max-w-7xl mx-auto bg-gray-50 text-gray-900 min-h-screen dark:bg-gray-900 dark:text-gray-100">
      <Head>
        <title>Transaksi {tx.hash.substring(0, 12)}... — QrypScan</title>
      </Head>

      <header className="mb-8 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 mb-2">
          <Link href="/transactions" className="hover:text-blue-600 dark:hover:text-blue-400">
            &larr; Transaksi
          </Link>
          <span>/</span>
          <span>Detail Transaksi</span>
        </div>
        <h1 className="text-3xl font-bold mb-2 break-all text-gray-800 dark:text-gray-100">Detail Transaksi</h1>
        <div className="flex items-center space-x-2 font-mono text-gray-600 text-sm md:text-base dark:text-gray-400">
          <span className="break-all">{tx.hash}</span>
          <CopyButton text={tx.hash} iconOnly />
        </div>
      </header>

      <main className="space-y-6">
        {/* Banner Khusus: EzSign Audit Action Detected */}
        {isEzSignAction && (
          <div className="border border-blue-200 dark:border-blue-800/80 rounded-xl p-6 bg-gradient-to-r from-blue-50/90 via-indigo-50/50 to-white dark:from-blue-950/40 dark:via-gray-800 dark:to-gray-800 shadow-md">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-blue-100 dark:border-blue-900/50">
              <div className="flex items-center space-x-3">
                <span className="p-2.5 rounded-xl bg-blue-600 text-white text-xl">🛡️</span>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                      EzSign Audit Action Detected
                    </h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      Verified On-Chain
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                    Transaksi ini memuat pencatatan integritas dokumen resmi pada smart contract EzSign.
                  </p>
                </div>
              </div>

              {primaryAudit?.auditId && (
                <Link
                  href={`/audit/${primaryAudit.auditId}`}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm"
                >
                  <span>Buka Sertifikat Audit Lengkap</span>
                  <span>↗</span>
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 text-xs font-mono">
              {/* Audit ID */}
              <div>
                <span className="text-gray-500 dark:text-gray-400 font-sans font-medium block mb-1">
                  Audit ID Terkait:
                </span>
                {primaryAudit?.auditId ? (
                  <div className="flex items-center space-x-1">
                    <Link
                      href={`/audit/${primaryAudit.auditId}`}
                      className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                    >
                      {truncateHash(primaryAudit.auditId, 10, 8)}
                    </Link>
                    <CopyButton text={primaryAudit.auditId} iconOnly />
                  </div>
                ) : (
                  <span className="text-gray-400 italic">Audit ID belum di-generate</span>
                )}
              </div>

              {/* User Hash */}
              <div>
                <span className="text-gray-500 dark:text-gray-400 font-sans font-medium block mb-1">
                  User Hash (Pseudonim):
                </span>
                {primaryAudit?.userHash ? (
                  <div className="flex items-center space-x-1">
                    <Link
                      href={`/audit/user/${primaryAudit.userHash}`}
                      className="text-gray-700 dark:text-gray-300 hover:text-blue-500 hover:underline"
                    >
                      {truncateHash(primaryAudit.userHash, 8, 6)}
                    </Link>
                    <CopyButton text={primaryAudit.userHash} iconOnly />
                  </div>
                ) : (
                  <span className="text-gray-400 italic">-</span>
                )}
              </div>

              {/* Event & Correlation */}
              <div>
                <span className="text-gray-500 dark:text-gray-400 font-sans font-medium block mb-1">
                  Status Peristiwa:
                </span>
                <div className="flex items-center space-x-2">
                  {auditEvents.map((e, idx) => (
                    <EventBadge key={idx} eventName={e.eventName} />
                  ))}
                  {auditCache?.correlationId && (
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      (ID: {auditCache.correlationId.slice(0, 8)}...)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Standard Ethereum Transaction Details Card */}
        <div className="border border-gray-300 rounded-xl p-6 bg-white shadow-sm dark:bg-gray-800 dark:border-gray-700">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-y-6">
            <strong className="text-gray-800 dark:text-gray-300">Blok:</strong>
            <Link href={`/block/${tx.blockNumber}`} className="text-blue-600 hover:underline font-mono dark:text-blue-400">
              #{tx.blockNumber}
            </Link>
            <strong className="text-gray-800 dark:text-gray-300">Timestamp:</strong>
            <span className="text-gray-700 dark:text-gray-300">
              {new Date(parseInt(tx.blockTimestamp) * 1000).toLocaleString("id-ID")}
            </span>
            <strong className="text-gray-800 dark:text-gray-300">Dari:</strong>
            <div className="flex items-center space-x-1 font-mono text-gray-700 dark:text-gray-300">
              <Link href={`/address/${tx.fromAddress}`} className="text-blue-600 hover:underline dark:text-blue-400">
                {tx.fromAddress}
              </Link>
              <CopyButton text={tx.fromAddress} iconOnly />
            </div>
            <strong className="text-gray-800 dark:text-gray-300">Ke:</strong>
            <div className="flex items-center space-x-1 font-mono text-gray-700 dark:text-gray-300">
              {tx.toAddress ? (
                <>
                  <Link href={`/address/${tx.toAddress}`} className="text-blue-600 hover:underline dark:text-blue-400">
                    {tx.toAddress}
                  </Link>
                  <CopyButton text={tx.toAddress} iconOnly />
                </>
              ) : (
                <span className="text-gray-500 italic">(Contract Creation)</span>
              )}
            </div>
            <strong className="text-gray-800 dark:text-gray-300">Value (wei):</strong>
            <span className="text-gray-700 dark:text-gray-300 font-mono">{tx.value}</span>
            <strong className="text-gray-800 dark:text-gray-300">Gas Limit:</strong>
            <span className="text-gray-700 dark:text-gray-300 font-mono">{tx.gas}</span>
            <strong className="text-gray-800 dark:text-gray-300">Gas Price (wei):</strong>
            <span className="text-gray-700 dark:text-gray-300 font-mono">{tx.gasPrice}</span>
            <strong className="text-gray-800 dark:text-gray-300">Input Data:</strong>
            <DecodedInputData inputData={tx.inputData} contractAbi={contract ? contract.abi : null} />
          </div>
        </div>
      </main>
    </div>
  );
}

export async function getServerSideProps(context) {
  const { txHash } = context.params;

  if (!txHash || !txHash.startsWith("0x") || txHash.length !== 66) {
    return { props: { tx: null, contract: null, auditEvents: [], auditCache: null } };
  }

  try {
    // Ambil detail transaksi terlebih dahulu untuk mendapatkan toAddress
    const txResult = await client.query({
      query: gql`
        query GetToAddress($hash: String!) {
          transactionByHash(hash: $hash) {
            toAddress
          }
        }
      `,
      variables: { hash: txHash },
      fetchPolicy: "no-cache",
    });

    const toAddress = txResult.data.transactionByHash?.toAddress;

    // Ambil transaksi, ABI kontrak, dan event audit EzSign sekaligus
    const { data } = await client.query({
      query: GET_TRANSACTION_DETAILS,
      variables: {
        hash: txHash,
        address: toAddress || "0x0000000000000000000000000000000000000000",
      },
      fetchPolicy: "no-cache",
    });

    return {
      props: {
        tx: data.transactionByHash || null,
        contract: data.contract || null,
        auditEvents: data.auditEventsByTx || [],
        auditCache: data.auditCacheByTxHash || null,
      },
    };
  } catch (error) {
    console.error("Gagal mengambil data detail transaksi:", error);
    return { props: { tx: null, contract: null, auditEvents: [], auditCache: null } };
  }
}
