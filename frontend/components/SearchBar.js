// File: frontend/components/SearchBar.js
import { useState } from "react";
import { useRouter } from "next/router";

export default function SearchBar({ defaultCategory = "all", placeholder }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const router = useRouter();

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();

    if (!trimmed) return;

    // 1. Deteksi jika eksplisit memilih kategori Audit
    if (category === "audit") {
      router.push(`/audit/${trimmed}`);
      return;
    }

    // 2. Deteksi jika eksplisit memilih User Hash
    if (category === "user") {
      router.push(`/audit/user/${trimmed}`);
      return;
    }

    // 3. Deteksi UUID / Correlation ID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trimmed);
    const isCorrelationId = isUuid || trimmed.startsWith("e2e-") || trimmed.startsWith("load-") || (trimmed.includes("-") && !trimmed.startsWith("0x"));

    if (isCorrelationId || category === "correlation") {
      router.push(`/audit/${trimmed}`);
      return;
    }

    // 4. Deteksi Format Heksadesimal (0x...)
    if (trimmed.startsWith("0x")) {
      // Alamat Ethereum (42 karakter)
      if (trimmed.length === 42) {
        router.push(`/address/${trimmed}`);
        return;
      }

      // Hash 66 karakter (Bisa Tx Hash, Audit ID, atau User Hash)
      if (trimmed.length === 66) {
        // Jika sedang di halaman /audits atau /audit, prioritaskan ke /audit/
        if (router.pathname.startsWith("/audit")) {
          router.push(`/audit/${trimmed}`);
        } else {
          router.push(`/tx/${trimmed}`);
        }
        return;
      }
    }

    // 5. Deteksi Nomor Blok (murni angka desimal)
    if (/^\d+$/.test(trimmed)) {
      router.push(`/block/${trimmed}`);
      return;
    }

    // 6. Jika tidak cocok format apa pun
    alert("Format input tidak dikenali. Masukkan Nomor Blok, Alamat (0x...), Tx Hash (0x...), Audit ID (0x...), atau UUID Correlation ID.");
  };

  const defaultPlaceholder = "Cari Blok / Alamat / Tx Hash / Audit ID / Correlation ID...";

  return (
    <div className="w-full">
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 bg-white dark:bg-gray-800 p-2 rounded-xl shadow-md border border-gray-200 dark:border-gray-700">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Kategori Pencarian"
          className="px-3 py-2.5 text-sm font-medium bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-300 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
        >
          <option value="all">🔍 Semua (Otomatis)</option>
          <option value="audit">🛡️ Audit ID</option>
          <option value="user">👤 User Hash</option>
          <option value="correlation">🆔 Correlation ID</option>
        </select>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder || defaultPlaceholder}
          className="flex-grow px-4 py-2.5 text-sm md:text-base font-mono rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="submit"
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm hover:shadow transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 flex items-center justify-center space-x-2"
        >
          <span>Cari</span>
          <span>&rarr;</span>
        </button>
      </form>
    </div>
  );
}
