// File: frontend/components/LatestAuditEvents.js
import { gql, useQuery } from "@apollo/client";
import Link from "next/link";
import EventBadge from "./ezsign/EventBadge";
import { formatTimeAgo, truncateHash } from "./ezsign/formatters";

const GET_LATEST_AUDIT_EVENTS = gql`
  query GetLatestAuditEvents {
    latestAuditEvents(limit: 6) {
      txHash
      blockNumber
      blockTimestamp
      eventName
      auditId
      userHash
    }
  }
`;

export default function LatestAuditEvents() {
  const { loading, error, data } = useQuery(GET_LATEST_AUDIT_EVENTS, {
    pollInterval: 4000,
  });

  if (loading && !data) {
    return <div className="text-center text-gray-500 py-4 dark:text-gray-400">Memuat log audit...</div>;
  }

  if (error) {
    return <p className="text-red-500 py-4 text-center dark:text-red-400">Error: {error.message}</p>;
  }

  const events = data?.latestAuditEvents || [];

  if (events.length === 0) {
    return (
      <div className="text-center text-gray-500 py-4 border border-gray-200 bg-white rounded-lg shadow-sm dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400">
        Belum ada log audit EzSign.
      </div>
    );
  }

  return (
    <div className="space-y-3 bg-white p-4 rounded-lg shadow-lg dark:bg-gray-900">
      {events.map((evt, idx) => (
        <div
          key={`${evt.txHash}-${idx}`}
          className="flex items-start p-4 bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow dark:bg-gray-800 dark:border-gray-700"
        >
          {/* Ikon Audit */}
          <div className="mr-3 p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg flex-shrink-0 text-blue-600 dark:text-blue-400">
            <span className="text-xl">🛡️</span>
          </div>

          {/* Detail Audit */}
          <div className="font-mono text-sm overflow-hidden flex-grow">
            <div className="flex items-center justify-between mb-1 gap-2">
              <Link
                href={`/audit/${evt.auditId || evt.txHash}`}
                className="text-blue-600 hover:underline font-semibold truncate block dark:text-blue-400 text-xs sm:text-sm"
                title={evt.auditId}
              >
                Audit# {truncateHash(evt.auditId, 6, 6)}
              </Link>
              <EventBadge eventName={evt.eventName} />
            </div>

            <div className="text-gray-600 truncate dark:text-gray-400 text-xs">
              <span className="text-gray-500 dark:text-gray-500">User:</span>{" "}
              {evt.userHash ? (
                <Link
                  href={`/audit/user/${evt.userHash}`}
                  className="text-gray-700 dark:text-gray-300 hover:underline"
                  title={evt.userHash}
                >
                  {truncateHash(evt.userHash, 6, 6)}
                </Link>
              ) : (
                <span className="italic text-gray-400">-</span>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
              <span>
                Blok{" "}
                <Link href={`/block/${evt.blockNumber}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                  #{evt.blockNumber}
                </Link>
              </span>
              <span>{formatTimeAgo(evt.blockTimestamp)}</span>
            </div>
          </div>
        </div>
      ))}

      <Link
        href="/audits"
        className="text-blue-600 hover:underline text-center mt-2 block font-semibold py-2 border-t border-gray-200 dark:border-gray-700 dark:text-blue-400 text-sm"
      >
        Lihat Semua Peristiwa Audit &rarr;
      </Link>
    </div>
  );
}
