/**
 * Format a numeric value as Indian Rupees (₹) using the Indian numbering system.
 * e.g., 125400 -> ₹1,25,400 or ₹1,25,400.50
 */
export function formatINR(amount, options = {}) {
  const num = Number(amount || 0);
  const hasDecimals = options.decimals ?? (Math.abs(num % 1) > 0.001);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(Number.isFinite(num) ? num : 0);
}

/**
 * Format compact INR for chart axes (e.g. ₹25k, ₹1.2L)
 */
export function formatCompactINR(amount) {
  const num = Number(amount || 0);
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (num >= 1000) {
    return `₹${Math.round(num / 1000)}k`;
  }
  return `₹${Math.round(num)}`;
}

/**
 * Format date consistently as DD-MM-YYYY matching reference screens
 */
export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '--';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/**
 * Trigger a client-side CSV file download
 */
export function downloadCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getInitials(name) {
  if (!name) return 'MT';
  const clean = name
    .replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s*/i, '')
    .replace(/,\s*[A-Za-z]+$/, '')
    .trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}
