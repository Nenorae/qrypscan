// File: frontend/components/ezsign/formatters.js

export function formatTimeAgo(timestamp) {
  if (!timestamp) return "-";
  
  // Handle ISO string or unix timestamp (seconds or milliseconds)
  let date;
  if (typeof timestamp === "number" || /^\d+$/.test(timestamp)) {
    const num = Number(timestamp);
    date = num > 1e11 ? new Date(num) : new Date(num * 1000);
  } else {
    date = new Date(timestamp);
  }

  if (isNaN(date.getTime())) return "-";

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
  let date;
  if (typeof timestamp === "number" || /^\d+$/.test(timestamp)) {
    const num = Number(timestamp);
    date = num > 1e11 ? new Date(num) : new Date(num * 1000);
  } else {
    date = new Date(timestamp);
  }
  if (isNaN(date.getTime())) return String(timestamp);
  return date.toLocaleString("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
  });
}

export function truncateHash(hash, startChars = 8, endChars = 8) {
  if (!hash) return "-";
  if (hash.length <= startChars + endChars) return hash;
  return `${hash.slice(0, startChars)}...${hash.slice(-endChars)}`;
}
