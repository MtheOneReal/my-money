// Import and export (Excel / CSV). SheetJS is loaded only when needed.

let xlsxPromise = null;
export function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/xlsx-0.18.5.mini.min.js';
      s.onload = () => resolve(window.XLSX);
      s.onerror = () => { xlsxPromise = null; reject(new Error('Could not load the Excel reader')); };
      document.head.appendChild(s);
    });
  }
  return xlsxPromise;
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------- Template ----------
export async function downloadTemplate(book, cats, kind = 'xlsx') {
  const XLSX = await loadXLSX();
  const names = cats.map((c) => c.name);
  const rows = book === 'business'
    ? [['Date', 'Amount', 'Currency', 'Category', 'Note', 'Paid with'],
       ['2026-10-05', 1500, 'USD', 'Capital', 'My share of capital', 'Bank'],
       ['31/10/2026', 120, 'USD', 'Profit share', 'October profit share', 'Bank']]
    : book === 'house'
    ? [['Date', 'Amount', 'Currency', 'Category', 'Note', 'Paid with'],
       ['2023-03-12', 1850, 'USD', names[0] || 'Build & renovation', 'Foundation and cement', 'Cash'],
       ['15/01/2025', 128000, 'KHR', names[2] || 'Utilities', 'Electricity', 'Bank']]
    : [['Date', 'Amount', 'Currency', 'Category', 'Note', 'Paid with'],
       ['2026-11-28', 3.5, 'USD', names[0] || 'Food', 'Lunch', 'Cash'],
       ['29/11/2026', 8000, 'KHR', names[1] || 'Coffee', 'Iced latte', 'Credit card']];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 24 }, { wch: 30 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
  const help = XLSX.utils.aoa_to_sheet([
    ['How to fill this in'],
    ['Date: 2025-01-15 or 15/01/2025 (day/month/year).'],
    ['Amount: numbers only, e.g. 3.50 or 128000.'],
    ['Currency: USD or KHR (riel). Empty = USD.'],
    ['Category: one of the names below. Unknown names can be fixed before importing.'],
    ['Note: optional.'],
    ['Paid with: Cash, Bank or Credit card. Empty = Cash.'],
    [''],
    ['Categories for ' + ({ house: 'House', business: 'Business' }[book] || 'Personal') + ':'],
    ...names.map((n) => [n])
  ]);
  help['!cols'] = [{ wch: 70 }];
  XLSX.utils.book_append_sheet(wb, help, 'Help');
  const file = `${book}-expenses-template.${kind}`;
  XLSX.writeFile(wb, file, { bookType: kind === 'csv' ? 'csv' : 'xlsx' });
}

// ---------- Parse an uploaded file ----------
function parseDate(v) {
  if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate(), 12);
  if (typeof v === 'number' && v > 20000 && v < 80000) { // Excel serial number
    const d = new Date(Math.round((v - 25569) * 86400000));
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12);
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/); // day/month/year
  if (m) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return valid(y, +m[2], +m[1]); }
  return null;
  function valid(y, mo, d) {
    const dt = new Date(y, mo - 1, d, 12);
    return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? dt : null;
  }
}
function parseAmount(v) {
  if (typeof v === 'number') return { n: v, khr: false };
  const s = String(v ?? '').trim();
  const khr = /៛|riel|khr/i.test(s);
  const n = Number(s.replace(/[^0-9.\-]/g, ''));
  return { n: isFinite(n) ? n : NaN, khr };
}
function parseCurrency(v, khrHint) {
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return khrHint ? 'KHR' : 'USD';
  if (/khr|riel|៛/.test(s)) return 'KHR';
  if (/usd|\$|dollar/.test(s)) return 'USD';
  return null;
}

export async function parseFile(file, book, cats) {
  const XLSX = await loadXLSX();
  const buf = await file.arrayBuffer();
  // CSV: keep cells as text so dates like 12/08/2025 are read as day/month, not guessed.
  const isCSV = /\.csv$/i.test(file.name) || file.type === 'text/csv';
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, raw: isCSV });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  if (!rows.length) return { error: 'The file is empty.' };

  // Find the header row and columns (any order, any case)
  const want = { date: /^date|ថ្ងៃ|កាលបរិច្ឆេទ/i, amount: /^amount|ចំនួន|price|cost/i, currency: /^curr|រូបិយ/i, category: /^cat|ប្រភេទ/i, note: /^note|desc|detail|item|កំណត់/i, paid: /^paid|pay|method|បង់/i };
  let headerIdx = rows.findIndex((r) => r.some((c) => want.date.test(String(c).trim())) && r.some((c) => want.amount.test(String(c).trim())));
  if (headerIdx < 0) return { error: 'I couldn’t find the column titles. The first row needs at least "Date" and "Amount". Download the template to see the layout.' };
  const head = rows[headerIdx].map((c) => String(c).trim());
  const col = {};
  Object.entries(want).forEach(([k, re]) => { col[k] = head.findIndex((h) => re.test(h)); });

  const byName = new Map(cats.map((c) => [c.name.trim().toLowerCase(), c.id]));
  const out = [];
  rows.slice(headerIdx + 1).forEach((r, i) => {
    const rowNo = headerIdx + i + 2;
    if (r.every((c) => String(c).trim() === '')) return;
    const issues = [];
    const date = parseDate(r[col.date]);
    if (!date) issues.push('date not understood');
    else if (date > new Date()) issues.push('date is in the future');
    const a = parseAmount(r[col.amount]);
    if (!(a.n > 0)) issues.push('amount missing or not a number');
    const currency = parseCurrency(col.currency >= 0 ? r[col.currency] : '', a.khr);
    if (!currency) issues.push('currency must be USD or KHR');
    const catName = col.category >= 0 ? String(r[col.category]).trim() : '';
    const categoryId = byName.get(catName.toLowerCase()) || null;
    const note = col.note >= 0 ? String(r[col.note]).trim().slice(0, 80) : '';
    const pw = col.paid >= 0 ? String(r[col.paid]).trim().toLowerCase() : '';
    const paidWith = /card|credit|កាត/.test(pw) ? 'card' : /bank|aba|acleda|wing|transfer|ធនាគារ/.test(pw) ? 'bank' : 'cash';
    out.push({ rowNo, date, amount: a.n, currency, catName, categoryId, note, paidWith, issues });
  });
  return { rows: out, book };
}

// ---------- Export ----------
export async function exportExpenses(expenses, catName, bookFilter, subName = () => '', fileName = null) {
  const XLSX = await loadXLSX();
  const list = expenses.filter((e) => bookFilter === 'all' || e.book === bookFilter)
    .slice().sort((a, b) => a.date - b.date);
  const rows = [['Date', 'Book', 'Type', 'Category', 'Sub category', 'Note', 'Amount', 'Currency', 'Amount (USD)', 'Paid with', 'Source']];
  list.forEach((e) => rows.push([ymd(e.date), ({ house: 'House', business: 'Business' }[e.book] || 'Personal'), e.type === 'income' ? 'Money in' : 'Money out', catName(e.categoryId), subName(e), e.note || '',
    Number(e.amount), e.currency || 'USD', Number(e.amountUSD), ({ card: 'Credit card', bank: 'Bank' }[e.paidWith] || 'Cash'), e.source || 'manual']));
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 10 }, { wch: 11 }, { wch: 24 }, { wch: 18 }, { wch: 30 }, { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 13 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
  const name = bookFilter === 'all' ? 'all' : bookFilter;
  XLSX.writeFile(wb, fileName ? `${fileName}.xlsx` : `expenses-${name}-${ymd(new Date())}.xlsx`);
  return list.length;
}
