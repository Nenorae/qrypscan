// File: frontend/components/ezsign/EventBadge.js

export default function EventBadge({ eventName }) {
  let badgeStyle = "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-700";
  let dotColor = "bg-gray-400";
  let label = eventName || "UnknownEvent";

  if (eventName === "AuditRecordCreated") {
    badgeStyle = "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-500/30";
    dotColor = "bg-emerald-500";
  } else if (eventName === "LogSaved") {
    badgeStyle = "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30";
    dotColor = "bg-indigo-500";
  } else if (eventName === "AuditRecordRevoked") {
    badgeStyle = "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-500/30";
    dotColor = "bg-rose-500";
  }

  return (
    <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeStyle}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`}></span>
      <span>{label}</span>
    </span>
  );
}
