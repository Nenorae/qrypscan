// File: frontend/components/ezsign/formatters.js

function parseTimestamp(timestamp) {
  if (!timestamp) return null;
  let date;
  if (typeof timestamp === "number" || /^\d+$/.test(timestamp)) {
    const num = Number(timestamp);
    date = num > 1e11 ? new Date(num) : new Date(num * 1000);
  } else {
    date = new Date(timestamp);
  }
  return isNaN(date.getTime()) ? null : date;
}

export function formatTimeAgo(timestamp) {
  const date = parseTimestamp(timestamp);
  if (!date) return "-";

  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);

  if (diffInSeconds < 5) return "baru saja";
  if (diffInSeconds < 60) return `${diffInSeconds} detik lalu`;
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} menit lalu`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} jam lalu`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) return `${diffInDays} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateFull(timestamp) {
  if (!timestamp) return "-";
  const date = parseTimestamp(timestamp);
  if (!date) return String(timestamp);
  return date.toLocaleString("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
  });
}

export function formatIsoUtc(timestamp) {
  const date = parseTimestamp(timestamp);
  return date ? date.toISOString() : null;
}

export function truncateHash(hash, startChars = 8, endChars = 8) {
  if (!hash) return "-";
  if (hash.length <= startChars + endChars) return hash;
  return `${hash.slice(0, startChars)}...${hash.slice(-endChars)}`;
}
