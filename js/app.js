import { firebaseConfig, SIGNUPS_OPEN } from './config.js';
import { logoMark } from './logo.js';
import { DEFAULT_CATEGORIES, COLORS, ICONS, BOOKS, bookLabel, catColor, catIcon, isHex } from './cats.js';
import { downloadTemplate, parseFile, exportExpenses } from './io.js';
import { tr, translateDOM, getLang, setLang, fmtDay, fmtDayShort, fmtMonth, fmtMonthShort } from './i18n.js';
import {
  initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, sendPasswordResetEmail,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, serverTimestamp, collection, addDoc, updateDoc, deleteDoc,
  query, orderBy, onSnapshot, writeBatch, runTransaction, Timestamp, getDocs
} from '../vendor/firebase-13.4.0.js';

const app = document.getElementById('app');
if (getLang() === 'km') {
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') { const v = tr(m.target.nodeValue); if (v !== m.target.nodeValue) m.target.nodeValue = v; }
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); const t2 = v && tr(v); if (v && t2 !== v) m.target.setAttribute(m.attributeName, t2); }
      else m.addedNodes.forEach((n) => {
        if (n.nodeType === 3) { if (!(n.parentElement && n.parentElement.closest('[data-notr]'))) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } }
        else if (n.nodeType === 1) translateDOM(n.parentElement || n);
      });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
}

// =====================================================================
// Helpers
// =====================================================================
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => app.querySelector(sel);
const $$ = (sel) => Array.from(app.querySelectorAll(sel));
const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0 = (n) => '$' + Math.round(Number(n || 0)).toLocaleString('en-US');
const riel = (n) => Math.round(Number(n || 0)).toLocaleString('en-US') + ' ៛';
const rielShort = (n) => { n = Number(n || 0); return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M ៛' : riel(n); };
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayYmd = () => ymd(new Date());
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); };
const noon = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const daysUntil = (d) => Math.round((noon(d) - noon(new Date())) / 86400000);
const monthLabel = (y, m) => fmtMonth(y, m);
const sameMonth = (d, y, m) => d.getFullYear() === y && d.getMonth() === m;
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
const deskMQ = window.matchMedia('(min-width: 768px)'); // sidebar layout from tablet width up; below that, the phone layout
const isDesk = () => deskMQ.matches;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function dayLabel(d) {
  const diff = -daysUntil(d);
  const base = fmtDay(d);
  if (diff === 0) return 'Today · ' + base;
  if (diff === 1) return 'Yesterday · ' + base;
  return base;
}
function shortDay(d) {
  const diff = -daysUntil(d);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return fmtDay(d);
}
const PAY = [['bank', 'Bank'], ['cash', 'Cash'], ['card', 'Credit card']];
const payLabel = (v) => (PAY.find((p) => p[0] === v) || PAY[0])[1];
function addedLabel(ms) {
  const d = new Date(ms);
  const t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const day = -daysUntil(d);
  if (day === 0) return `today ${t}`;
  if (day === 1) return `yesterday ${t}`;
  return fmtDayShort(d) + ' ' + t;
}
function inDays(n) { return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }

function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
}

// =====================================================================
// Theme (saved per device)
// =====================================================================
function getThemeChoice() { try { return localStorage.getItem('theme') || 'auto'; } catch (e) { return 'auto'; } }
function applyTheme() {
  const t = getThemeChoice();
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0A0A0A' : '#F5F6F8');
}
function setTheme(t) { try { localStorage.setItem('theme', t); } catch (e) {} applyTheme(); }
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); if (state.user) render(); });

// =====================================================================
// App icons
// =====================================================================
function icon(name, color = 'currentColor', size = 22) {
  const p = {
    home: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    history: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    house: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>',
    subs: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    sub: '<path d="M6 4v10a3 3 0 0 0 3 3h9M14 13l4 4-4 4"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z" stroke-linejoin="round"/><path d="M9 12l2 2 4-4"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/>',
    grip: '<circle cx="9" cy="6" r="1.4" fill="currentColor"/><circle cx="15" cy="6" r="1.4" fill="currentColor"/><circle cx="9" cy="12" r="1.4" fill="currentColor"/><circle cx="15" cy="12" r="1.4" fill="currentColor"/><circle cx="9" cy="18" r="1.4" fill="currentColor"/><circle cx="15" cy="18" r="1.4" fill="currentColor"/>',
    star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" stroke-linejoin="round"/>',
    starfill: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" stroke-linejoin="round"/>',
    chevdown: '<path d="M6 9l6 6 6-6"/>',
    chevup: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    equal: '<path d="M5 9h14M5 15h14"/>',
    pace: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-5"/>',
    barchart: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
    donut: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 4v4.5M19.5 15l-4.2-1.5"/>',
    business: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    left: '<path d="M15 6l-6 6 6 6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    back: '<path d="M9 5h11v14H9l-6-7zM12 9l5 6M17 9l-5 6"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3 3.6M6.5 6.6C3.7 8.4 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 5-1.4"/>'
  }[name];
  const sw = name === 'plus' ? 2.4 : 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// =====================================================================
// Not configured yet
// =====================================================================
const configured = !Object.values(firebaseConfig).some((v) => !v || v === 'PASTE_HERE');
if (!configured) {
  app.innerHTML = `<div class="login"><div class="logo">${logoMark(56)}</div><h1 class="title">Almost ready</h1>
    <p class="muted" style="font-size:15px;line-height:1.5">The app isn't connected to Firebase yet. Follow <b>SETUP.md</b>, then paste your Firebase settings into <b>js/config.js</b>.</p></div>`;
  throw new Error('Firebase config missing: fill in js/config.js');
}

// =====================================================================
// PWA: service worker + install prompt
// =====================================================================
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (state.user && currentRoute().name === 'settings') render(); });
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// =====================================================================
// Firebase + state
// =====================================================================
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
const db = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

const DEFAULT_SETTINGS = { mainCurrency: 'USD', rielRate: 4100, monthlyBudget: 800 };
const now = new Date();
const state = {
  user: null,
  settings: { ...DEFAULT_SETTINGS },
  cats: [], catById: {},
  expenses: [], loaded: false,
  subs: [], subsLoaded: false,
  sync: { state: 'checking', at: null },
  month: null, // set to the current pay month once settings are loaded
  hist: { q: '', cat: 'all', sub: 'all', pay: 'all', book: 'all', y: now.getFullYear(), m: now.getMonth() },
  houseRange: 'all',
  form: null, subForm: null,
  lastCat: { personal: null, house: null, business: null },
  bizRange: 'all', projTab: 'house',
  imp: { book: 'house', parsed: null, fileName: '', fallbackCat: null, busy: false, progress: '' },
  catBook: 'personal', newCat: null, editCat: null,
  returnTo: 'home'
};
let unsubs = [];

const userCol = (name) => collection(db, 'users', state.user.uid, name);

async function loadUser() {
  const ref = doc(db, 'users', state.user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().settings) state.settings = { ...DEFAULT_SETTINGS, ...snap.data().settings };
    state.settingsLoaded = true;
  } catch (e) { /* offline: keep defaults */ }
  state.sync = { state: 'checking', at: null }; refreshSync();
  const slow = setTimeout(() => { if (state.sync.state === 'checking') { state.sync.state = 'slow'; refreshSync(); } }, 10000);
  try {
    await setDoc(ref, { settings: state.settings, email: state.user.email, lastSeen: serverTimestamp() }, { merge: true });
    state.sync = { state: 'ok', at: new Date() };
  } catch (e) { state.sync = { state: 'error', at: null, msg: e.code || e.message }; }
  clearTimeout(slow);
  refreshSync();
}

function saveSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  setDoc(doc(db, 'users', state.user.uid), { settings: state.settings }, { merge: true })
    .catch((e) => toast('Not saved: ' + (e.code || e.message)));
  toast('Saved');
}

function listen() {
  unsubs.forEach((u) => u()); unsubs = [];
  let seeded = false;
  let addedSubsCat = false;
  unsubs.push(onSnapshot(query(userCol('categories'), orderBy('order')), (snap) => {
    if (snap.empty && !snap.metadata.fromCache && !seeded) {
      seeded = true;
      const b = writeBatch(db);
      DEFAULT_CATEGORIES.forEach((c) => { const { id, ...data } = c; b.set(doc(userCol('categories'), id), { ...data, hidden: false }); });
      b.commit().catch((e) => toast('Could not create categories: ' + (e.code || e.message)));
      return;
    }
    if (!snap.empty && !snap.metadata.fromCache && !addedSubsCat) {
      // Add default categories that came with later updates (Subscriptions, Business)
      const have = new Set(snap.docs.map((d) => d.id));
      const missing = DEFAULT_CATEGORIES.filter((c) => !have.has(c.id));
      if (missing.length) {
        addedSubsCat = true;
        const b = writeBatch(db);
        missing.forEach((c) => { const { id, ...data } = c; b.set(doc(userCol('categories'), id), { ...data, hidden: false }); });
        b.commit().catch(() => {});
      }
    }
    state.cats = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!state.cats.length) state.cats = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    state.catById = Object.fromEntries(state.cats.map((c) => [c.id, c]));
    render();
  }, (e) => toast('Categories: ' + (e.code || e.message))));

  unsubs.push(onSnapshot(query(userCol('expenses'), orderBy('date', 'desc')), (snap) => {
    state.expenses = snap.docs.map((d) => {
      const x = d.data();
      const date = x.date && x.date.toDate ? x.date.toDate() : new Date();
      const created = x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : Date.now();
      return { id: d.id, ...x, date, created };
    }).sort(entrySort);
    state.loaded = true;
    fixAddedDates();
    setTimeout(maybeBackup, 3000);
    render();
  }, (e) => toast('Expenses: ' + (e.code || e.message))));

  // Advisor tips, written by the Mac mini (Claude and Gemini); newest first
  // What the advisors have learned about you (they add notes from chats; you can edit them in Settings)
  state.notes = [];
  unsubs.push(onSnapshot(query(userCol('advisorNotes'), orderBy('createdAt', 'asc')), (snap) => {
    state.notes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!state.dragging && /settings/.test(location.hash)) render();
  }, () => {}));
  // Advisor chats, shown right under each tip on Home
  state.chats = { claude: [], gemini: [] };
  ['claude', 'gemini'].forEach((by) => unsubs.push(onSnapshot(query(collection(db, 'users', state.user.uid, 'chats', by, 'messages'), orderBy('createdAt', 'asc')), (snap) => {
    state.chats[by] = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    if (!state.dragging) render();
  }, () => {})));
  unsubs.push(onSnapshot(query(userCol('tips'), orderBy('createdAt', 'desc')), (snap) => {
    state.tips = snap.docs.slice(0, 60).map((d) => ({ id: d.id, ...d.data() }));
    if (!tipValid()) pickTip();
    if (!state.dragging) render();
  }, () => {}));

  unsubs.push(onSnapshot(userCol('subscriptions'), (snap) => {
    state.subs = snap.docs.map((d) => {
      const x = d.data();
      return { id: d.id, ...x, next: x.nextBillingDate && x.nextBillingDate.toDate ? x.nextBillingDate.toDate() : new Date() };
    }).sort((a, b) => a.next - b.next);
    state.subsLoaded = true;
    if (!snap.metadata.fromCache) processRenewals();
    remindRenewals();
    render();
  }, (e) => toast('Subscriptions: ' + (e.code || e.message))));
}

// =====================================================================
// Data helpers
// =====================================================================
const catsFor = (book, includeHidden = false) => state.cats.filter((c) => c.book === book && !c.deleted && (includeHidden || !c.hidden));
const cat = (id) => state.catById[id] || { name: 'Other', color: 'gray', icon: 'other' };
const inMonth = (book, y, m) => state.expenses.filter((e) => e.book === book && inPeriod(e, y, m));
const sum = (list) => list.reduce((s, e) => s + (e.type === 'income' ? 0 : (Number(e.amountUSD) || 0)), 0);
// Personal money in: business profit stays in the business, so it is never counted here
// Business spending is paid from Personal money (default, e.g. your own capital) or from Business money (profit kept in the business)
const paidFrom = (e) => (e.from === 'business' ? 'business' : 'personal');
const isBizSpend = (e) => e.book === 'business' && e.type !== 'income';
// Business cash: profit received minus what was paid from business money
function bizCash() {
  const biz = state.expenses.filter((e) => e.book === 'business');
  return received(biz) - biz.filter((e) => isBizSpend(e) && paidFrom(e) === 'business').reduce((t, e) => t + (e.amountUSD || 0), 0);
}
const FROM = [['personal', 'Personal money'], ['business', 'Business money']];
const receivedPersonal = (list) => list.reduce((s, e) => s + (e.type === 'income' && e.book !== 'business' ? (Number(e.amountUSD) || 0) : 0), 0);
const received = (list) => list.reduce((s, e) => s + (e.type === 'income' ? (Number(e.amountUSD) || 0) : 0), 0);
const isIncomeCat = (id) => cat(id).kind === 'income';
// Sub categories live on their category (subs: [{id, name}]); an entry may carry subId.
// They never split the charts: they are only for digging into one category.
const subsOf = (catId) => (cat(catId).subs || []);
const subName = (e) => { if (!e.subId) return ''; const x = subsOf(e.categoryId).find((s2) => s2.id === e.subId); return x ? x.name : ''; };
const newSubId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function saveSubs(catId, subs) {
  return updateDoc(doc(userCol('categories'), catId), { subs }).catch((e) => toast('Not saved: ' + (e.code || e.message)));
}
async function deleteSub(catId, subId) {
  const used = state.expenses.filter((e) => e.categoryId === catId && e.subId === subId);
  const name = (subsOf(catId).find((x) => x.id === subId) || {}).name || '';
  if (!confirm(tr(used.length ? `Delete "${name}"? ${plural(used.length, 'entry', 'entries')} will stay in ${cat(catId).name} without a sub category.` : `Delete "${name}"?`))) return false;
  try {
    for (let i = 0; i < used.length; i += 400) {
      const b = writeBatch(db);
      used.slice(i, i + 400).forEach((e) => b.update(doc(userCol('expenses'), e.id), { subId: null }));
      await b.commit();
    }
    await saveSubs(catId, subsOf(catId).filter((x) => x.id !== subId));
    toast('Sub category deleted');
  } catch (e) { toast('Not deleted: ' + (e.code || e.message)); }
  return true;
}
const rate = () => Number(state.settings.rielRate) || 4100;
const toUSD = (amount, currency) => currency === 'KHR' ? Math.round((Number(amount) / rate()) * 100) / 100 : Number(amount);

const BOOK_COLOR_DEFAULT = { house: 'slate', business: 'fuchsia' };
const bookColor = (b) => ((state.settings.bookColors || {})[b]) || BOOK_COLOR_DEFAULT[b];
const SLICES = { get __house() { return { name: 'House', color: bookColor('house'), icon: 'build' }; }, get __business() { return { name: 'Business', color: bookColor('business'), icon: 'coins' }; } };
function byCategory(list, groupHouse = false) {
  const map = {};
  list.forEach((e) => {
    if (e.type === 'income') return;
    const k = groupHouse && e.book !== 'personal' ? '__' + e.book : e.categoryId;
    map[k] = (map[k] || 0) + (Number(e.amountUSD) || 0);
  });
  return Object.entries(map).map(([id, v]) => ({ id, v, c: SLICES[id] || cat(id) })).sort((a, b) => b.v - a.v);
}
// Everything that left my pocket this month: Personal + House
// Pay months: a "month" runs from the chosen start day (e.g. 25 Nov – 24 Dec) and is named by the month it starts in.
// With start day 1 it is the normal calendar month.
const payStart = () => Math.min(28, Math.max(1, Number(state.settings.monthStart) || 1));
const periodStartDate = (y, m) => new Date(y, m, payStart());
function periodOf(d) {
  const st = payStart();
  return d.getDate() >= st ? { y: d.getFullYear(), m: d.getMonth() } : (() => { const p = new Date(d.getFullYear(), d.getMonth() - 1, 1); return { y: p.getFullYear(), m: p.getMonth() }; })();
}
const EARLY_PAY_DAYS = 10;
const isPayIncome = (e) => e.type === 'income' && (e.categoryId === 'p-salary' || e.categoryId === 'p-bonus');
// Salary or bonus that arrives up to 10 days before the start day counts for the coming pay month
function entryPeriod(e) {
  if (e.forPeriod) { const [y, m] = e.forPeriod.split('-').map(Number); return { y, m }; }
  return autoPeriod(e.date, isPayIncome(e));
}
function autoPeriod(date, payIncome) {
  const p = periodOf(date);
  if (payIncome && payStart() > 1) {
    const nx = new Date(p.y, p.m + 1, 1); const nextStart = periodStartDate(nx.getFullYear(), nx.getMonth());
    if ((nextStart - date) / 864e5 <= EARLY_PAY_DAYS && nextStart > date) return { y: nx.getFullYear(), m: nx.getMonth() };
  }
  return p;
}
const inPeriod = (e, y, m) => { const p = entryPeriod(e); return p.y === y && p.m === m; };
const allInMonth = (y, m) => state.expenses.filter((e) => inPeriod(e, y, m));
const periodDays = (y, m) => { const n = new Date(y, m + 1, 1); return Math.round((periodStartDate(n.getFullYear(), n.getMonth()) - periodStartDate(y, m)) / 864e5); };
const periodDayIndex = (y, m, d = new Date()) => Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - periodStartDate(y, m)) / 864e5) + 1;
function periodLabel(y, m) {
  if (payStart() === 1) return monthLabel(y, m);
  const a = periodStartDate(y, m), n = new Date(y, m + 1, 1), b = new Date(periodStartDate(n.getFullYear(), n.getMonth()) - 864e5);
  const dm = (d) => fmtDayShort(new Date(new Date().getFullYear(), d.getMonth(), d.getDate()));
  return `${dm(a)} – ${dm(b)}${b.getFullYear() !== new Date().getFullYear() ? ' ' + b.getFullYear() : ''}`;
}
// Short name for charts: the calendar month that holds most of the pay month
const periodShort = (y, m) => { const d = payStart() > 15 ? new Date(y, m + 1, 1) : new Date(y, m, 1); return monthLabel(d.getFullYear(), d.getMonth()).split(' ')[0].slice(0, 3); };

// Back-dated entries: "Added" uses the transaction's own date, keeping the time of day it was entered
// Monthly backup: once a month a full copy of everything is saved in your account (last 6 kept)
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
let backupRunning = false;
function backupData() {
  const plain = (x) => JSON.parse(JSON.stringify(x, (k, v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v)));
  return {
    v: 1, at: new Date().toISOString(),
    expenses: state.expenses.map((e) => plain({ ...e, date: e.date.toISOString(), created: new Date(e.created).toISOString() })),
    categories: plain(state.cats), subscriptions: plain(state.subs || []), settings: plain(state.settings)
  };
}
async function maybeBackup(force = false) {
  const key = monthKey();
  if (backupRunning || !state.user || !state.loaded || !state.settingsLoaded || !state.expenses.length) return;
  if (!force && state.settings.lastBackup === key) return;
  backupRunning = true;
  try {
    const json = JSON.stringify(backupData());
    const size = 700000, parts = Math.ceil(json.length / size);
    const col = userCol('backups');
    for (let i = 0; i < parts; i++) await setDoc(doc(col, `${key}-p${i}`), { data: json.slice(i * size, (i + 1) * size) });
    await setDoc(doc(col, key), { month: key, count: state.expenses.length, parts, createdAt: serverTimestamp() });
    saveSettings({ lastBackup: key });
    // keep the last 6 months
    const snap = await getDocs(col);
    const metas = snap.docs.filter((d) => !d.id.includes('-p')).map((d) => d.id).sort().reverse();
    for (const old of metas.slice(6)) {
      const m = snap.docs.find((d) => d.id === old).data();
      for (let i = 0; i < (m.parts || 1); i++) await deleteDoc(doc(col, `${old}-p${i}`));
      await deleteDoc(doc(col, old));
    }
    state.backups = undefined; // the list reloads next time Settings opens
    if (location.hash === '#settings') { state.backups = null; loadBackups(); }
    if (force) toast('Backup saved');
  } catch (e) { if (force) toast('Backup failed: ' + (e.code || e.message)); }
  backupRunning = false;
}
async function loadBackups() {
  try {
    const snap = await getDocs(userCol('backups'));
    state.backups = snap.docs.filter((d) => !d.id.includes('-p')).map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.id < b.id ? 1 : -1));
  } catch (e) { state.backups = []; }
  if (location.hash === '#settings') render();
}
async function downloadBackup(id) {
  try {
    const meta = (state.backups || []).find((b) => b.id === id); if (!meta) return;
    let json = '';
    for (let i = 0; i < (meta.parts || 1); i++) { const d = await getDoc(doc(userCol('backups'), `${id}-p${i}`)); json += (d.data() || {}).data || ''; }
    const data = JSON.parse(json);
    const cats = Object.fromEntries((data.categories || []).map((c) => [c.id, c]));
    const list = (data.expenses || []).map((e) => ({ ...e, date: new Date(e.date) }));
    const subN = (e) => { const c = cats[e.categoryId]; const x = c && (c.subs || []).find((y) => y.id === e.subId); return x ? x.name : ''; };
    await exportExpenses(list, (cid) => (cats[cid] || {}).name || '', 'all', subN, `My Money backup ${id}`);
  } catch (e) { toast('Could not download: ' + (e.code || e.message)); }
}
let addedFixRunning = false;
async function fixAddedDates() {
  if (addedFixRunning || !state.settingsLoaded || state.settings.addedFixV1) return;
  const day = (t) => { const d = new Date(t); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); };
  const todo = state.expenses.filter((e) => e.createdAt && day(e.created) > day(e.date.getTime()));
  addedFixRunning = true;
  try {
    for (let i = 0; i < todo.length; i += 400) {
      const b = writeBatch(db);
      todo.slice(i, i + 400).forEach((e) => {
        const c = new Date(e.created), d = new Date(e.date);
        d.setHours(c.getHours(), c.getMinutes(), c.getSeconds(), 0);
        b.update(doc(userCol('expenses'), e.id), { createdAt: Timestamp.fromDate(d) });
      });
      await b.commit();
    }
    saveSettings({ addedFixV1: true });
  } catch (e) { /* try again next time */ }
  addedFixRunning = false;
}
function addedStamp(dateYmd, timeFrom = new Date()) {
  if (dateYmd >= todayYmd()) return null;
  const d = parseYmd(dateYmd);
  d.setHours(timeFrom.getHours(), timeFrom.getMinutes(), timeFrom.getSeconds(), 0);
  return Timestamp.fromDate(d);
}
// Newest day first; inside a day, the order you dragged (pos), entries without one on top, newest added first
const dayNum = (d) => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
function entrySort(a, b) {
  return (dayNum(b.date) - dayNum(a.date))
    || ((a.pos ?? -1e15) - (b.pos ?? -1e15))
    || (b.created - a.created);
}
function saveExpense(f) {
  const amount = Number(f.amount);
  const data = {
    book: f.book, date: Timestamp.fromDate(parseYmd(f.date)), amount, currency: f.currency,
    rateUsed: rate(), amountUSD: toUSD(amount, f.currency), forPeriod: f.forPeriod || null, categoryId: f.categoryId, subId: (f.subId && subsOf(f.categoryId).some((x) => x.id === f.subId)) ? f.subId : null, note: (f.note || '').trim(),
    type: isIncomeCat(f.categoryId) ? 'income' : 'expense', paidWith: isIncomeCat(f.categoryId) ? 'bank' : (f.paidWith || 'bank'), updatedAt: serverTimestamp(),
    from: f.book === 'business' && !isIncomeCat(f.categoryId) ? (f.from || 'personal') : null
  };
  if (!isIncomeCat(f.categoryId)) state.lastCat[f.book] = f.categoryId;
  if (!isIncomeCat(f.categoryId)) state.lastPay = f.paidWith || 'bank';
  let p;
  if (f.id) {
    const old = state.expenses.find((x) => x.id === f.id);
    const st = old && ymd(old.date) !== f.date ? addedStamp(f.date, new Date(old.created)) : null;
    p = updateDoc(doc(userCol('expenses'), f.id), st ? { ...data, createdAt: st } : data);
  } else {
    const bill = f.billFor ? state.subs.find((x) => x.id === f.billFor) : null;
    p = addDoc(userCol('expenses'), { ...data, source: bill ? 'bill' : 'manual', ...(bill ? { subscriptionId: bill.id } : {}), createdAt: addedStamp(f.date) || serverTimestamp() });
    if (bill) advanceBill(bill.id);
  }
  p.catch((e) => toast('Not saved: ' + (e.code || e.message)));
  toast(f.id ? 'Updated' : isIncomeCat(f.categoryId) ? 'Income saved' : 'Expense saved');
}

function removeExpense(id) {
  const e = state.expenses.find((x) => x.id === id);
  if (!e) return;
  if (!confirm(tr(`Delete "${e.note || cat(e.categoryId).name}" (${usd(e.amountUSD)})? This can't be undone.`))) return false;
  deleteDoc(doc(userCol('expenses'), id)).catch((err) => toast('Not deleted: ' + (err.code || err.message)));
  toast('Expense deleted');
  return true;
}

// The 4 categories shown on the Add screen: the user's picks, else the 4 used most
const FAV_MAX = 4;
function favCats(book) {
  const out = catsOfKind(book, 'expense');
  const picked = ((state.settings.favCats || {})[book] || []).filter((id) => out.some((c) => c.id === id));
  let ids = picked.slice(0, FAV_MAX);
  if (!ids.length) {
    const n = {}; state.expenses.forEach((e) => { if (e.book === book) n[e.categoryId] = (n[e.categoryId] || 0) + 1; });
    ids = out.slice().sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0) || (a.order || 0) - (b.order || 0)).slice(0, FAV_MAX).map((c) => c.id);
  }
  // shown in the order arranged in Settings → Categories
  return out.filter((c) => ids.includes(c.id)).map((c) => c.id);
}
const kindOf = (catId) => (isIncomeCat(catId) ? 'income' : 'expense');
const catsOfKind = (book, kind) => catsFor(book).filter((c) => (c.kind === 'income') === (kind === 'income'));
const firstOfKind = (book, kind) => {
  const last = state.lastCat[book];
  if (last && state.catById[last] && kindOf(last) === kind && catsFor(book).some((c) => c.id === last)) return last;
  return (catsOfKind(book, kind)[0] || {}).id || null;
};
function newForm(book = 'personal', id = null, kind = 'expense') {
  if (id) {
    const e = state.expenses.find((x) => x.id === id);
    if (e) return { id, kind: kindOf(e.categoryId), book: e.book, amountStr: e.currency === 'KHR' ? String(Math.round(e.amount)) : Number(e.amount).toFixed(2).replace(/\.00$/, ''), currency: e.currency || 'USD', categoryId: e.categoryId, subId: e.subId || null, forPeriod: e.forPeriod || null, note: e.note || '', date: ymd(e.date), paidWith: e.paidWith || 'cash', from: e.from || 'personal' };
  }
  return { id: null, kind, book, amountStr: '', categoryId: firstOfKind(book, kind), currency: 'USD', note: '', date: todayYmd(), paidWith: state.lastPay || 'bank', from: bizCash() > 0 ? 'business' : 'personal' };
}

// =====================================================================
// Subscriptions: maths + automatic renewals
// =====================================================================
function addCycle(d, cycle, anchorDay) {
  const y = d.getFullYear() + (cycle === 'yearly' ? 1 : 0);
  const m = d.getMonth() + (cycle === 'yearly' ? 0 : 1);
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(anchorDay || d.getDate(), last), 12);
}
// Regular payment kinds: subscription (default), rent, loan, bill (a bill's amount changes, so you type it each time)
// Where a subscription is billed, so you know where to manage or cancel it
const VIA = [['bank', 'Bank'], ['apple', 'App Store'], ['google', 'Play Store'], ['web', 'Website']];
const VIA_MANAGE = { apple: 'https://apps.apple.com/account/subscriptions', google: 'https://play.google.com/store/account/subscriptions' };
function viaPill(s) {
  const v = VIA.find((x) => x[0] === s.via);
  if (!v) return '<span class="pill via-unset">Not set</span>';
  const ic = { apple: '<path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.7 0 0-2.5-1-2.5-3.6zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1.1.1 2.2-.6 2.8-1.4z" fill="currentColor" stroke="none"/>',
    google: '<path d="M5 3.5l11 8.5-11 8.5z" stroke-linejoin="round"/><path d="M5 3.5l8.5 8.5M5 20.5l8.5-8.5"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
    bank: '<path d="M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18" stroke-linejoin="round"/>' }[v[0]];
  return `<span class="pill via-${v[0]}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${ic}</svg>${v[1]}</span>`;
}
const RKINDS = [['subscription', 'Subscription'], ['rent', 'Rent'], ['loan', 'Loan'], ['bill', 'Bill']];
const kindOfSub = (s) => s.kind || 'subscription';
const kindName = (k) => (RKINDS.find((x) => x[0] === k) || RKINDS[0])[1];
// Loan: what is left = balance when added − payments made since then
function loanInfo(s) {
  if (kindOfSub(s) !== 'loan' || !(Number(s.loanLeft) > 0)) return null;
  const since = s.loanSince ? parseYmd(s.loanSince) : new Date(0);
  const paid = state.expenses.filter((e) => e.subscriptionId === s.id && e.date >= since).reduce((t, e) => t + (e.amountUSD || 0), 0);
  const start = toUSD(Number(s.loanLeft), s.currency);
  const left = Math.max(0, start - paid);
  const per = toUSD(s.amount, s.currency) || 1;
  return { start, paid, left, togo: Math.ceil(left / per - 1e-9), pct: start ? Math.min(100, paid / start * 100) : 0 };
}
const subMonthlyUSD = (s) => toUSD(s.amount, s.currency) / (s.cycle === 'yearly' ? 12 : 1);
const activeSubs = () => state.subs.filter((s) => (s.status || 'active') === 'active');

let renewing = false;
async function processRenewals() {
  if (renewing || !state.user) return;
  const today = noon(new Date());
  const due = activeSubs().filter((s) => noon(s.next) <= today && kindOfSub(s) !== 'bill' && !(loanInfo(s) && loanInfo(s).left <= 0));
  if (!due.length) return;
  renewing = true;
  let added = 0;
  for (const s of due) {
    try {
      added += await runTransaction(db, async (tx) => {
        const sref = doc(userCol('subscriptions'), s.id);
        const snap = await tx.get(sref);
        if (!snap.exists()) return 0;
        const sd = snap.data();
        if ((sd.status || 'active') !== 'active') return 0;
        let next = sd.nextBillingDate.toDate();
        const dates = [];
        while (noon(next) <= today && dates.length < 36) { dates.push(noon(next)); next = addCycle(next, sd.cycle, sd.anchorDay); }
        if (!dates.length) return 0;
        // Fixed ids make each renewal unique, so it can never be added twice.
        const refs = dates.map((d) => doc(userCol('expenses'), `sub_${s.id}_${ymd(d)}`));
        const exists = [];
        for (const r of refs) exists.push((await tx.get(r)).exists());
        let n = 0;
        refs.forEach((r, i) => {
          if (exists[i]) return;
          n++;
          tx.set(r, {
            book: sd.book || 'personal', date: Timestamp.fromDate(dates[i]), amount: Number(sd.amount), currency: sd.currency || 'USD',
            rateUsed: rate(), amountUSD: toUSD(sd.amount, sd.currency), categoryId: sd.categoryId, note: sd.name,
            source: 'subscription', subscriptionId: s.id, paidWith: sd.paidWith || 'card', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
        });
        tx.update(sref, { nextBillingDate: Timestamp.fromDate(noon(next)) });
        return n;
      });
    } catch (e) { /* offline or busy: try again next time the app opens */ }
  }
  renewing = false;
  if (added) toast(`${plural(added, 'subscription renewal', 'subscription renewals')} added to expenses`);
}

function remindRenewals() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const key = 'reminded-' + todayYmd();
  let done = {};
  try { done = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
  activeSubs().filter((s) => s.remind !== false && daysUntil(s.next) === 1 && !done[s.id]).forEach((s) => {
    try { new Notification(tr(`${s.name} renews tomorrow`), { body: `${s.currency === 'KHR' ? riel(s.amount) : usd(s.amount)} · ${s.cycle === 'yearly' ? 'yearly' : 'monthly'}`, icon: 'icons/icon-192.png' }); } catch (e) {}
    done[s.id] = 1;
  });
  try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) {}
}

function newSubForm(id = null) {
  if (id) {
    const s = state.subs.find((x) => x.id === id);
    if (s) return { id, name: s.name, amountStr: String(s.amount), currency: s.currency || 'USD', cycle: s.cycle || 'monthly', date: ymd(s.next), book: s.book || 'personal', categoryId: s.categoryId, remind: s.remind !== false, status: s.status || 'active', paidWith: s.paidWith || 'card', kind: kindOfSub(s), via: s.via || null, loanLeftStr: s.loanLeft ? String(s.loanLeft) : '', loanSince: s.loanSince || null };
  }
  const bills = catsFor('personal').find((c) => c.id === 'p-subs') || catsFor('personal').find((c) => c.id === 'p-bills') || catsFor('personal')[0] || {};
  const d = new Date(); d.setMonth(d.getMonth() + 1);
  return { id: null, name: '', amountStr: '', currency: 'USD', cycle: 'monthly', date: ymd(d), book: 'personal', categoryId: bills.id, remind: true, status: 'active', paidWith: 'bank', kind: state.newSubKind || 'subscription', via: 'bank', loanLeftStr: '' };
}

// =====================================================================
// Login
// =====================================================================
function renderLogin(mode = 'signin', message = '') {
  const isNew = mode === 'signup';
  app.className = 'app';
  app.innerHTML = `
    <form class="login" id="loginForm" novalidate>
      <button type="button" class="lang-toggle" id="langToggle" data-notr>${getLang() === 'km' ? 'English' : 'ខ្មែរ'}</button>
      <div class="logo">${logoMark(56)}</div>
      <div>
        <h1 class="title" style="margin:0">${isNew ? 'Create your account' : 'Welcome back'}</h1>
        <p class="muted" style="margin:6px 0 0">${isNew ? 'Do this once. Then sign in with it on your phone and office PC.' : 'Sign in to see your expenses.'}</p>
      </div>
      <label class="field"><span>Email</span><input id="email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Password</span><input id="password" type="password" autocomplete="${isNew ? 'new-password' : 'current-password'}" minlength="6" required></label>
      <div class="error" id="loginError" role="alert">${esc(message)}</div>
      <button class="btn" type="submit" id="loginBtn">${isNew ? 'Create account' : 'Sign in'}</button>
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap">
        ${SIGNUPS_OPEN || isNew ? `<button class="link-btn" type="button" id="switchMode">${isNew ? 'I already have an account' : 'First time? Create account'}</button>` : '<span class="muted" style="font-size:13px">New here? Ask the app owner to add you.</span>'}
        ${isNew ? '' : '<button class="link-btn" type="button" id="forgot">Forgot password?</button>'}
      </div>
    </form>`;
  const sm = $('#switchMode'); if (sm) sm.onclick = () => renderLogin(isNew ? 'signin' : 'signup');
  $('#langToggle').onclick = () => { setLang(getLang() === 'km' ? 'en' : 'km'); location.reload(); };
  if (!isNew) {
    $('#forgot').onclick = async () => {
      const email = $('#email').value.trim();
      if (!email) { $('#loginError').textContent = 'Type your email first, then tap "Forgot password?".'; return; }
      try { await sendPasswordResetEmail(auth, email); $('#loginError').textContent = 'Password reset email sent. Check your inbox.'; }
      catch (e) { $('#loginError').textContent = friendlyError(e); }
    };
  }
  $('#loginForm').onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = $('#loginBtn'); btn.disabled = true; $('#loginError').textContent = '';
    try {
      if (isNew) await createUserWithEmailAndPassword(auth, $('#email').value.trim(), $('#password').value);
      else await signInWithEmailAndPassword(auth, $('#email').value.trim(), $('#password').value);
    } catch (e) { $('#loginError').textContent = friendlyError(e); btn.disabled = false; }
  };
}

function friendlyError(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/invalid-email': 'That email doesn’t look right.',
    'auth/missing-password': 'Type your password.',
    'auth/weak-password': 'Use at least 6 characters for the password.',
    'auth/email-already-in-use': 'This email already has an account. Tap "I already have an account".',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with this email yet.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    'auth/network-request-failed': 'Can’t reach Firebase. Check the internet connection.',
    'auth/operation-not-allowed': 'Email/password sign-in is off in Firebase.',
    'auth/admin-restricted-operation': 'New accounts are turned off in Firebase.'
  };
  return map[code] || ('Something went wrong: ' + (code || e.message || e));
}

// =====================================================================
// Shared pieces
// =====================================================================
function syncHTML() {
  const s = state.sync;
  if (s.state === 'ok') return `<span class="status ok"><span class="dot"></span>Connected · saved to Firebase at ${s.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>`;
  if (s.state === 'slow') return '<span class="status bad"><span class="dot"></span>Can’t reach Firebase yet. Still trying…</span>';
  if (s.state === 'error') return `<span class="status bad"><span class="dot"></span>Firebase refused the save (${esc(s.msg)}).</span>`;
  return '<span class="status" style="color:var(--text-2)"><span class="dot"></span>Checking connection…</span>';
}
function refreshSync() { const el = document.getElementById('sync'); if (el) el.innerHTML = syncHTML(); }

function catTile(c, size = 40, iconSize = 20, radius = 12) {
  const col = catColor(c.color, isDark());
  return `<span class="tile" style="width:${size}px;height:${size}px;border-radius:${radius}px;background:${col.tint}">${catIcon(c.icon, col.ink, iconSize)}</span>`;
}
function catChip(c) {
  const col = catColor(c.color, isDark());
  return `<span class="chip" style="background:${col.tint};color:${col.ink}"><span class="dot" style="background:${col.fg}"></span>${esc(c.name)}</span>`;
}
function amtHTML(e) { return e.type === 'income' ? `<span class="amt-in">+${usd(e.amountUSD)}</span>` : `−${usd(e.amountUSD)}`; }
function amountSub(e) { return e.currency === 'KHR' ? `paid ${riel(e.amount)}` : ''; }

function monthSwitcher(id) {
  return `<div class="month-switch">
    <button class="round-btn" type="button" data-month="${id}:-1" aria-label="Previous month">${icon('left', 'currentColor', 18)}</button>
    <h1 class="title" style="margin:0">${periodLabel(state.month.y, state.month.m)}</h1>
    <button class="round-btn" type="button" data-month="${id}:1" aria-label="Next month">${icon('right', 'currentColor', 18)}</button>
  </div>`;
}
function shiftMonth(obj, d) { const dt = new Date(obj.y, obj.m + d, 1); obj.y = dt.getFullYear(); obj.m = dt.getMonth(); }

// Category chart: rounded donut or bars (switch saved per device), list with icons, bars and percentages.
// period: { y, m } for a month, or 'all' — used when a category is tapped to open History.
const chartType = () => { try { return localStorage.getItem('chart') === 'bar' ? 'bar' : 'donut'; } catch (e) { return 'donut'; } };
function moneyParts(v) {
  const s = v >= 10000 ? usd0(v) : usd(v);
  const i = s.lastIndexOf('.');
  return i > 0 ? `${s.slice(0, i)}<span class="cents">${s.slice(i)}</span>` : s;
}
// ---- Advisor tip box: one Claude tip and one Gemini tip side by side, new ones each time the app opens ----
const ADVISORS = { claude: { name: 'Claude', color: '#D97757', tint: 'rgba(217,119,87,0.14)' }, gemini: { name: 'Gemini', color: '#3B7BF5', tint: 'rgba(59,123,245,0.13)' } };
function lsGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
function pickTip() {
  const seen = lsGet('tipSeen', {});
  state.tipPick = state.tipPick || {};
  for (const by of ['claude', 'gemini']) {
    const all = (state.tips || []).filter((t) => t.text && t.by === by);
    const pool = all.filter((t) => t.id !== state.tipPick[by]);
    const list = pool.length ? pool : all;
    // never-seen first, then the one seen longest ago; newest wins a tie
    const t = list.slice().sort((x, y) => (seen[x.id] || 0) - (seen[y.id] || 0) || ((y.createdAt && y.createdAt.seconds) || 0) - ((x.createdAt && x.createdAt.seconds) || 0))[0];
    state.tipPick[by] = t ? t.id : null;
    if (t) seen[t.id] = Date.now();
  }
  lsSet('tipSeen', seen);
}
// every advisor that has tips must have one picked (tips can arrive one by one)
const tipValid = () => ['claude', 'gemini'].every((by) => { const id = state.tipPick && state.tipPick[by]; const has = (state.tips || []).some((t) => t.by === by && t.text); return id ? (state.tips || []).some((t) => t.id === id) : !has; });
function tipCard() {
  const picks = ['claude', 'gemini'].map((by) => (state.tips || []).find((x) => state.tipPick && x.id === state.tipPick[by])).filter(Boolean);
  if (!picks.length) return '';
  const score = (by) => (state.tips || []).filter((x) => x.by === by && x.rating === 1).length;
  const rated = (state.tips || []).some((x) => x.rating);
  const thumb = (up) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${up ? '' : 'style="transform:rotate(180deg)"'}><path d="M7 10v11H4V10zM7 10l4-7c1.7 0 2.6 1.1 2.3 2.7L12.7 9H19a2 2 0 0 1 2 2.3l-1.2 7.5A2.5 2.5 0 0 1 17.3 21H7"/></svg>`;
  const panel = (t) => { const a = ADVISORS[t.by]; return `<div class="tip-panel" style="--adv:${a.color};--adv-tint:${a.tint}">
      <span class="pill tip-by">${a.name}</span>
      <div class="tip-text" data-notr>${esc(getLang() === 'km' && t.textKm ? t.textKm : t.text)}</div>
      <div class="tip-foot"><span class="muted tip-ask">Helpful?</span>
        <button type="button" class="tip-rate" data-tiprate="1" data-tipid="${t.id}" aria-pressed="${t.rating === 1}" aria-label="Helpful">${thumb(true)}</button>
        <button type="button" class="tip-rate" data-tiprate="-1" data-tipid="${t.id}" aria-pressed="${t.rating === -1}" aria-label="Not helpful">${thumb(false)}</button>
        </div>
      ${tipConvo(t)}
    </div>`; };
  // Folded every time the app opens; opens by itself only while one of your questions is being answered
  const waitingQ = ['claude', 'gemini'].some((by) => { const l = [...((state.chats && state.chats[by]) || [])].reverse().find((m) => m.role === 'user'); return l && (l.status === 'pending' || l.status === 'working'); });
  const open = state.tipsOpen === undefined ? waitingQ : state.tipsOpen;
  const chev = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transition:transform .2s;transform:rotate(${open ? 180 : 0}deg)"><path d="M6 9l6 6 6-6"/></svg>`;
  return `<div class="card tip-card ${open ? '' : 'collapsed'}">
    <div class="tip-head" data-tiptoggle role="button" tabindex="0" aria-expanded="${open}"><span class="tip-ic"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg></span>
      <span class="tip-title">Money tips</span>
      ${rated ? `<span class="tip-score" title="Tips you marked helpful"><span class="dot" style="background:${ADVISORS.claude.color}"></span>Claude ${score('claude')}<span class="dot" style="background:${ADVISORS.gemini.color};margin-left:6px"></span>Gemini ${score('gemini')}${thumb(true).replace('width="16" height="16"', 'width="13" height="13"')}</span>` : ''}
      ${open ? `<button type="button" class="tip-next" data-tipnext aria-label="Next tips"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>` : ''}<span class="tip-toggle" aria-hidden="true">${chev}</span></div>
    ${open ? `<div class="tip-panels">${picks.map(panel).join('')}</div>` : ''}
  </div>`;
}
// The conversation and a ready-to-type box under each tip
function tipConvo(t) {
  const msgs = (state.chats && state.chats[t.by]) || [];
  const a = ADVISORS[t.by];
  const last = [...msgs].reverse().find((m) => m.role === 'user');
  const waiting = last && (last.status === 'pending' || last.status === 'working');
  const age = last && last.createdAt && last.createdAt.toMillis ? (Date.now() - last.createdAt.toMillis()) / 1000 : 0;
  const bubbles = msgs.map((m) => `<div class="cm ${m.role === 'user' ? 'me' : 'ai'}"><div class="cm-b" data-notr>${esc(m.text || '')}</div></div>`).join('');
  const note = waiting ? `<div class="cm ai"><div class="cm-b typing"><span></span><span></span><span></span></div></div>${age > 120 ? '<div class="chat-note">Still waiting. Is your Mac mini on? It answers when it is.</div>' : ''}`
    : last && last.status === 'error' ? '<div class="chat-note">Couldn’t answer that one. Try asking again.</div>' : '';
  return `${bubbles || note ? `<div class="tip-convo" data-convo="${t.by}">${bubbles}${note}</div>` : ''}
    <form class="tip-askform" data-tipask="${t.by}" data-tipid="${t.id}">
      <textarea class="tip-input" id="tipInput-${t.by}" rows="1" placeholder="Ask ${a.name}…"></textarea>
      <button type="button" class="tip-icon" data-tipchat="${t.by}" data-tipid="${t.id}" aria-label="Open bigger chat" title="Open bigger chat"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></button>
      <button type="submit" class="tip-send" aria-label="Send" ${waiting ? 'disabled' : ''}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
    </form>`;
}
function sendAdvisor(by, text, tip) {
  const msgs = (state.chats && state.chats[by]) || [];
  return addDoc(collection(db, 'users', state.user.uid, 'chats', by, 'messages'), {
    role: 'user', text, status: 'pending', lang: getLang(), createdAt: serverTimestamp(),
    ...(tip && !msgs.length ? { tip: tip.text } : {})
  }).catch((err) => toast('Not sent: ' + (err.code || err.message)));
}

function bindTip() {
  $$('[data-convo]').forEach((c) => { c.scrollTop = c.scrollHeight; });
  $$('form[data-tipask]').forEach((f) => {
    const ta = f.querySelector('textarea');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
    grow(); ta.oninput = grow;
    ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = (e) => {
      e.preventDefault();
      const text = ta.value.trim(); const by = f.dataset.tipask;
      const msgs = state.chats[by] || []; const last = [...msgs].reverse().find((m) => m.role === 'user');
      if (!text || (last && (last.status === 'pending' || last.status === 'working'))) return;
      ta.value = ''; grow();
      sendAdvisor(by, text, (state.tips || []).find((x) => x.id === f.dataset.tipid));
    };
  });
  const n = $('[data-tipnext]'); if (n) n.onclick = (e) => { e.stopPropagation(); pickTip(); render(); };
  const tg = $('[data-tiptoggle]');
  if (tg) { const flip = () => { state.tipsOpen = tg.getAttribute('aria-expanded') !== 'true'; render(); }; tg.onclick = flip; tg.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } }; }
  $$('[data-tipchat]').forEach((b) => { b.onclick = () => { const t = (state.tips || []).find((x) => x.id === b.dataset.tipid); openChat(b.dataset.tipchat, t); }; });
  $$('[data-tiprate]').forEach((b) => { b.onclick = () => {
    const t = (state.tips || []).find((x) => x.id === b.dataset.tipid); if (!t) return;
    const v = Number(b.dataset.tiprate); const nv = t.rating === v ? null : v;
    t.rating = nv; render();
    updateDoc(doc(userCol('tips'), t.id), { rating: nv, ratedAt: serverTimestamp() }).catch((e) => toast('Not saved: ' + (e.code || e.message)));
  }; });
}

// ---- Advisor chat: talk to Claude or Gemini about your money. The Mac mini answers (chat.mjs), usually in 10–60 seconds ----
const chat = { by: null, tip: null, msgs: [], unsub: null, draft: '', sending: false };
function chatRoot() {
  let el = document.getElementById('chatRoot');
  if (!el) { el = document.createElement('div'); el.id = 'chatRoot'; document.body.appendChild(el); }
  return el;
}
function openChat(by, tip) {
  closeChat(true);
  Object.assign(chat, { by, tip: tip || null, msgs: [], draft: '', sending: false });
  const col = collection(db, 'users', state.user.uid, 'chats', by, 'messages');
  chat.unsub = onSnapshot(query(col, orderBy('createdAt', 'asc')), (snap) => {
    chat.msgs = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    renderChat();
  }, (e) => toast('Chat: ' + (e.code || e.message)));
  renderChat(true);
  document.addEventListener('keydown', chatKeys);
}
function closeChat(quiet) {
  if (chat.unsub) chat.unsub();
  chat.unsub = null; chat.by = null;
  const el = document.getElementById('chatRoot'); if (el) el.innerHTML = '';
  document.removeEventListener('keydown', chatKeys);
  if (!quiet) document.body.classList.remove('chat-open');
}
function chatKeys(e) { if (e.key === 'Escape') closeChat(); }
function renderChat(focus) {
  if (!chat.by) return;
  const a = ADVISORS[chat.by];
  const root = chatRoot();
  const inp = root.querySelector('#chatInput');
  if (inp) chat.draft = inp.value;
  const last = [...chat.msgs].reverse().find((m) => m.role === 'user');
  const waiting = last && (last.status === 'pending' || last.status === 'working');
  const ageSec = last && last.createdAt && last.createdAt.toMillis ? (Date.now() - last.createdAt.toMillis()) / 1000 : 0;
  const bubbles = chat.msgs.map((m) => `<div class="cm ${m.role === 'user' ? 'me' : 'ai'}"><div class="cm-b" data-notr>${esc(m.text || '')}</div></div>`).join('');
  const status = waiting
    ? `<div class="cm ai"><div class="cm-b typing"><span></span><span></span><span></span></div></div>${ageSec > 120 ? '<div class="chat-note">Still waiting. Is your Mac mini on? It answers when it is.</div>' : ''}`
    : last && last.status === 'error' ? '<div class="chat-note">Couldn’t answer that one. Try asking again.</div>' : '';
  const empty = !chat.msgs.length ? `<div class="chat-empty">${chat.tip ? `<div class="chat-tip"><span class="muted">About this tip</span><div data-notr>${esc(getLang() === 'km' && chat.tip.textKm ? chat.tip.textKm : chat.tip.text)}</div></div>` : ''}<div class="muted">Ask ${a.name} anything about your money. Answers come from your Mac mini, usually within a minute.</div></div>` : '';
  root.innerHTML = `<div class="chat-scrim" data-chatclose></div>
    <div class="chat-sheet card" role="dialog" aria-label="Chat with ${a.name}" style="--adv:${a.color};--adv-tint:${a.tint}">
      <div class="chat-head"><span class="pill tip-by">${a.name}</span><span class="chat-title">Money chat</span>
        <button type="button" class="tip-next" data-chatclose aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="chat-body" id="chatBody">${empty}${bubbles}${status}</div>
      <form class="chat-form" id="chatForm"><textarea id="chatInput" rows="1" placeholder="${chat.tip && !chat.msgs.length ? 'Ask about this tip…' : `Message ${a.name}…`}"></textarea>
        <button class="btn chat-send" type="submit" aria-label="Send" ${waiting ? 'disabled' : ''}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>
    </div>`;
  document.body.classList.add('chat-open');
  const ta = root.querySelector('#chatInput');
  ta.value = chat.draft;
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; };
  grow(); ta.oninput = grow;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); root.querySelector('#chatForm').requestSubmit(); } };
  if (focus || inp === document.activeElement || !inp) ta.focus();
  const body = root.querySelector('#chatBody'); body.scrollTop = body.scrollHeight;
  root.querySelectorAll('[data-chatclose]').forEach((x) => { x.onclick = () => closeChat(); });
  root.querySelector('#chatForm').onsubmit = (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text || waiting || chat.sending) return;
    chat.sending = true; chat.draft = ''; ta.value = '';
    sendAdvisor(chat.by, text, chat.tip).finally(() => { chat.sending = false; });
  };
}
setInterval(() => {
  const w = (by) => { const l = [...((state.chats && state.chats[by]) || [])].reverse().find((m) => m.role === 'user'); return l && (l.status === 'pending' || l.status === 'working'); };
  if (state.user && (w('claude') || w('gemini')) && document.querySelector('.tip-card')) render();
}, 30000);
setInterval(() => { if (chat.by) { const l = [...chat.msgs].reverse().find((m) => m.role === 'user'); if (l && (l.status === 'pending' || l.status === 'working')) renderChat(); } }, 30000);

// ---- Money goals: savings goals, risk comfort and investing knowledge. Shown on Home and read by both advisors ----
const RISKS = [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['unsure', 'Not sure yet']];
const KNOWS = [['new', 'New to it'], ['some', 'Some'], ['experienced', 'Experienced']];
const goalsOf = () => (state.settings.goals && state.settings.goals.items) || [];
function goalMonthsLeft(by) {
  if (!/^\d{4}-\d{2}$/.test(by || '')) return null;
  const [gy, gm] = by.split('-').map(Number); const n = new Date();
  return Math.max(1, (gy - n.getFullYear()) * 12 + (gm - (n.getMonth() + 1)));
}
const goalByLabel = (by) => { const [y, m] = (by || '').split('-').map(Number); return y && m ? fmtMonthShort(new Date(y, m - 1, 1)) : ''; };
function saveGoals(patch) { saveSettings({ goals: { ...(state.settings.goals || {}), ...patch } }); }
function goalCard() {
  const items = goalsOf().filter((g) => Number(g.amount) > 0);
  if (!items.length) return '';
  const rows = items.slice(0, 2).map((g) => {
    const amt = Number(g.amount), saved = Math.max(0, Number(g.saved) || 0), left = Math.max(0, amt - saved);
    const pct = Math.min(100, saved / amt * 100); const ml = goalMonthsLeft(g.by);
    const sub = left <= 0 ? 'Goal reached' : ml ? `${usd(left / ml)}/month for ${ml} ${ml === 1 ? 'month' : 'months'}` : `${usd(left)} to go`;
    return `<div class="goal-row"><div class="goal-top"><b>${esc(g.name || 'Savings goal')}</b><span class="muted">${g.by ? 'by ' + goalByLabel(g.by) : ''}</span></div>
      <div class="bar goal-bar"><span style="width:${pct}%"></span></div>
      <div class="goal-bot"><span><b>${usd(saved)}</b> <span class="muted">of ${usd(amt)}</span></span><span class="muted">${sub}</span></div></div>`;
  }).join('');
  return `<a class="card goal-card link-card" href="#settings" data-goto-goals><div class="goal-head"><span class="goal-ic">${icon('target', 'currentColor', 17)}</span><span class="label" style="margin:0">Savings goals</span><span class="muted goal-edit-lbl">Update</span></div>${rows}</a>`;
}
function goalsSection() {
  const g = state.settings.goals || {};
  const rows = goalsOf().map((x) => `<div class="goal-edit" data-gid="${x.id}">
      <input class="inline-input goal-name" data-gf="name" value="${esc(x.name || '')}" placeholder="Goal, e.g. Save for 2027" aria-label="Goal name">
      <div class="goal-fields">
        <label><span class="muted">Target $</span><input class="inline-input" data-gf="amount" inputmode="decimal" value="${x.amount || ''}" placeholder="10000"></label>
        <label><span class="muted">Saved so far $</span><input class="inline-input" data-gf="saved" inputmode="decimal" value="${x.saved || ''}" placeholder="0"></label>
        <label><span class="muted">By</span><input class="inline-input" data-gf="by" type="month" value="${x.by || ''}"></label>
        <button type="button" class="icon-btn" data-gdel="${x.id}" aria-label="Remove goal" title="Remove goal">${icon('trash', 'currentColor', 16)}</button>
      </div></div>`).join('');
  const seg = (list, key, cur) => `<div class="seg" role="group">${list.map(([v, l]) => `<button type="button" data-g${key}="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
  return `<div class="section" id="goalsSection"><div class="section-title">My money goals</div>
      <div class="list goals-list">${rows || '<div class="list-row muted">No goals yet.</div>'}
        <button type="button" class="list-row link-row" id="gAdd">${icon('plus', 'currentColor', 16)}<span class="grow">Add a goal</span></button></div>
      <div class="goal-q"><span>How much risk are you comfortable with?</span>${seg(RISKS, 'risk', g.risk)}</div>
      <div class="goal-q"><span>How much do you know about investing?</span>${seg(KNOWS, 'know', g.knowledge)}</div>
      <div class="muted" style="padding:0 4px">Both money advisors read this to give saving and investing tips that fit you.</div></div>`;
}
function notesSection() {
  const rows = (state.notes || []).map((n) => `<div class="list-row note-row" data-nid="${n.id}">
      <span class="note-by" title="${n.by === 'you' ? 'You' : ADVISORS[n.by] ? ADVISORS[n.by].name : ''}" style="background:${ADVISORS[n.by] ? ADVISORS[n.by].tint : 'rgba(52,168,83,0.14)'};color:${ADVISORS[n.by] ? ADVISORS[n.by].color : '#1E7B3A'}">${n.by === 'you' ? 'You' : ADVISORS[n.by] ? ADVISORS[n.by].name[0] : '?'}</span>
      <input class="inline-input note-text" value="${esc(n.text || '')}" aria-label="Note" data-notr>
      <button type="button" class="icon-btn" data-ndel="${n.id}" aria-label="Delete note" title="Delete note">${icon('trash', 'currentColor', 16)}</button></div>`).join('');
  return `<div class="section"><div class="section-title">What my advisors know about me</div>
      <div class="list notes-list">${rows || '<div class="list-row muted">Nothing yet. They add notes here when you tell them things in chat.</div>'}
        <form class="list-row note-add" id="noteAdd"><input class="inline-input" id="noteNew" placeholder="Tell them something, e.g. I get a bonus every March"><button class="btn small-btn inline" type="submit">Add</button></form></div>
      <div class="muted" style="padding:0 4px">Both Claude and Gemini read these every time. Edit or delete anything that's wrong.</div></div>`;
}
function telegramSection() {
  const tg = state.settings.telegram || {};
  const lang = tg.lang === 'km' ? 'km' : 'en';
  return `<div class="section"><div class="section-title">Telegram</div>
      <div class="list">
        ${tg.chatId ? `<div class="list-row"><span class="grow">Linked to your Telegram<span class="muted" style="display:block;font-size:12px;font-weight:400">Chat with your Claude and Gemini bots there. They also send today's tips at 6:30.</span></span><button type="button" class="btn small-btn inline ghost" id="tgUnlink">Unlink</button></div>
          <div class="list-row"><span class="grow">Morning tips in</span><div class="seg" role="group" data-notr><button type="button" data-tglang="en" aria-pressed="${lang === 'en'}">EN</button><button type="button" data-tglang="km" aria-pressed="${lang === 'km'}">ខ្មែរ</button></div></div>`
        : `<form class="list-row wrap" id="tgLink"><span class="grow">Link Telegram<span class="muted" style="display:block;font-size:12px;font-weight:400">Send any message to your Claude or Gemini bot. It replies with a 6-digit code; enter it here.</span></span><input class="inline-input" id="tgCode" inputmode="numeric" maxlength="6" placeholder="123456" style="width:110px"><button class="btn small-btn inline" type="submit">Link</button></form>`}
      </div></div>`;
}
function bindNotesTg() {
  $$('.note-row .note-text').forEach((inp) => { inp.onchange = () => {
    const id = inp.closest('[data-nid]').dataset.nid; const v = inp.value.trim();
    (v ? updateDoc(doc(userCol('advisorNotes'), id), { text: v }) : deleteDoc(doc(userCol('advisorNotes'), id))).then(() => toast('Saved')).catch((e) => toast('Not saved: ' + (e.code || e.message)));
  }; });
  $$('[data-ndel]').forEach((b) => { b.onclick = () => deleteDoc(doc(userCol('advisorNotes'), b.dataset.ndel)).catch((e) => toast('Not deleted: ' + (e.code || e.message))); });
  const na = $('#noteAdd'); if (na) na.onsubmit = (e) => {
    e.preventDefault(); const v = $('#noteNew').value.trim(); if (!v) return;
    addDoc(userCol('advisorNotes'), { text: v, by: 'you', createdAt: serverTimestamp() }).then(() => toast('Saved')).catch((err) => toast('Not saved: ' + (err.code || err.message)));
  };
  const tl = $('#tgLink'); if (tl) tl.onsubmit = async (e) => {
    e.preventDefault(); const code = $('#tgCode').value.trim();
    try {
      const snap = await getDoc(doc(db, 'users', state.user.uid, 'telegram', 'link'));
      const d = snap.exists() ? snap.data() : null;
      if (!d || d.code !== code) { toast('That code doesn’t match. Send your bot a new message to get a fresh one.'); return; }
      saveSettings({ telegram: { ...(state.settings.telegram || {}), chatId: d.chatId } });
      setDoc(doc(db, 'users', state.user.uid, 'telegram', 'link'), { code: '', usedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      render();
    } catch (err) { toast('Not linked: ' + (err.code || err.message)); }
  };
  const ul = $('#tgUnlink'); if (ul) ul.onclick = () => { saveSettings({ telegram: { ...(state.settings.telegram || {}), chatId: null } }); render(); };
  $$('[data-tglang]').forEach((b) => { b.onclick = () => { saveSettings({ telegram: { ...(state.settings.telegram || {}), lang: b.dataset.tglang } }); render(); }; });
}

function bindGoals() {
  const items = () => goalsOf().map((x) => ({ ...x }));
  $$('.goal-edit [data-gf]').forEach((inp) => { inp.onchange = () => {
    const list = items(); const g = list.find((x) => x.id === inp.closest('[data-gid]').dataset.gid); if (!g) return;
    const f = inp.dataset.gf; g[f] = f === 'amount' || f === 'saved' ? Math.max(0, parseFloat(String(inp.value).replace(/[^\d.]/g, '')) || 0) : inp.value.trim();
    saveGoals({ items: list });
  }; });
  $$('[data-gdel]').forEach((b) => { b.onclick = () => { saveGoals({ items: items().filter((x) => x.id !== b.dataset.gdel) }); render(); }; });
  const add = $('#gAdd'); if (add) add.onclick = () => { saveGoals({ items: [...items(), { id: 'g' + Date.now().toString(36), name: '', amount: 0, saved: 0, by: '' }] }); render(); setTimeout(() => { const n = $$('.goal-name').pop(); if (n) n.focus(); }); };
  $$('[data-grisk]').forEach((b) => { b.onclick = () => { saveGoals({ risk: b.dataset.grisk }); render(); }; });
  $$('[data-gknow]').forEach((b) => { b.onclick = () => { saveGoals({ knowledge: b.dataset.gknow }); render(); }; });
}

function categoryBreakdown(list, cols = 2, groupHouse = false, top = 0, opts = {}) {
  let rows = byCategory(list, groupHouse);
  if (!rows.length) return '<div class="muted">No spending here yet.</div>';
  // Keep it clean: show the biggest categories, fold the rest into "Others"
  // (named "N more categories" so it isn't mixed up with the real "Other" category; tap it to see them all)
  const canFold = top && rows.length > top + 1;
  if (canFold && !state.catMore) {
    const rest = rows.slice(top);
    rows = rows.slice(0, top).concat([{ id: '__others', v: rest.reduce((t, r) => t + r.v, 0), c: { name: `${rest.length} more categories`, color: 'gray', icon: 'more' } }]);
  }
  const total = rows.reduce((t, r) => t + r.v, 0) || 1;
  const dark = isDark();
  const type = chartType();
  const label = opts.label || 'Total';
  const pctOf = (v) => Math.round(v / total * 100);

  let chart;
  if (type === 'donut') {
    // Thick ring of flat pieces with straight edges, small gaps and slightly rounded corners
    const CX = 100, RO = 94, RI = 58, K = 9, GAP = 3; // outer/inner radius, corner radius, gap (px)
    const pt = (r, a) => [CX + r * Math.cos(a), CX + r * Math.sin(a)];
    // Tiny slices get a minimum size: just wide enough that the inner end is fully round and the outer end wider,
    // with the same corners as the big slices. The big slices give up that room; legend amounts and % stay exact.
    const TAU = Math.PI * 2;
    const minSw = 2 * (GAP / 2 + K) / (RI + K);
    const natural = rows.map((r) => (r.v / total) * TAU);
    const small = natural.map((sw) => rows.length > 1 && sw < minSw);
    const smallTotal = small.filter(Boolean).length * minSw;
    const bigNatural = natural.reduce((t, sw, i) => t + (small[i] ? 0 : sw), 0) || 1;
    const sweeps = natural.map((sw, i) => small[i] ? minSw : sw * (TAU - smallTotal) / bigNatural);
    let a0 = -Math.PI / 2;
    const segs = rows.map((r, i) => {
      const sweep = sweeps[i];
      const a1 = a0 + sweep;
      const mid = a0 + sweep / 2;
      const col = catColor(r.c.color, dark).fg;
      let d;
      const k = K;
      if (rows.length === 1) {
        const ro = RO - K, ri = RI + K;
        d = `M ${CX - ro} ${CX} a ${ro} ${ro} 0 1 0 ${ro * 2} 0 a ${ro} ${ro} 0 1 0 ${-ro * 2} 0 Z M ${CX - ri} ${CX} a ${ri} ${ri} 0 1 1 ${ri * 2} 0 a ${ri} ${ri} 0 1 1 ${-ri * 2} 0 Z`;
      } else {
        const ro = RO - k, ri = RI + k;
        const io = (GAP / 2 + k) / ro, ii = (GAP / 2 + k) / ri; // keep gap edges parallel
        const s0 = a0 + Math.min(io, sweep / 2), e0 = a1 - Math.min(io, sweep / 2);
        const s1 = a0 + Math.min(ii, sweep / 2), e1 = a1 - Math.min(ii, sweep / 2);
        const large0 = e0 - s0 > Math.PI ? 1 : 0, large1 = e1 - s1 > Math.PI ? 1 : 0;
        const [x0, y0] = pt(ro, s0), [x1, y1] = pt(ro, e0), [x2, y2] = pt(ri, e1), [x3, y3] = pt(ri, s1);
        d = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${ro} ${ro} 0 ${large0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} A ${ri} ${ri} 0 ${large1} 0 ${x3.toFixed(2)} ${y3.toFixed(2)} Z`;
      }
      const [tx, ty] = [Math.cos(mid) * 6, Math.sin(mid) * 6];
      const [px, py] = pt(RO + 2, mid);
      a0 = a1;
      return `<path class="seg" data-seg="${i}" data-tx="${(px / 2).toFixed(1)}" data-ty="${(py / 2).toFixed(1)}" style="--tx:${tx.toFixed(1)}px;--ty:${ty.toFixed(1)}px" d="${d}" fill="${col}" stroke="${col}" stroke-width="${k * 2}" stroke-linejoin="round" fill-rule="evenodd"/>`;
    }).join('');
    chart = `<div class="donut">
      <svg viewBox="0 0 200 200" aria-hidden="true">${segs}</svg>
      <div class="seg-tip" data-c="tip"></div>
      <div class="donut-center" aria-live="polite">
        <div class="donut-lbl" data-c="lbl">${esc(label)}</div>
        <div class="donut-amt" data-c="amt">${moneyParts(total)}</div>
      </div>
    </div>`;
  } else {
    const max = Math.max(...rows.map((r) => r.v)) || 1;
    chart = `<div class="bars">
      <div class="bars-total"><span class="donut-lbl">${esc(label)}</span> <span class="donut-amt sm">${moneyParts(total)}</span></div>
      <div class="bars-row">${rows.map((r, i) => {
        const col = catColor(r.c.color, dark);
        return `<div class="bar-col" data-seg="${i}">
          <div class="bar-val">${r.v >= 1000 ? usd0(r.v) : usd(r.v).replace(/\.00$/, '')}</div>
          <div class="bar-track"><div class="bar-fill" style="height:${Math.max(4, r.v / max * 100)}%;background:${col.fg}"></div></div>
          <span class="tile" style="width:28px;height:28px;border-radius:9px;background:${col.tint}">${catIcon(r.c.icon, col.ink, 15)}</span>
          <div class="bar-pct">${pctOf(r.v)}%</div>
        </div>`;
      }).join('')}</div>
    </div>`;
  }
  const legend = rows.map((r, i) => {
    const col = catColor(r.c.color, dark);
    const pct = pctOf(r.v);
    const link = r.id !== '__others' ? `data-catlink="${r.id}"` : 'data-catmore="1" aria-label="Show all categories"';
    return `<${link ? 'button type="button"' : 'div'} class="leg-row" data-leg="${i}" ${link}>
      <span class="tile" style="width:32px;height:32px;border-radius:10px;background:${col.tint}">${catIcon(r.c.icon, col.ink, 17)}</span>
      <span class="leg-main">
        <span class="leg-top"><span class="leg-name">${esc(r.c.name)}</span><span class="leg-amt">${usd(r.v)}</span></span>
        <span class="leg-bot"><span class="leg-bar"><span style="width:${Math.max(2, pct)}%;background:${col.fg}"></span></span><span class="leg-pct">${pct}%</span></span>
      </span>
    </${link ? 'button' : 'div'}>`;
  }).join('') + (canFold && state.catMore ? '<button type="button" class="link-btn cat-less" data-catmore="0">Show fewer</button>' : '');
  state._catPeriod = opts.period || 'all';
  const data = esc(JSON.stringify(rows.map((r) => ({ n: r.c.name, v: usd(r.v), p: pctOf(r.v) }))));
  return `<div class="chart-switch" role="group" aria-label="Chart type">
      <button type="button" class="cs-btn" data-chart="bar" aria-pressed="${type === 'bar'}" aria-label="Bar chart">${icon('barchart', 'currentColor', 17)}</button>
      <button type="button" class="cs-btn" data-chart="donut" aria-pressed="${type === 'donut'}" aria-label="Donut chart">${icon('donut', 'currentColor', 17)}</button>
    </div>
    <div class="cat-viz is-${type}" data-rows="${data}" data-total="${esc(moneyParts(total))}" data-label="${esc(label)}">${chart}<div class="legend">${legend}</div></div>`;
}
// Highlight one piece of the chart (hover on desktop, tap on phone); tap again to reset
function bindCharts() {
  $$('[data-chart]').forEach((b) => { b.onclick = () => { try { localStorage.setItem('chart', b.dataset.chart); } catch (e) {} render(); }; });
  $$('.cat-viz').forEach((viz) => {
    const rows = JSON.parse(viz.dataset.rows || '[]');
    let locked = -1;
    const show = (i) => {
      viz.classList.toggle('focus', i >= 0);
      viz.querySelectorAll('[data-seg]').forEach((s) => s.classList.toggle('on', Number(s.dataset.seg) === i));
      viz.querySelectorAll('[data-leg]').forEach((s) => s.classList.toggle('on', Number(s.dataset.leg) === i));
      const lbl = viz.querySelector('[data-c="lbl"]'); if (!lbl) return;
      const amt = viz.querySelector('[data-c="amt"]'), tip = viz.querySelector('[data-c="tip"]');
      if (i < 0) { lbl.textContent = tr(viz.dataset.label); amt.innerHTML = viz.dataset.total; tip.classList.remove('show'); }
      else {
        lbl.textContent = tr(rows[i].n); amt.innerHTML = moneyParts(Number(rows[i].v.replace(/[^0-9.]/g, '')));
        const seg = viz.querySelector(`path[data-seg="${i}"]`);
        tip.textContent = rows[i].p + '%'; tip.style.left = seg.dataset.tx + '%'; tip.style.top = seg.dataset.ty + '%'; tip.classList.add('show');
      }
    };
    viz.querySelectorAll('[data-seg]').forEach((s) => {
      const i = Number(s.dataset.seg);
      s.addEventListener('mouseenter', () => { if (locked < 0) show(i); });
      s.addEventListener('mouseleave', () => { if (locked < 0) show(-1); });
      s.addEventListener('click', (ev) => { ev.stopPropagation(); locked = locked === i ? -1 : i; show(locked); });
    });
    viz.addEventListener('click', () => { if (locked >= 0) { locked = -1; show(-1); } });
  });
}

// Coloured book badge: Personal (green), House and Business (their chart colours)
function bookBadge(book) {
  const col = book === 'personal' ? { fg: 'var(--green-text)', tint: 'var(--green-tint)' } : (() => { const c = catColor(bookColor(book), isDark()); return { fg: c.ink, tint: c.tint }; })();
  const ic = book === 'house' ? 'build' : book === 'business' ? 'coins' : 'caretaker';
  return `<span class="book-badge" style="color:${col.fg};background:${col.tint}">${catIcon(ic, 'currentColor', 12)}${bookLabel(book)}</span>`;
}
function expenseRow(e, showAdded = false) {
  const c = cat(e.categoryId);
  const sn = subName(e);
  const sub = [!showAdded && !hideBookLabel && e.book !== 'personal' ? bookLabel(e.book) : '', isBizSpend(e) ? (paidFrom(e) === 'business' ? 'business money' : 'personal money') : '', e.note || sn ? esc(c.name) + (e.note && sn ? ' › ' + esc(sn) : '') : '', amountSub(e), e.source === 'subscription' ? 'subscription' : '', e.paidWith === 'card' ? 'Credit card' : e.paidWith === 'bank' ? 'Bank' : ''].filter(Boolean).join(' · ');
  return `<button class="exp-row" type="button" data-edit="${e.id}"${showAdded ? ` data-day="${ymd(e.date)}"` : ''}>
    ${catTile(c, 40, 20, 12)}
    <span class="grow"><span class="exp-title">${esc(e.note || sn || c.name)}</span>${sub ? `<span class="exp-sub">${sub}</span>` : ''}${showAdded ? `<span class="exp-added">${bookBadge(e.book)}<span>Added ${addedLabel(e.created)}</span></span>` : ''}</span>
    <span class="exp-amt">${amtHTML(e)}</span>
  </button>`;
}

function cardLine(list) {
  const card = list.filter((e) => e.paidWith === 'card' && e.type !== 'income');
  if (!card.length) return '';
  return `<a href="#history" class="renew-line" id="cardLine">${icon('card', 'currentColor', 16)}<span class="grow">On credit card this month</span><b>${usd(sum(card))}</b></a>`;
}
// Bills whose amount changes: due ones wait on Home for you to type the amount
function billsDueCard() {
  const due = activeSubs().filter((s) => kindOfSub(s) === 'bill' && daysUntil(s.next) <= 2);
  if (!due.length) return '';
  return `<div class="card bills-due">
    <div class="card-title">${catIcon('bills', '#0B7FB5', 18)}Bills to pay</div>
    ${due.map((s) => { const d = daysUntil(s.next); return `<div class="bd-row">
      ${catTile(cat(s.categoryId), 36, 18, 10)}
      <span class="grow"><b>${esc(s.name)}</b><span class="muted">${d < 0 ? `Due ${shortDay(s.next)} · late` : d === 0 ? 'Due today' : `Due ${inDays(d)}`} · usually ${s.currency === 'KHR' ? riel(s.amount) : usd(s.amount)}</span></span>
      <button type="button" class="btn small-btn inline" data-billpay="${s.id}">Enter amount</button>
      <button type="button" class="link-btn" data-billskip="${s.id}" title="Skip this one" style="padding:0 6px">Skip</button>
    </div>`; }).join('')}
  </div>`;
}
function advanceBill(id) {
  const s = state.subs.find((x) => x.id === id); if (!s) return;
  const nx = addCycle(s.next, s.cycle, s.anchorDay || s.next.getDate());
  return updateDoc(doc(userCol('subscriptions'), id), { nextBillingDate: Timestamp.fromDate(noon(nx)) }).catch((e) => toast('Not saved: ' + (e.code || e.message)));
}
function nextRenewalLine() {
  const s = activeSubs().filter((x) => kindOfSub(x) !== 'bill')[0];
  if (!s) return '';
  const d = daysUntil(s.next);
  return `<a href="#subs" class="renew-line">${icon('subs', 'currentColor', 16)}<span class="grow">${esc(s.name)} renews ${inDays(d)}</span><b>${s.currency === 'KHR' ? riel(s.amount) : usd(s.amount)}</b></a>`;
}

// =====================================================================
// Home
// =====================================================================
const daysInMonth = (y, m) => periodDays(y, m);
const isThisMonth = (y, m) => { const p = periodOf(new Date()); return y === p.y && m === p.m; };
// Compare with last month: same day for the current month, whole month for past months
function compareLine(y, m, total) {
  const p = new Date(y, m - 1, 1), py = p.getFullYear(), pm = p.getMonth();
  const cur = isThisMonth(y, m);
  const day = periodDayIndex(y, m);
  const prev = sum(allInMonth(py, pm).filter((e) => !cur || periodDayIndex(py, pm, e.date) <= day));
  if (!prev) return '';
  const pct = Math.round((total - prev) / prev * 100);
  if (pct === 0) return `<div class="insight">${icon('equal', 'currentColor', 15)}<span>Same as ${cur ? 'this time last month' : 'last month'}</span></div>`;
  const up = pct > 0;
  return `<div class="insight ${up ? 'bad' : 'good'}">${icon(up ? 'up' : 'down', 'currentColor', 15)}<span><b>${Math.abs(pct)}%</b> ${up ? 'more' : 'less'} than ${cur ? 'this time last month' : 'last month'}</span><span class="grow"></span><span class="muted">${usd(prev)}</span></div>`;
}
// Where the month is heading (living costs, like the budget)
function paceLine(y, m, living) {
  if (!isThisMonth(y, m)) return '';
  const d = periodDayIndex(y, m);
  if (d < 7 || !living) return ''; // too early in the month to guess
  const proj = living / d * daysInMonth(y, m);
  const budget = Number(state.settings.monthlyBudget) || 0;
  const over = budget && proj > budget;
  return `<div class="insight ${over ? 'bad' : ''}">${icon('pace', 'currentColor', 15)}<span>On pace for <b>${usd0(proj)}</b> by month end${over ? ' · over budget' : ''}</span></div>`;
}
// Budget per category: bars for the month, with a tick for where you'd be at an even pace
const catBudget = (id) => Number(((state.settings.catBudgets || {})[id])) || 0;
function budgetsCard(list, y, m) {
  const set = state.cats.filter((c) => !c.deleted && c.kind !== 'income' && catBudget(c.id) > 0);
  if (!set.length) return `<a class="card budget-cta" href="#categories" data-catbook="personal">${icon('target', 'currentColor', 18)}<span class="grow"><b>Set a budget per category</b><span class="muted">e.g. Food $150 a month: see where you overspend</span></span>${icon('right', 'currentColor', 16)}</a>`;
  const cur = isThisMonth(y, m);
  const evenPct = cur ? Math.min(100, periodDayIndex(y, m) / daysInMonth(y, m) * 100) : 100;
  const dark = isDark();
  const rows = set.map((c) => {
    const spent = sum(list.filter((e) => e.categoryId === c.id)), b = catBudget(c.id), pct = spent / b * 100;
    return { c, spent, b, pct };
  }).sort((a, b) => b.pct - a.pct);
  return `<div class="card budgets">
    <div class="row"><div class="card-title">Budgets</div><a class="link-btn" href="#categories" data-catbook="personal" style="padding:0">Edit</a></div>
    ${rows.map(({ c, spent, b, pct }) => {
      const state2 = pct > 100 ? 'over' : pct >= 80 ? 'near' : 'ok';
      const col = catColor(c.color, dark);
      return `<button type="button" class="bg-row" data-catlink="${c.id}">
        ${catTile(c, 34, 17, 10)}
        <span class="bg-main">
          <span class="bg-top"><span class="bg-name">${esc(c.name)}${c.book !== 'personal' ? ` <span class="muted">· ${bookLabel(c.book)}</span>` : ''}</span><span class="bg-amt"><b>${usd0(spent)}</b> <span class="muted">of ${usd0(b)}</span></span></span>
          <span class="bg-bar ${state2}"><span style="width:${Math.min(100, pct)}%"></span>${cur ? `<i style="left:${evenPct}%" title="Even pace"></i>` : ''}</span>
          <span class="bg-sub ${state2}">${pct > 100 ? `${usd0(spent - b)} over` : `${usd0(b - spent)} left`}<span class="muted"> · ${Math.round(pct)}%</span></span>
        </span>
      </button>`;
    }).join('')}
    ${cur ? '<div class="muted bg-key"><i></i>Line = where you\'d be at an even pace today</div>' : ''}
  </div>`;
}
// Regular payments for a pay month: already paid + still coming (bills at their usual amount)
function regularFor(y, m, list) {
  const paid = list.filter((e) => e.subscriptionId && e.type !== 'income' && e.book !== 'business');
  const paidUSD = paid.reduce((t, e) => t + (e.amountUSD || 0), 0);
  const n = new Date(y, m + 1, 1), end = periodStartDate(n.getFullYear(), n.getMonth());
  const coming = [];
  const today = noon(new Date());
  activeSubs().forEach((sb) => {
    if ((sb.book || 'personal') === 'business') return;
    const li = loanInfo(sb); if (li && li.left <= 0) return;
    let d = noon(sb.next), guard = 0;
    // an unpaid bill that is already due still counts (it has not been entered yet)
    while (d < end && guard++ < 40) { if (d >= periodStartDate(y, m) && (d >= today || kindOfSub(sb) === 'bill')) coming.push({ s: sb, d }); d = noon(addCycle(d, sb.cycle, sb.anchorDay || sb.next.getDate())); }
  });
  const comingUSD = coming.reduce((t, x) => t + toUSD(x.s.amount, x.s.currency), 0);
  return { paidUSD, comingUSD, total: paidUSD + comingUSD, paid, coming };
}
const INCOME_SRC = [
  ['salary', 'Salary', '#3CCB5A', (e) => e.categoryId === 'p-salary'],
  ['bonus', 'Bonus', '#1FC7A5', (e) => e.categoryId === 'p-bonus'],
  ['other', 'Other', '#9AA0A6', () => true]
];
function cashflowCard(list, y, m) {
  const inc = receivedPersonal(list), out = sum(list);
  const everIncome = state.expenses.some((e) => e.type === 'income' && e.book !== 'business');
  if (!inc && !everIncome) return `<div class="card cash-cta"><div class="grow"><div class="card-title">Add your income</div><div class="muted">See money in, money out and what's left each month.</div></div><button class="btn small-btn inline" type="button" id="addIncome">${icon('plus', '#0A0A0A', 16)}Add income</button></div>`;
  // money in by source
  // personal money only: business money in and out stays on the Business page
  const left0 = list.filter((e) => e.type === 'income' && e.book !== 'business');
  const src = []; let rest = left0;
  INCOME_SRC.forEach(([k, l, c, f]) => { const mine = rest.filter(f); rest = rest.filter((e) => !f(e)); const v = mine.reduce((t, e) => t + (e.amountUSD || 0), 0); if (v) src.push({ k, l, c, v }); });
  const incKept = src.reduce((t, x) => t + x.v, 0);
  const reg = regularFor(y, m, list);
  const everyday = list.filter((e) => e.type !== 'income' && e.book !== 'business' && !e.subscriptionId).reduce((t, e) => t + (e.amountUSD || 0), 0);
  const everyHouse = list.filter((e) => e.type !== 'income' && e.book === 'house' && !e.subscriptionId).reduce((t, e) => t + (e.amountUSD || 0), 0);
  const everyPersonal = everyday - everyHouse;
  const toBiz = list.filter((e) => isBizSpend(e) && paidFrom(e) === 'personal').reduce((t, e) => t + (e.amountUSD || 0), 0);
  const free = incKept - reg.total;
  const leftToSpend = free - everyday - toBiz;
  const usedPct = free > 0 ? Math.min(100, (everyday + toBiz) / free * 100) : 100;
  const cur = isThisMonth(y, m);
  return `<div class="card cash">
    <div class="row"><div class="card-title">Money in & out</div><button class="link-btn" type="button" id="addIncome" style="padding:0">+ Add income</button></div>
    <div class="ff-block">
      <div class="ff-line"><span>${icon('down', 'currentColor', 15)}Money in</span><b class="amt-in">${usd(incKept)}</b></div>
      ${incKept ? `<div class="src-bar">${src.map((x) => `<span style="flex:${x.v};background:${x.c}" title="${x.l}"></span>`).join('')}</div>
      <div class="src-key">${src.map((x) => `<span><i style="background:${x.c}"></i>${x.l} ${usd(x.v)}</span>`).join('')}</div>` : '<div class="muted" style="font-size:12px">No money in recorded for this month yet.</div>'}
    </div>
    <div class="ff-line minus"><span>${icon('subs', 'currentColor', 15)}Regular payments</span><b>− ${usd(reg.total)}</b></div>
    ${reg.total ? `<div class="ff-sub muted">${usd(reg.paidUSD)} paid${cur ? ` · ${usd(reg.comingUSD)} still to come` : ''}</div>` : ''}
    <div class="ff-free">
      <div class="ff-line"><span>Free to spend</span><b>${free < 0 ? '−' : ''}${usd(Math.abs(free))}</b></div>
      <div class="ff-bar ${leftToSpend < 0 ? 'over' : usedPct >= 80 ? 'near' : ''}"><span style="width:${usedPct}%"></span></div>
      <div class="ff-line small"><span class="muted">Spent: Personal ${usd(everyPersonal)}${everyHouse ? ` · House ${usd(everyHouse)}` : ''}</span><span class="muted">${Math.round(free > 0 ? (everyday + toBiz) / free * 100 : 0)}%</span></div>
      ${toBiz ? `<a class="ff-line small to-biz" href="#business"><span>${icon('coins', 'currentColor', 14)}To business (your money)</span><b>− ${usd(toBiz)}</b></a>` : ''}
    </div>
    <div class="cash-left ${leftToSpend >= 0 ? 'pos' : 'neg'}"><span>${leftToSpend >= 0 ? (cur ? 'Left to spend' : 'Left over') : 'Over by'}</span><b>${leftToSpend >= 0 ? '' : '−'}${usd(Math.abs(leftToSpend))}</b></div>
    <div class="muted" style="font-size:12px">Personal money only. Profit share stays in the business; only your own money put into the business is counted here.</div>
  </div>`;
}
function trendCard(y, m) {
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(y, m - i, 1); const l = allInMonth(d.getFullYear(), d.getMonth()); months.push({ y: d.getFullYear(), m: d.getMonth(), out: sum(l), inc: receivedPersonal(l) }); }
  if (!months.some((x) => x.out || x.inc)) return '';
  const max = Math.max(...months.map((x) => Math.max(x.out, x.inc))) || 1;
  const hasInc = months.some((x) => x.inc);
  return `<div class="card trend">
    <div class="row"><div class="card-title">Last 6 months</div>
      <div class="trend-key"><span><i style="background:#FF7A2F"></i>Out</span>${hasInc ? '<span><i style="background:var(--green)"></i>In</span>' : ''}</div></div>
    <div class="trend-row">${months.map((x) => `<button type="button" class="trend-col ${x.y === y && x.m === m ? 'cur' : ''}" data-goto="${x.y}-${x.m}" aria-label="${periodLabel(x.y, x.m)}">
      <span class="trend-val">${x.out >= 1000 ? usd0(x.out) : usd(x.out).replace(/\.\d\d$/, '')}</span>
      <span class="trend-bars"><span class="tb out" style="height:${Math.max(3, x.out / max * 100)}%"></span>${hasInc ? `<span class="tb in" style="height:${Math.max(x.inc ? 3 : 0, x.inc / max * 100)}%"></span>` : ''}</span>
      <span class="trend-lbl">${periodShort(x.y, x.m)}</span>
    </button>`).join('')}</div>
  </div>`;
}

function phoneHome() {
  const { y, m } = state.month;
  const list = allInMonth(y, m);
  const total = sum(list);
  const houseT = sum(list.filter((e) => e.book === 'house'));
  const bizT = sum(list.filter((e) => e.book === 'business'));
  const living = total - bizT;
  const budget = Number(state.settings.monthlyBudget) || 0;
  const pct = budget ? Math.min(100, living / budget * 100) : 0;
  const left = budget - living;
  const recent = state.expenses.slice(0, 3);
  return `
    ${monthSwitcher('home')}
    ${tipCard()}
    <div class="card">
      <div class="label">Spent this month</div>
      <div class="amount-line"><div class="big-amount">${usd(total)}</div><div class="muted">≈ ${riel(total * rate())}</div></div>
      ${houseT || bizT ? `<div class="muted">Personal ${usd(total - houseT - bizT)}${houseT ? ` · House ${usd(houseT)}` : ''}${bizT ? ` · Business ${usd(bizT)}` : ''}</div>` : ''}
      ${budget ? `<div class="bar"><span style="width:${pct}%"></span></div>
      <div class="row muted"><span>${Math.round(living / budget * 100)}% of ${usd(budget)} budget${bizT ? ' (business not counted)' : ''}</span><span style="color:var(--text);font-weight:600">${left >= 0 ? usd(left) + ' left' : usd(-left) + ' over'}</span></div>` : ''}
      ${compareLine(y, m, total)}
      ${paceLine(y, m, living)}
      ${cardLine(list)}
      ${nextRenewalLine()}
    </div>
    ${goalCard()}
    ${billsDueCard()}
    ${cashflowCard(list, y, m)}
    <div class="card cat-card"><div class="card-title">By category</div>${categoryBreakdown(list, 2, true, 4, { label: 'Total spent', period: { y, m } })}</div>
    ${budgetsCard(list, y, m)}
    ${trendCard(y, m)}
    <div class="section">
      <div class="section-head"><span class="card-title">Recent</span><a href="#history">See all</a></div>
      ${recent.length ? `<div class="list">${recent.map((x) => expenseRow(x)).join('')}</div>` : `<div class="card empty">${state.loaded ? 'No expenses yet. Tap <b>+</b> to add your first one.' : 'Loading…'}</div>`}
    </div>`;
}

function deskQuickAdd() {
  const f = state.quick || (state.quick = { book: 'personal', kind: 'expense', currency: 'USD', categoryId: null, date: todayYmd(), amt: '', note: '' });
  const inc = f.kind === 'income';
  const cats = catsOfKind(f.book, f.kind);
  if (!cats.some((c) => c.id === f.categoryId)) { f.categoryId = firstOfKind(f.book, f.kind); f.subId = null; }
  const dark = isDark();
  const btn = (c) => {
    const sel = c.id === f.categoryId, col = catColor(c.color, dark);
    return `<button type="button" class="cat-btn ${sel ? 'sel' : ''}" data-qcat="${c.id}" aria-pressed="${sel}">${catIcon(c.icon, sel ? 'currentColor' : col.ink, 20)}<span>${esc(c.name)}</span></button>`;
  };
  let catBlock;
  if (!cats.length) catBlock = noIncomeCats(f.book);
  else if (inc || cats.length <= FAV_MAX) catBlock = `<div class="cat-grid-btns q-cats">${cats.map(btn).join('')}</div>`;
  else {
    const favs = favCats(f.book).map((id) => cats.find((c) => c.id === id)).filter(Boolean);
    const selOther = f.categoryId && !favs.some((c) => c.id === f.categoryId) ? cat(f.categoryId) : null;
    const open = !!state.qAllCats;
    catBlock = `<div class="cat-grid-btns q-cats">${(open ? cats : favs).map(btn).join('')}</div>
      <button type="button" class="all-cats ${selOther && !open ? 'has-sel' : ''}" id="qAllCats" aria-expanded="${open}">
        ${selOther && !open ? `<span class="ac-sel">${catIcon(selOther.icon, 'currentColor', 16)}${esc(selOther.name)}</span><span class="grow"></span>` : ''}
        <span>${open ? 'Show my 4' : `All categories (${cats.length})`}</span>${icon(open ? 'chevup' : 'chevdown', 'currentColor', 16)}
      </button>`;
  }
  const subs = f.categoryId ? subsOf(f.categoryId) : [];
  if (f.subId && !subs.some((x) => x.id === f.subId)) f.subId = null;
  const subRow = f.categoryId ? `<div class="sub-row">
      <span class="pay-lbl">${icon('sub', 'currentColor', 15)}${esc(cat(f.categoryId).name)}</span>
      <div class="chips">
        ${subs.length ? `<button type="button" class="chip ${!f.subId ? 'sel' : ''}" data-qsub="">None</button>` : ''}
        ${subs.map((x) => `<button type="button" class="chip ${f.subId === x.id ? 'sel' : ''}" data-qsub="${x.id}">${esc(x.name)}</button>`).join('')}
        ${state.qSubAdding ? `<span class="chip-add"><input id="qSubNew" maxlength="24" placeholder="e.g. Breakfast" aria-label="New sub category"><button type="button" class="chip sel" id="qSubOk" aria-label="Add">${icon('check', 'currentColor', 14)}</button></span>`
          : `<button type="button" class="chip ghost" id="qSubAdd">+ ${subs.length ? 'New' : 'Add sub category'}</button>`}
      </div></div>` : '';
  const pay = f.paidWith || state.lastPay || 'bank';
  return `<form class="card quick" id="quickForm" novalidate>
    <div class="row"><div class="card-title">Quick add</div>
      <div class="seg small" role="group" aria-label="Book">
        ${BOOKS.map(([v, l]) => `<button type="button" data-qbook="${v}" aria-pressed="${f.book === v}">${l}</button>`).join('')}
      </div></div>
    ${kindSwitch(f.kind, 'qkind')}
    <div class="q-row">
      <label class="q-grow"><span class="sr">Amount</span><input id="qAmt" class="input big ${inc ? 'amt-in' : ''}" inputmode="decimal" placeholder="${f.currency === 'KHR' ? '0 ៛' : '$ 0.00'}" autocomplete="off" value="${esc(f.amt || '')}"></label>
      <div class="seg small cur-seg" role="group" aria-label="Currency">
        <button type="button" data-qcur="USD" aria-pressed="${f.currency === 'USD'}">USD $</button>
        <button type="button" data-qcur="KHR" aria-pressed="${f.currency === 'KHR'}">Riel ៛</button>
      </div>
    </div>
    ${inc ? '' : `<div class="pay-row"><span class="pay-lbl">Paid with</span><div class="seg small" role="group" aria-label="Paid with">${PAY.map(([v, l]) => `<button type="button" data-qpay="${v}" aria-pressed="${pay === v}">${l}</button>`).join('')}</div></div>`}
    ${!inc && f.book === 'business' ? fromRow(f.from || (bizCash() > 0 ? 'business' : 'personal'), 'qfrom') : ''}
    ${catBlock}
    ${subRow}
    <div class="note-row">
      <label class="note"><span class="sr">Note</span><input id="qNote" placeholder="Add a note (optional)" maxlength="80" autocomplete="off" value="${esc(f.note || '')}"></label>
      <label class="date-chip" title="Change date">${icon('cal', 'currentColor', 16)}<span>${shortDay(parseYmd(f.date))}</span><input type="date" id="qDate" value="${f.date}" max="${todayYmd()}" aria-label="Date"></label>
    </div>
    <div class="chips note-sugs" id="qNoteSugs" hidden></div>
    <div class="error" id="qErr" role="alert"></div>
    <button class="btn small-btn ${inc ? 'btn-in' : ''}" type="submit">${inc ? 'Save income' : 'Save expense'} · Enter ↵</button>
  </form>`;
}
function bindQuick() {
  const f = state.quick;
  const keep = () => { f.amt = $('#qAmt').value; f.note = $('#qNote').value; };
  const redraw = (focusAmt) => { keep(); render(); if (focusAmt) setTimeout(() => $('#qAmt') && $('#qAmt').focus()); };
  $$('[data-qbook]').forEach((b) => { b.onclick = () => { f.book = b.dataset.qbook; f.categoryId = null; state.qAllCats = false; redraw(true); }; });
  $$('[data-qkind]').forEach((b) => { b.onclick = () => { f.kind = b.dataset.qkind; f.categoryId = null; state.qAllCats = false; redraw(true); }; });
  $$('[data-qcur]').forEach((b) => { b.onclick = () => { f.currency = b.dataset.qcur; redraw(true); }; });
  $$('[data-qpay]').forEach((b) => { b.onclick = () => { f.paidWith = b.dataset.qpay; redraw(); }; });
  $$('[data-qfrom]').forEach((b) => { b.onclick = () => { f.from = b.dataset.qfrom; redraw(); }; });
  $$('[data-qcat]').forEach((b) => { b.onclick = () => { if (f.categoryId !== b.dataset.qcat) f.subId = null; f.categoryId = b.dataset.qcat; state.qAllCats = false; state.qSubAdding = false; redraw(); }; });
  const ac = $('#qAllCats'); if (ac) ac.onclick = () => { state.qAllCats = !state.qAllCats; redraw(); };
  $$('[data-qsub]').forEach((b) => { b.onclick = () => { f.subId = b.dataset.qsub || null; redraw(); }; });
  const sa = $('#qSubAdd'); if (sa) sa.onclick = () => { state.qSubAdding = true; redraw(); setTimeout(() => $('#qSubNew') && $('#qSubNew').focus()); };
  const addSub = () => {
    const name = ($('#qSubNew').value || '').trim(); state.qSubAdding = false;
    if (name) {
      const ex = subsOf(f.categoryId).find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (ex) f.subId = ex.id; else { const x = { id: newSubId(), name }; saveSubs(f.categoryId, subsOf(f.categoryId).concat([x])); f.subId = x.id; }
    }
    redraw();
  };
  const ok = $('#qSubOk'); if (ok) ok.onclick = addSub;
  const sn = $('#qSubNew'); if (sn) sn.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); addSub(); } else if (ev.key === 'Escape') { state.qSubAdding = false; redraw(); } };
  $('#qAmt').oninput = (e) => { f.amt = e.target.value; };
  attachNoteSuggest($('#qNote'), $('#qNoteSugs'), () => f.categoryId, (v) => { f.note = v; });
  $('#qDate').onchange = (e) => { if (e.target.value) { f.date = e.target.value; redraw(); } };
  $('#qDate').onclick = (e) => { try { e.target.showPicker(); } catch (err) {} };
  $('#quickForm').onsubmit = (ev) => {
    ev.preventDefault();
    const amount = Number(String($('#qAmt').value).replace(/[^0-9.]/g, ''));
    if (!amount || amount <= 0) { $('#qErr').textContent = 'Type an amount first.'; $('#qAmt').focus(); return; }
    if (!f.categoryId) { $('#qErr').textContent = 'Add an income category first (Settings → Categories).'; return; }
    saveExpense({ id: null, book: f.book, amount, currency: f.currency, categoryId: f.categoryId, subId: f.subId, note: $('#qNote').value, date: f.date, from: f.from || (bizCash() > 0 ? 'business' : 'personal'), paidWith: f.kind === 'income' ? 'bank' : (f.paidWith || state.lastPay || 'bank') });
    f.amt = ''; f.note = ''; f.subId = null;
    $('#qAmt').value = ''; $('#qNote').value = ''; $('#qErr').textContent = '';
    $('#qAmt').focus();
  };
}
function deskTable(list, withDate, withActions) {
  if (!list.length) return `<div class="empty pad">${state.loaded ? 'No expenses here.' : 'Loading…'}</div>`;
  const head = `<tr>${withDate ? '<th>Date</th>' : ''}<th>Note</th><th>Category</th>${withActions ? '<th>Book</th><th>Added</th>' : ''}<th class="r">Amount</th>${withActions ? '<th></th>' : ''}</tr>`;
  const row = (e) => {
    const c = cat(e.categoryId);
    const sub = [!withActions && !hideBookLabel && e.book !== 'personal' ? bookLabel(e.book) : '', isBizSpend(e) ? (paidFrom(e) === 'business' ? 'business money' : 'personal money') : '', amountSub(e), e.source === 'subscription' ? 'subscription' : '', e.paidWith === 'card' ? 'Credit card' : e.paidWith === 'bank' ? 'Bank' : ''].filter(Boolean).join(' · ');
    return `<tr class="click" data-edit="${e.id}"${withActions ? ` data-day="${ymd(e.date)}"` : ''}>
      ${withDate ? `<td class="muted">${shortDay(e.date)}</td>` : ''}
      <td class="strong">${esc(e.note || c.name)}${sub ? `<div class="exp-sub">${sub}</div>` : ''}</td>
      <td>${catChip(c)}${subName(e) ? `<span class="sub-tag">${esc(subName(e))}</span>` : ''}</td>
      ${withActions ? `<td>${bookBadge(e.book)}</td><td class="muted small-td">${addedLabel(e.created)}</td>` : ''}
      <td class="r strong">${amtHTML(e)}</td>
      ${withActions ? `<td class="r actions"><button type="button" class="mini" data-edit="${e.id}" aria-label="Edit">${icon('edit', 'currentColor', 15)}</button><button type="button" class="mini danger" data-del="${e.id}" aria-label="Delete">${icon('trash', 'currentColor', 15)}</button></td>` : ''}
    </tr>`;
  };
  let body = '';
  if (withActions) {
    groupByDay(list).forEach((g) => {
      body += `<tr class="group"><td colspan="6"><span>${dayLabel(g.date)}</span><span>${dayTotal(g.items)}</span></td></tr>`;
      body += g.items.map(row).join('');
    });
  } else body = list.map(row).join('');
  return `<div class="table-wrap"><table class="table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function deskHome() {
  const { y, m } = state.month;
  const list = allInMonth(y, m);
  const total = sum(list);
  const biz = list.filter((e) => e.book === 'business');
  const living = total - sum(biz);
  const budget = Number(state.settings.monthlyBudget) || 0;
  const left = budget - living;
  const house = inMonth('house', y, m);
  const houseAll = state.expenses.filter((e) => e.book === 'house');
  const recent = state.expenses.slice(0, 8);
  const subsM = activeSubs().reduce((s, x) => s + subMonthlyUSD(x), 0);
  const nextSub = activeSubs()[0];
  return `
    ${tipCard()}
    <div class="desk-head">${monthSwitcher('home')}<div class="muted">All books · USD · ${Number(rate()).toLocaleString('en-US')} ៛ = $1</div></div>
    <div class="stats home-stats">
      <div class="card stat"><div class="label">Spent this month</div><div class="stat-num">${usd(total)}</div>
        ${budget ? `<div class="bar"><span style="width:${Math.min(100, living / budget * 100)}%"></span></div><div class="muted">${Math.round(living / budget * 100)}% of ${usd(budget)} budget · ${left >= 0 ? usd(left) + ' left' : usd(-left) + ' over'}${sum(biz) ? ' · business not counted' : ''}</div>` : ''}${compareLine(y, m, total)}${paceLine(y, m, living)}</div>
      <div class="card stat"><div class="label">In riel</div><div class="stat-num">${riel(total * rate())}</div><div class="muted">${plural(list.length, 'expense', 'expenses')} this month</div>${cardLine(list)}</div>
      <a class="card stat link-card" href="#subs"><div class="label">Regular payments</div><div class="stat-num">${usd(subsM)}<span class="per"> /month</span></div><div class="muted">${nextSub ? `${esc(nextSub.name)} ${kindOfSub(nextSub) === 'bill' ? 'due' : 'renews'} ${inDays(daysUntil(nextSub.next))}` : 'None added yet'}</div></a>
      <a class="card stat link-card" href="#house"><div class="label">House this month · included</div><div class="stat-num">${usd(sum(house))}</div><div class="muted">All time ${usd(sum(houseAll))}</div></a>
      <a class="card stat link-card" href="#business"><div class="label">Business this month · included</div><div class="stat-num">${usd(sum(biz))}</div><div class="muted">Got back ${usd(received(biz))} this month</div></a>
    </div>
    <div class="desk-cols">
      <div class="col-main">
        <div class="card cat-card"><div class="card-title">By category</div>${categoryBreakdown(list, 2, true, 4, { label: 'Total spent', period: { y, m } })}</div>
        <div class="card table-card"><div class="row pad-x"><div class="card-title">Recent expenses</div><a href="#history">See all</a></div>${deskTable(recent, true, false)}</div>
      </div>
      <div class="side-col">${goalCard()}${billsDueCard()}${deskQuickAdd()}${cashflowCard(list, y, m)}${budgetsCard(list, y, m)}${trendCard(y, m)}</div>
    </div>`;
}

// =====================================================================
// History
// =====================================================================
function historyList() {
  const h = state.hist;
  const q = h.q.trim().toLowerCase();
  return state.expenses.filter((e) =>
    (h.book === 'all' || e.book === h.book) &&
    (h.y === 'all' || inPeriod(e, h.y, h.m)) &&
    (h.cat === 'all' || e.categoryId === h.cat) &&
    (h.cat === 'all' || !h.sub || h.sub === 'all' || (h.sub === 'none' ? !subName(e) : e.subId === h.sub)) &&
    (!h.pay || h.pay === 'all' || (e.paidWith || 'cash') === h.pay) &&
    (!q || (e.note || '').toLowerCase().includes(q) || cat(e.categoryId).name.toLowerCase().includes(q) || subName(e).toLowerCase().includes(q)));
}
// When one category is picked in History: how its money splits across its sub categories
function subBreakdown() {
  const h = state.hist;
  if (h.cat === 'all' || !subsOf(h.cat).length) return '';
  const saved = h.sub; h.sub = 'all';
  const list = historyList(); h.sub = saved;
  const inc = isIncomeCat(h.cat);
  const val = (l) => inc ? received(l) : sum(l);
  const total = val(list);
  if (!total) return '';
  const c = cat(h.cat), col = catColor(c.color, isDark());
  const rows = subsOf(h.cat).map((x) => ({ id: x.id, name: x.name, items: list.filter((e) => e.subId === x.id) }))
    .concat([{ id: 'none', name: 'No sub category', items: list.filter((e) => !subName(e)) }])
    .map((r) => ({ ...r, v: val(r.items) })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
  return `<div class="card sub-break">
    <div class="row"><div class="card-title">${esc(c.name)} by sub category</div>${h.sub && h.sub !== 'all' ? '<button type="button" class="link-btn" data-hsub="all" style="padding:0">Show all</button>' : ''}</div>
    ${rows.map((r) => `<button type="button" class="sb-row ${h.sub === r.id ? 'sel' : ''}" data-hsub="${r.id}">
      <span class="sb-name">${esc(r.name)} <span class="muted">· ${r.items.length}</span></span>
      <span class="sb-bar"><span style="width:${r.v / total * 100}%;background:${col.fg};opacity:${r.id === 'none' ? 0.45 : 1}"></span></span>
      <span class="sb-amt">${inc ? '+' : ''}${usd(r.v)}</span><span class="sb-pct">${Math.round(r.v / total * 100)}%</span>
    </button>`).join('')}
  </div>`;
}
function dayTotal(items) {
  const out = sum(items), got = received(items);
  return [out ? usd(out) : '', got ? `<span class="amt-in">+${usd(got)}</span>` : ''].filter(Boolean).join(' · ') || usd(0);
}
function groupByDay(list) {
  const groups = [];
  list.forEach((e) => {
    const k = ymd(e.date);
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { g = { k, date: e.date, items: [] }; groups.push(g); }
    g.items.push(e);
  });
  return groups;
}
function historyFilters() {
  const h = state.hist;
  const books = h.book === 'all' ? state.cats.filter((c) => !c.deleted) : catsFor(h.book, true);
  const catOpts = ['<option value="all">All categories</option>'].concat(books.map((c) =>
    `<option value="${c.id}" ${h.cat === c.id ? 'selected' : ''}>${esc(c.name)}${h.book === 'all' && c.book !== 'personal' ? ` (${bookLabel(c.book)})` : ''}</option>`)).join('');
  const seen = new Set();
  const months = [];
  const pushM = (y, m) => { const k = y + '-' + m; if (!seen.has(k)) { seen.add(k); months.push([y, m]); } };
  const cp = periodOf(new Date());
  for (let i = 0; i < 12; i++) { const d = new Date(cp.y, cp.m - i, 1); pushM(d.getFullYear(), d.getMonth()); }
  state.expenses.forEach((e) => { const p = entryPeriod(e); pushM(p.y, p.m); });
  months.sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]));
  const monthOpts = [`<option value="all" ${h.y === 'all' ? 'selected' : ''}>All time</option>`]
    .concat(months.map(([y, m]) => `<option value="${y}-${m}" ${y === h.y && m === h.m ? 'selected' : ''}>${periodLabel(y, m)}</option>`));
  return `
    <label class="search">${icon('search', 'currentColor', 18)}<input id="histQ" aria-label="Search notes" placeholder="Search notes" value="${esc(h.q)}"></label>
    <div class="filters">
      <select class="select" id="histMonth" aria-label="Month">${monthOpts.join('')}</select>
      <select class="select" id="histBook" aria-label="Book">
        <option value="personal" ${h.book === 'personal' ? 'selected' : ''}>Personal</option>
        <option value="house" ${h.book === 'house' ? 'selected' : ''}>House</option>
        <option value="business" ${h.book === 'business' ? 'selected' : ''}>Business</option>
        <option value="all" ${h.book === 'all' ? 'selected' : ''}>All books</option>
      </select>
      <select class="select" id="histCat" aria-label="Category">${catOpts}</select>
      ${h.cat !== 'all' && subsOf(h.cat).length ? `<select class="select" id="histSub" aria-label="Sub category"><option value="all">All sub categories</option>${subsOf(h.cat).map((x) => `<option value="${x.id}" ${h.sub === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="none" ${h.sub === 'none' ? 'selected' : ''}>No sub category</option></select>` : ''}
      <select class="select" id="histPay" aria-label="Paid with"><option value="all">Any payment</option>${PAY.map(([v, l]) => `<option value="${v}" ${h.pay === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>`;
}
function phoneHistoryBody() {
  const list = historyList();
  if (!list.length) return `<div class="card empty">${state.loaded ? 'No expenses match.' : 'Loading…'}</div>`;
  const got = received(list);
  return `<div class="muted" style="padding:0 4px">${plural(list.length, 'entry', 'entries')} · spent <b style="color:var(--text)">${usd(sum(list))}</b>${got ? ` · received <b class="amt-in">${usd(got)}</b>` : ''}</div>` +
    groupByDay(list).map((g) => `
    <div class="section">
      <div class="day-head"><span>${dayLabel(g.date)}</span><span>${dayTotal(g.items)}</span></div>
      <div class="list">${g.items.map((x) => expenseRow(x, true)).join('')}</div>
    </div>`).join('');
}
function phoneHistory() {
  return `<h1 class="title">History</h1>${historyFilters()}<div id="subBreak">${subBreakdown()}</div><div id="histBody" class="sections">${phoneHistoryBody()}</div>`;
}
function histCount(list) { const got = received(list); return `${plural(list.length, 'entry', 'entries')} · spent <b style="color:var(--text)">${usd(sum(list))}</b>${got ? ` · received <b class="amt-in">${usd(got)}</b>` : ''}`; }
function deskHistory() {
  const list = historyList();
  return `
    <div class="desk-head"><h1 class="title" style="margin:0">History</h1><div class="muted" id="histCount">${histCount(list)}</div></div>
    <div class="desk-filters">${historyFilters()}</div>
    <div id="subBreak">${subBreakdown()}</div>
    <div class="card table-card" id="histBody">${deskTable(list, false, true)}</div>
    <div class="muted">Click a row to edit it. Hover a row to delete it.</div>`;
}

// =====================================================================
// House
// =====================================================================
function houseScreen(desk) {
  const all = state.expenses.filter((e) => e.book === 'house');
  const r = state.houseRange;
  const y = now.getFullYear();
  const inRange = all.filter((e) => r === 'all' || (r === 'year' ? e.date.getFullYear() === y : sameMonth(e.date, y, now.getMonth())));
  const total = sum(inRange);
  const first = all.length ? all[all.length - 1].date : null;
  const thisMonth = sum(all.filter((e) => sameMonth(e.date, y, now.getMonth())));
  const rangeLabel = { all: 'all time', year: 'in ' + y, month: 'this month' }[r];

  const yearsMap = {};
  all.forEach((e) => { const k = e.date.getFullYear(); yearsMap[k] = (yearsMap[k] || 0) + (Number(e.amountUSD) || 0); });
  const years = Object.keys(yearsMap).map(Number).sort((a, b) => a - b).slice(-8);
  const max = Math.max(1, ...years.map((k) => yearsMap[k]));
  const bars = years.length ? years.map((k) => `<div class="ybar"><div class="ybar-val">${usd0(yearsMap[k])}</div><div class="ybar-col" style="height:${Math.max(4, Math.round(yearsMap[k] / max * 96))}px;${k === y ? 'background:var(--green)' : ''}"></div><div class="ybar-lbl">${k}</div></div>`).join('')
    : '<div class="muted">Add or import house expenses to see the years.</div>';

  const seg = [['all', 'All time'], ['year', String(y)], ['month', 'This month']].map(([v, l]) =>
    `<button type="button" data-hrange="${v}" aria-pressed="${r === v}">${l}</button>`).join('');

  const hero = `<div class="card">
      <div class="label">Spent on the house, ${rangeLabel}</div>
      <div class="amount-line"><div class="big-amount">${usd(total)}</div><div class="muted">≈ ${rielShort(total * rate())}</div></div>
      <div class="muted">${first ? `Since ${fmtMonthShort(first)} · ` : ''}${plural(all.length, 'entry', 'entries')} · this month ${usd(thisMonth)}</div>
    </div>`;
  const yearsCard = `<div class="card"><div class="card-title">By year</div><div class="ybars">${bars}</div></div>`;
  const catCard = `<div class="card cat-card"><div class="card-title">By category · ${rangeLabel}</div>${categoryBreakdown(inRange, 1, false, 0, { label: 'Total spent', period: r === 'month' ? { y, m: now.getMonth() } : 'all' })}</div>`;
  const actions = `<div class="house-actions">
      <a class="btn btn-plain" href="#history" id="seeHouse">See all house expenses</a>
      <a class="btn btn-plain dashed" href="#import" id="goImport">${icon('download', 'currentColor', 18)}Import past house expenses</a>
    </div>`;
  const head = `<div class="${desk ? 'desk-head' : 'row'}" style="align-items:flex-start">
      <div><h1 class="title" style="margin:0">House</h1><p class="muted" style="margin:4px 0 0">Homeland house</p></div>
      <button class="round-btn green" type="button" id="addHouse" aria-label="Add house expense">${icon('plus', '#0A0A0A', 20)}</button>
    </div>`;
  const tx = txCard(inRange, 'house', rangeLabel, desk);
  if (!desk) return `${head}<div class="seg" role="group" aria-label="Period">${seg}</div>${hero}${yearsCard}${catCard}${tx}${actions}`;
  return `${head}<div class="seg" role="group" aria-label="Period" style="max-width:420px">${seg}</div>
    <div class="desk-cols">
      <div class="col-main">${hero}${tx}${yearsCard}</div>
      <div class="side-col">${catCard}${actions}</div>
    </div>`;
}

// =====================================================================
// Business (my own money in the suits business)
// =====================================================================
function projSwitch(active) {
  return `<div class="seg" role="group" aria-label="Project">
    <a href="#house" class="seg-link" aria-pressed="${active === 'house'}">House</a>
    <a href="#business" class="seg-link" aria-pressed="${active === 'business'}">Business</a>
  </div>`;
}
// Put in vs got back: monthly bars + payback line (running total) + payback progress
const MON3 = (y, m) => monthLabel(y, m).split(' ')[0].slice(0, 3);
function bizChart(all) {
  if (!all.length) return '';
  const first = all.reduce((a, e) => (e.date < a ? e.date : a), all[0].date);
  const months = [];
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const l = all.filter((e) => sameMonth(e.date, d.getFullYear(), d.getMonth()));
    months.push({ y: d.getFullYear(), m: d.getMonth(), out: sum(l), got: received(l) });
  }
  let run = 0; months.forEach((x) => { run += x.got - x.out; x.net = run; });
  const span = state.bizSpan || '12';
  const shown = span === 'all' ? months : months.slice(-12);
  while (shown.length < 6) { const f = shown[0]; const d = new Date(f.y, f.m - 1, 1); shown.unshift({ y: d.getFullYear(), m: d.getMonth(), out: 0, got: 0, net: 0, pad: true }); }
  const totOut = sum(all), totGot = received(all), net = totGot - totOut;
  const pct = totOut ? Math.min(100, Math.round(totGot / totOut * 100)) : 0;
  const maxBar = Math.max(1, ...shown.map((x) => Math.max(x.out, x.got)));
  // payback line scale
  const nets = shown.map((x) => x.net);
  let lo = Math.min(0, ...nets), hi = Math.max(0, ...nets); if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const n = shown.length, X = (i) => (i + 0.5) / n * 100, Y = (v) => (hi - v) / (hi - lo) * 100;
  const pts = shown.map((x, i) => [X(i), Y(x.net)]);
  // smooth curve through the points
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`; }
  const z = Y(0);
  const area = `${d} L ${pts[n - 1][0]} ${z} L ${pts[0][0]} ${z} Z`;
  const last = shown[n - 1];
  const many = n > 14;
  const cols = shown.map((x, i) => `<button type="button" class="bc-col ${x.pad ? 'pad' : ''}" data-bm="${i}" aria-label="${monthLabel(x.y, x.m)}">
      <span class="bc-bars"><span class="bc-b out" style="height:${x.out ? Math.max(3, x.out / maxBar * 100) : 0}%"></span><span class="bc-b in" style="height:${x.got ? Math.max(3, x.got / maxBar * 100) : 0}%"></span></span>
      <span class="bc-lbl">${many && i % 2 ? '' : MON3(x.y, x.m)}${x.m === 0 || i === 0 ? `<i>${String(x.y).slice(2)}</i>` : ''}</span>
    </button>`).join('');
  const info = (x) => `<b>${monthLabel(x.y, x.m)}</b><span><i class="dot-o"></i>Put in ${usd(x.out)}</span><span><i class="dot-g"></i>Got back ${usd(x.got)}</span><span>Running total <b class="${x.net >= 0 ? 'amt-in' : 'amt-neg'}">${x.net >= 0 ? '+' : '−'}${usd(Math.abs(x.net))}</b></span>`;
  state._bizMonths = shown; state._bizInfo = info;
  return `<div class="card biz-chart">
    <div class="row"><div class="card-title">Put in vs got back</div>
      ${months.length > 12 ? `<div class="seg small" role="group" aria-label="Range"><button type="button" data-bspan="12" aria-pressed="${span === '12'}">12 months</button><button type="button" data-bspan="all" aria-pressed="${span === 'all'}">All</button></div>` : ''}</div>
    <div class="payback">
      <div class="pb-top"><span>Paid back</span><b>${pct}%</b></div>
      <div class="pb-bar"><span style="width:${pct}%"></span></div>
      <div class="pb-sub muted">${usd(totGot)} back of ${usd(totOut)} put in${net >= 0 ? ' · <b class="amt-in">fully paid back</b>' : ` · ${usd(-net)} to go`}</div>
    </div>
    <div class="bc-info" id="bcInfo">${info(last)}</div>
    <div class="bc-wrap">
      <div class="bc-cols">${cols}</div>
    </div>
    <div class="bc-key"><span><i class="dot-o"></i>Put in</span><span><i class="dot-g"></i>Got back</span><span><i class="dash"></i>Running total</span></div>
    <div class="bc-line">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="bcUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3CCB5A" stop-opacity=".35"/><stop offset="1" stop-color="#3CCB5A" stop-opacity="0"/></linearGradient>
          <linearGradient id="bcDn" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FF7A2F" stop-opacity=".3"/><stop offset="1" stop-color="#FF7A2F" stop-opacity="0"/></linearGradient>
          <clipPath id="bcAbove"><rect x="0" y="0" width="100" height="${z}"/></clipPath>
          <clipPath id="bcBelow"><rect x="0" y="${z}" width="100" height="${100 - z}"/></clipPath>
        </defs>
        <path d="${area}" fill="url(#bcUp)" clip-path="url(#bcAbove)"/>
        <path d="${area}" fill="url(#bcDn)" clip-path="url(#bcBelow)"/>
        <line x1="0" x2="100" y1="${z}" y2="${z}" class="bc-zero" vector-effect="non-scaling-stroke"/>
        <path d="${d}" fill="none" class="bc-path" clip-path="url(#bcAbove)" stroke="#3CCB5A" vector-effect="non-scaling-stroke"/>
        <path d="${d}" fill="none" class="bc-path" clip-path="url(#bcBelow)" stroke="#FF7A2F" vector-effect="non-scaling-stroke"/>
      </svg>
      <span class="bc-zero-lbl" style="top:calc(10px + (100% - 20px) * ${(z / 100).toFixed(4)})">Break-even</span>
      <span class="bc-dot ${last.net >= 0 ? 'up' : 'dn'}" style="left:${pts[n - 1][0]}%;top:calc(10px + (100% - 20px) * ${(pts[n - 1][1] / 100).toFixed(4)})"></span>
      <span class="bc-end ${last.net >= 0 ? 'up' : 'dn'}" style="top:calc(10px + (100% - 20px) * ${(pts[n - 1][1] / 100).toFixed(4)})">${last.net >= 0 ? '+' : '−'}${usd0(Math.abs(last.net))}</span>
      <span class="bc-hover" id="bcHover"></span>
    </div>
  </div>`;
}
function bindBizChart() {
  const box = document.querySelector('.biz-chart'); if (!box) return;
  const info = $('#bcInfo'), months = state._bizMonths, hov = $('#bcHover');
  const show = (i) => {
    const x = months[i]; if (!x) return;
    info.innerHTML = state._bizInfo(x);
    $$('.bc-col').forEach((c) => c.classList.toggle('on', Number(c.dataset.bm) === i));
    if (hov) { hov.style.left = ((i + 0.5) / months.length * 100) + '%'; hov.style.opacity = 1; }
  };
  $$('.bc-col').forEach((c) => { const i = Number(c.dataset.bm); c.onmouseenter = () => show(i); c.onclick = () => show(i); });
  $$('[data-bspan]').forEach((b) => { b.onclick = () => { state.bizSpan = b.dataset.bspan; render(); }; });
}
// Entries of one book (House or Business) for the chosen period, newest first
let hideBookLabel = false; // true while drawing a House or Business page's own list
function txCard(list, book, rangeLabel, desk) {
  hideBookLabel = true;
  const lim = (state.txLimit || {})[book] || 15;
  const shown = list.slice(0, lim);
  const more = list.length - shown.length;
  let body;
  if (!list.length) body = `<div class="muted" style="padding:8px 0">No entries ${rangeLabel}.</div>`;
  else if (desk) body = `<div class="tx-table">${deskTable(shown, true, false)}</div>`;
  else body = groupByDay(shown).map((g) => `<div class="tx-day"><span>${dayLabel(g.date)}</span><span>${dayTotal(g.items)}</span></div><div class="list">${g.items.map((x) => expenseRow(x)).join('')}</div>`).join('');
  return `<div class="card tx-card">
    <div class="row"><div class="card-title">Transactions · ${rangeLabel}</div><span class="muted" style="font-size:13px">${plural(list.length, 'entry', 'entries')}</span></div>
    ${body}
    ${more > 0 ? `<button type="button" class="btn btn-plain" data-txmore="${book}">Show ${Math.min(15, more)} more</button>` : ''}
  </div>`.replace(/^/, () => { hideBookLabel = false; return ''; });
}
// When will the business have paid me back? Uses the average profit share of the last 6 months
function paybackCard(all) {
  const putIn = sum(all), got = received(all), remaining = putIn - got;
  const incomes = all.filter((e) => e.type === 'income');
  if (!putIn) return '';
  let body;
  if (remaining <= 0) body = `<div class="pf-big amt-in">Fully paid back</div><div class="muted">You've got back everything you put in.</div>`;
  else if (!incomes.length) body = `<div class="muted">The forecast appears after your first profit share.</div>`;
  else {
    // finished months only: the profit share for this month usually comes at its end
    const first = incomes.reduce((a, e) => (e.date < a ? e.date : a), incomes[0].date);
    const paidThisMonth = incomes.some((e) => sameMonth(e.date, now.getFullYear(), now.getMonth()));
    const lastM = paidThisMonth ? new Date(now.getFullYear(), now.getMonth(), 1) : new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const elapsed = (lastM.getFullYear() - first.getFullYear()) * 12 + lastM.getMonth() - first.getMonth() + 1;
    const win = Math.min(6, Math.max(1, elapsed));
    const since = new Date(lastM.getFullYear(), lastM.getMonth() - win + 1, 1);
    const until = new Date(lastM.getFullYear(), lastM.getMonth() + 1, 1);
    const monthsVals = [];
    for (let i = 0; i < win; i++) { const d = new Date(since.getFullYear(), since.getMonth() + i, 1); monthsVals.push(incomes.filter((e) => sameMonth(e.date, d.getFullYear(), d.getMonth())).reduce((t, e) => t + (e.amountUSD || 0), 0)); }
    const avg = monthsVals.reduce((t, v) => t + v, 0) / win;
    const lo = Math.min(...monthsVals), hi = Math.max(...monthsVals);
    const span = (perMonth) => { if (!perMonth) return null; const mm = Math.ceil(remaining / perMonth); const y2 = Math.floor(mm / 12), m2 = mm % 12; return { mm, txt: `${y2 ? plural(y2, 'year', 'years') : ''}${y2 && m2 ? ' ' : ''}${m2 ? plural(m2, 'month', 'months') : ''}` || '1 month' }; };
    if (!avg) body = `<div class="muted">No profit share in the last ${win} months, so there's no forecast yet.</div>`;
    else {
      const mid = span(avg), fast = span(hi), slow = span(lo);
      const when = new Date(now.getFullYear(), now.getMonth() + mid.mm, 1);
      const pct = Math.min(100, got / putIn * 100);
      const early = win < 6;
      body = `<div class="pf-big">${mid.txt}</div>
        <div class="muted">until you get your money back · around <b>${monthLabel(when.getFullYear(), when.getMonth())}</b></div>
        <div class="pf-track"><span style="width:${Math.max(pct, 1.5)}%"></span><i class="pf-now" style="left:${Math.max(pct, 1.5)}%"></i></div>
        <div class="pf-ends muted"><span>Today · ${Math.round(pct)}% back</span><span>${monthLabel(when.getFullYear(), when.getMonth())} · 100%</span></div>
        <div class="pf-facts">
          <div><span class="muted">Average profit share</span><b>${usd(avg)}<span class="muted"> /month</span></b></div>
          <div><span class="muted">Still to get back</span><b>${usd(remaining)}</b></div>
        </div>
        ${hi !== lo ? `<div class="pf-range">
          <div><span class="dot-g"></span><span class="grow">If every month is like your best (${usd0(hi)})</span><b>${fast.txt}</b></div>
          ${lo > 0 ? `<div><span class="dot-o"></span><span class="grow">If every month is like your lowest (${usd0(lo)})</span><b>${slow.txt}</b></div>` : ''}
        </div>` : ''}
        <div class="muted" style="font-size:12px">${early ? `<b>Early estimate</b>: based on only ${plural(win, 'month', 'months')} of profit share. It gets more reliable each month.` : 'Based on the last 6 months.'} More profit share brings it closer; more of your money put in pushes it further.</div>`;
    }
  }
  return `<div class="card payback-card"><div class="card-title">${icon('pace', 'currentColor', 18)}Payback forecast</div>${body}</div>`;
}
function bizCashCard(all) {
  if (!all.length) return '';
  const got = received(all);
  const spentBiz = all.filter((e) => isBizSpend(e) && paidFrom(e) === 'business').reduce((t, e) => t + (e.amountUSD || 0), 0);
  const fromMe = all.filter((e) => isBizSpend(e) && paidFrom(e) === 'personal').reduce((t, e) => t + (e.amountUSD || 0), 0);
  const cash = got - spentBiz;
  return `<div class="card biz-cash">
    <div class="row"><div class="card-title">${icon('coins', 'currentColor', 18)}Business cash</div><b class="bc-amt ${cash < 0 ? 'amt-neg' : ''}">${cash < 0 ? '−' : ''}${usd(Math.abs(cash))}</b></div>
    <div class="muted" style="font-size:13px">Profit share kept in the business and not spent yet.</div>
    <div class="bcash-rows">
      <div><span class="dot-g"></span><span class="grow">Profit share received</span><b>${usd(got)}</b></div>
      <div><span class="dot-o"></span><span class="grow">Paid from business money</span><b>− ${usd(spentBiz)}</b></div>
      <div class="muted"><span class="dot-p"></span><span class="grow">Paid from your personal money</span><b>${usd(fromMe)}</b></div>
    </div>
    ${cash < 0 ? '<div class="muted" style="font-size:12px">Below zero: some spending marked "Business money" was probably paid with personal money.</div>' : ''}
  </div>`;
}
function businessScreen(desk) {
  const all = state.expenses.filter((e) => e.book === 'business');
  const r = state.bizRange;
  const y = now.getFullYear();
  const inRange = all.filter((e) => r === 'all' || (r === 'year' ? e.date.getFullYear() === y : sameMonth(e.date, y, now.getMonth())));
  const out = sum(inRange), got = received(inRange), net = got - out;
  const rangeLabel = { all: 'all time', year: 'in ' + y, month: 'this month' }[r];
  const seg = [['all', 'All time'], ['year', String(y)], ['month', 'This month']].map(([v, l]) =>
    `<button type="button" data-brange="${v}" aria-pressed="${r === v}">${l}</button>`).join('');

  const verdict = !all.length ? 'Add what you put in and the profit share you get back.'
    : net >= 0 ? `You've got back <b class="amt-in">${usd(net)}</b> more than you put in, ${rangeLabel}.`
    : `<b>${usd(-net)}</b> of your money is still in the business, ${rangeLabel}.`;
  const hero = `<div class="card">
      <div class="label">My money in the business, ${rangeLabel}</div>
      <div class="money3">
        <div><div class="muted">Put in</div><div class="m3">${usd(out)}</div></div>
        <div><div class="muted">Got back</div><div class="m3 amt-in">${usd(got)}</div></div>
        <div><div class="muted">Net</div><div class="m3 ${net >= 0 ? 'amt-in' : 'amt-neg'}">${net >= 0 ? '+' : '−'}${usd(Math.abs(net))}</div></div>
      </div>
      <div class="muted" style="font-size:14px;line-height:1.45">${verdict}</div>
    </div>`;

  const ym = {};
  all.forEach((e) => { const k = e.date.getFullYear(); ym[k] = ym[k] || { out: 0, got: 0 }; if (e.type === 'income') ym[k].got += Number(e.amountUSD) || 0; else ym[k].out += Number(e.amountUSD) || 0; });
  const years = Object.keys(ym).map(Number).sort((a, b) => b - a);
  const yearsCard = `<div class="card"><div class="card-title">By year</div>
    ${years.length ? `<div class="ytable"><div class="yt-row yt-head"><span>Year</span><span>Put in</span><span>Got back</span><span>Net</span></div>
      ${years.map((k) => { const n = ym[k].got - ym[k].out; return `<div class="yt-row"><span>${k}</span><span>${usd(ym[k].out)}</span><span class="amt-in">${usd(ym[k].got)}</span><span class="${n >= 0 ? 'amt-in' : 'amt-neg'}">${n >= 0 ? '+' : '−'}${usd(Math.abs(n))}</span></div>`; }).join('')}</div>`
      : '<div class="muted">Nothing yet.</div>'}</div>`;
  const catCard = `<div class="card cat-card"><div class="card-title">What I put in · ${rangeLabel}</div>${categoryBreakdown(inRange, 1, false, 0, { label: 'Put in', period: r === 'month' ? { y, m: now.getMonth() } : 'all' })}</div>`;
  const actions = `<div class="house-actions">
      <button class="btn small-btn tall" type="button" id="addBizIn">${icon('plus', '#0A0A0A', 18)}Record profit share</button>
      <button class="btn btn-plain" type="button" id="addBizOut">Add money I put in</button>
      <a class="btn btn-plain" href="#history" id="seeBiz">See all business entries</a>
    </div>`;
  const head = `<div class="${desk ? 'desk-head' : 'row'}" style="align-items:flex-start">
      <div><h1 class="title" style="margin:0">Business</h1><p class="muted" style="margin:4px 0 0">My own money in the suits business</p></div>
      <button class="round-btn green" type="button" id="addBizTop" aria-label="Add business entry">${icon('plus', '#0A0A0A', 20)}</button>
    </div>`;
  const chart = bizChart(all);
  const tx = txCard(inRange, 'business', rangeLabel, desk);
  const pb = paybackCard(all), bc = bizCashCard(all);
  if (!desk) return `${head}<div class="seg" role="group" aria-label="Period">${seg}</div>${hero}${pb}${chart}${bc}${actions}${tx}${yearsCard}${catCard}`;
  return `${head}<div class="seg" role="group" aria-label="Period" style="max-width:420px">${seg}</div>
    <div class="desk-cols"><div class="col-main">${hero}${chart}${tx}${yearsCard}</div><div class="side-col">${actions}${pb}${bc}${catCard}</div></div>`;
}

// =====================================================================
// Import
// =====================================================================
function importScreen() {
  const im = state.imp;
  const cats = catsFor(im.book);
  const p = im.parsed;
  let preview = '';
  if (p && p.error) preview = `<div class="card"><div class="error">${esc(p.error)}</div></div>`;
  else if (p) {
    const ok = p.rows.filter((r) => !r.issues.length);
    const bad = p.rows.filter((r) => r.issues.length);
    const unknown = ok.filter((r) => !r.categoryId);
    const names = [...new Set(unknown.map((r) => r.catName || '(empty)'))];
    if (!im.fallbackCat || !cats.some((c) => c.id === im.fallbackCat)) im.fallbackCat = (cats.find((c) => /other/i.test(c.name)) || cats[cats.length - 1] || {}).id;
    const total = ok.reduce((s, r) => s + toUSD(r.amount, r.currency), 0);
    preview = `<div class="card">
      <div class="row"><span class="card-title">3 · Check before import</span><span class="muted">${plural(ok.length, 'row', 'rows')} ready · ${usd(total)}</span></div>
      ${unknown.length ? `<div class="warn">${plural(unknown.length, 'row has', 'rows have')} a category I don't know (${names.slice(0, 4).map(esc).join(', ')}${names.length > 4 ? '…' : ''}).
        <label class="warn-pick">Put them in <select class="select" id="impFallback">${cats.map((c) => `<option value="${c.id}" ${c.id === im.fallbackCat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <div class="muted">Or add those categories in Settings first, then choose the file again.</div></div>` : ''}
      ${bad.length ? `<div class="warn bad">${plural(bad.length, 'row', 'rows')} will be skipped:<ul>${bad.slice(0, 6).map((r) => `<li>Row ${r.rowNo}: ${r.issues.join(', ')}</li>`).join('')}${bad.length > 6 ? `<li>…and ${bad.length - 6} more</li>` : ''}</ul></div>` : ''}
      <div class="imp-list">${ok.slice(0, 6).map((r) => `<div class="imp-row"><span class="grow"><span class="exp-title">${esc(r.note || r.catName || 'Expense')}</span><span class="exp-sub">${shortDay(r.date)} · ${r.categoryId ? esc(cat(r.categoryId).name) : `<span class="warn-text">${esc(r.catName || 'no category')} → ${esc(cat(im.fallbackCat).name)}</span>`}</span></span><b>${r.currency === 'KHR' ? riel(r.amount) : usd(r.amount)}</b></div>`).join('')}
      ${ok.length > 6 ? `<div class="muted" style="padding-top:8px">…and ${ok.length - 6} more</div>` : ''}</div>
    </div>
    <div class="error" id="impErr">${esc(im.progress && im.progress.startsWith('!') ? im.progress.slice(1) : '')}</div>
    <button class="btn" type="button" id="doImport" ${ok.length && !im.busy ? '' : 'disabled'}>${im.busy ? esc(im.progress || 'Importing…') : `Import ${plural(ok.length, 'expense', 'expenses')}`}</button>`;
  }
  return `
    <div class="row" style="justify-content:flex-start;gap:12px">
      <a href="#${state.impBack || 'house'}" class="round-btn" aria-label="Back">${icon('left', 'currentColor', 18)}</a>
      <h1 class="title" style="margin:0;font-size:22px">Import past expenses</h1>
    </div>
    <div class="section"><div class="section-title">Import into</div>
      <div class="seg" role="group" aria-label="Book">
        ${BOOKS.map(([v, l]) => `<button type="button" data-ibook="${v}" aria-pressed="${im.book === v}">${l}</button>`).join('')}
      </div></div>
    <div class="card step"><span class="step-n">1</span><div class="grow"><div class="card-title">Fill in the template</div><div class="muted">Date · Amount · Currency · Category · Note</div></div>
      <button class="btn btn-plain mini-btn" type="button" id="tplX">Excel</button><button class="btn btn-plain mini-btn" type="button" id="tplC">CSV</button></div>
    <div class="card step"><span class="step-n">2</span><div class="grow"><div class="card-title">${im.fileName ? esc(im.fileName) : 'Choose your file'}</div><div class="muted">${p && p.rows ? plural(p.rows.length, 'row', 'rows') + ' found' : '.xlsx, .xls or .csv'}</div></div>
      <label class="btn btn-plain mini-btn file-btn">${im.fileName ? 'Change' : 'Choose file'}<input type="file" id="impFile" accept=".xlsx,.xls,.csv,text/csv"></label></div>
    ${preview}
    <a href="#add" class="center-link" id="oneByOne">Or add one at a time with a past date</a>`;
}
function bindImport() {
  const im = state.imp;
  $$('[data-ibook]').forEach((b) => { b.onclick = async () => {
    if (im.book === b.dataset.ibook) return;
    im.book = b.dataset.ibook; im.fallbackCat = null;
    if (im.file) { try { im.parsed = await parseFile(im.file, im.book, catsFor(im.book)); } catch (e) { im.parsed = { error: e.message }; } }
    render();
  }; });
  $('#tplX').onclick = () => downloadTemplate(im.book, catsFor(im.book), 'xlsx').catch((e) => toast(e.message));
  $('#tplC').onclick = () => downloadTemplate(im.book, catsFor(im.book), 'csv').catch((e) => toast(e.message));
  $('#impFile').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    im.file = file; im.fileName = file.name; im.progress = '';
    try { im.parsed = await parseFile(file, im.book, catsFor(im.book)); }
    catch (err) { im.parsed = { error: 'Could not read this file: ' + err.message }; }
    render();
  };
  const fbk = $('#impFallback'); if (fbk) fbk.onchange = (e) => { im.fallbackCat = e.target.value; render(); };
  $('#oneByOne').onclick = (ev) => { ev.preventDefault(); state.returnTo = state.impBack || 'house'; state.form = newForm(im.book); location.hash = 'add'; };
  const go = $('#doImport'); if (go) go.onclick = runImport;
}
async function runImport() {
  const im = state.imp;
  const ok = im.parsed.rows.filter((r) => !r.issues.length);
  if (!ok.length) return;
  im.busy = true; im.progress = 'Importing…'; render();
  try {
    for (let i = 0; i < ok.length; i += 400) {
      const b = writeBatch(db);
      ok.slice(i, i + 400).forEach((r) => {
        b.set(doc(userCol('expenses')), {
          book: im.book, date: Timestamp.fromDate(r.date), amount: Number(r.amount), currency: r.currency,
          rateUsed: rate(), amountUSD: toUSD(r.amount, r.currency), categoryId: r.categoryId || im.fallbackCat,
          note: r.note, paidWith: r.paidWith || 'cash', type: isIncomeCat(r.categoryId || im.fallbackCat) ? 'income' : 'expense', source: 'import', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
      });
      im.progress = `Importing ${Math.min(i + 400, ok.length)} of ${ok.length}…`; render();
      await b.commit();
    }
    toast(`${plural(ok.length, 'expense', 'expenses')} imported`);
    const book = im.book;
    state.imp = { book, parsed: null, fileName: '', fallbackCat: null, busy: false, progress: '' };
    if (book === 'personal') state.hist = { ...state.hist, book: 'personal', y: 'all', cat: 'all', q: '' };
    location.hash = book === 'personal' ? 'history' : book;
  } catch (e) {
    im.busy = false; im.progress = '!Import stopped: ' + (e.code || e.message) + '. Check the internet connection and try again.';
    render();
  }
}

// =====================================================================
// Subscriptions
// =====================================================================
function subPills(s) {
  const st = s.status || 'active';
  const cyc = s.cycle === 'yearly' ? 'yearly' : 'monthly';
  const k = kindOfSub(s);
  return `<span class="pill kind-${k}">${kindName(k)}</span><span class="pill cyc-${cyc}">${cyc === 'yearly' ? 'Yearly' : 'Monthly'}</span><span class="pill st-${st}">${st === 'active' ? 'Active' : st === 'paused' ? 'Paused' : 'Cancelled'}</span>`;
}
function subRow(s) {
  const c = cat(s.categoryId);
  const d = daysUntil(s.next);
  const st = s.status || 'active';
  const k = kindOfSub(s), li = loanInfo(s);
  const meta = st !== 'active' ? 'No more renewals'
    : li && li.left <= 0 ? 'Paid off'
    : k === 'bill' ? (daysUntil(s.next) <= 0 ? 'Due now · type the amount' : `Due ${shortDay(s.next)} · about`)
    : `${k === 'subscription' ? 'Renews' : 'Next payment'} ${shortDay(s.next)}`;
  const loanBar = li ? `<span class="loan-bar"><span style="width:${li.pct}%"></span></span><span class="loan-txt">${li.left <= 0 ? 'Loan paid off' : `${usd0(li.left)} left · ${plural(li.togo, 'payment', 'payments')} to go`}</span>` : '';
  const per = s.cycle === 'yearly' ? `/year · ${usd(subMonthlyUSD(s))}/mo` : '/month';
  return `<button class="exp-row sub-line" type="button" data-sub="${s.id}">
    ${catTile(c, 40, 20, 12)}
    <span class="grow"><span class="exp-title">${esc(s.name)}</span><span class="exp-sub">${meta}</span>${loanBar}<span class="sub-pills in-row">${viaPill(s)}${subPills(s)}</span></span>
    <span class="via-col as-col">${viaPill(s)}</span>
    <span class="sub-pills as-col">${subPills(s)}</span>
    <span class="sub-amt"><b>${s.currency === 'KHR' ? riel(s.amount) : usd(s.amount)}</b><span class="exp-sub">${per}</span>${st === 'active' && d <= 7 ? `<span class="badge">${inDays(d)}</span>` : ''}</span>
  </button>`;
}
function subsScreen(desk) {
  // your dragged order first; anything without one (newly added) follows by next date
  const byOrder = (a, b) => (a.order || 1e9) - (b.order || 1e9) || a.next - b.next;
  const custom = state.subs.some((x) => x.order);
  const act = activeSubs().slice().sort(byOrder);
  const monthly = act.reduce((s, x) => s + subMonthlyUSD(x), 0);
  const soon = act.filter((s) => daysUntil(s.next) <= 7);
  const later = act.filter((s) => daysUntil(s.next) > 7);
  const inactive = state.subs.filter((s) => (s.status || 'active') !== 'active').sort(byOrder);
  const summary = `<div class="card">
      <div class="row" style="align-items:flex-end">
        <div style="display:flex;flex-direction:column;gap:6px"><div class="label">Per month</div><div class="big-amount" style="font-size:34px">${usd(monthly)}</div><div class="muted">${usd(monthly * 12)} a year</div></div>
        <div style="text-align:right"><div style="font-size:26px;font-weight:700">${act.length}</div><div class="muted">active</div></div>
      </div>
      ${monthly ? `<div class="kind-split">${RKINDS.map(([k, l]) => { const v = act.filter((x) => kindOfSub(x) === k).reduce((t, x) => t + subMonthlyUSD(x), 0); return v ? `<span class="ks-seg kind-${k}" style="flex:${v}" title="${l}"></span>` : ''; }).join('')}</div>
      <div class="kind-key">${RKINDS.map(([k, l]) => { const v = act.filter((x) => kindOfSub(x) === k).reduce((t, x) => t + subMonthlyUSD(x), 0); return v ? `<span><i class="kind-${k}"></i>${l} ${usd(v)}</span>` : ''; }).join('')}</div>` : ''}
    </div>`;
  const empty = !state.subs.length ? `<div class="card empty">${state.subsLoaded ? 'Nothing here yet. Tap <b>+</b> to add rent, a loan, a bill or a subscription like Netflix.' : 'Loading…'}</div>` : '';
  const lists = `
    ${state.subs.length ? '<div class="sub-cols"><span>Payment</span><span class="vc">Billed through</span><span>Type · Repeats · Status</span><span>Amount</span></div>' : ''}
    ${soon.length ? `<div class="section"><div class="section-title">Due soon</div><div class="list soon" data-subgroup="soon">${soon.map(subRow).join('')}</div></div>` : ''}
    ${later.length ? `<div class="section"><div class="section-head"><span class="section-title" style="padding:0">All regular payments</span>${custom ? '<button type="button" class="link-btn" id="subSortDate" style="padding:0;font-size:13px">Your order · Sort by date</button>' : '<span class="muted">Sorted by next date · hold to move</span>'}</div><div class="list" data-subgroup="later">${later.map(subRow).join('')}</div></div>` : ''}
    ${inactive.length ? `<div class="section"><div class="section-title">Paused and cancelled</div><div class="list dim" data-subgroup="off">${inactive.map(subRow).join('')}</div></div>` : ''}
    ${state.subs.length ? '<div class="muted center">Subscriptions, rent and loans are added to your expenses on their date. Bills remind you to type the amount.</div>' : ''}`;
  const head = `<div class="${desk ? 'desk-head' : 'row'}"><h1 class="title" style="margin:0">Regular payments</h1>
    <button class="round-btn green" type="button" id="addSub" aria-label="Add subscription">${icon('plus', '#0A0A0A', 20)}</button></div>`;
  if (!desk) return head + summary + empty + lists;
  // summary on top so the list gets the full width for its columns
  return `${head}<div class="subs-desk">${summary}${empty}${lists}</div>`;
}
function subFormScreen() {
  const f = state.subForm;
  const cats = catsFor(f.book);
  const kindCat = { subscription: /subscri/i, rent: /rent|ជួល/i, loan: /loan|កម្ចី/i, bill: /bill|utilit|electric|ភ្លើង/i };
  if (!cats.some((c) => c.id === f.categoryId)) f.categoryId = (cats.find((c) => kindCat[f.kind || 'subscription'].test(c.name)) || cats.find((c) => /bill/i.test(c.name)) || cats[0] || {}).id;
  const k = f.kind || 'subscription';
  const ph = { subscription: 'e.g. Netflix', rent: 'e.g. House rent', loan: 'e.g. Car loan', bill: 'e.g. Electricity' }[k];
  const seg = (attr, val, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-${attr}="${v}" aria-pressed="${val === v}">${l}</button>`).join('')}</div>`;
  return `<div class="add">
    <div class="add-head">
      <a href="#subs" class="round-btn" aria-label="Close">${icon('close', 'currentColor', 18)}</a>
      <div class="card-title">${f.id ? 'Edit regular payment' : 'New regular payment'}</div>
      ${f.id ? `<button type="button" class="round-btn danger" id="delSub" aria-label="Delete subscription">${icon('trash', 'currentColor', 18)}</button>` : '<span style="width:44px"></span>'}
    </div>
    <div class="field"><span>Type</span><div class="seg kind-seg" role="group">${RKINDS.map(([v, l]) => `<button type="button" data-skind="${v}" aria-pressed="${k === v}">${l}</button>`).join('')}</div></div>
    <label class="field"><span>Name</span><input id="sName" value="${esc(f.name)}" placeholder="${ph}" maxlength="40"></label>
    ${`<div class="field"><span>Billed through</span><div class="seg via-seg" role="group" aria-label="Billed through">${VIA.map(([v, l]) => `<button type="button" data-svia="${v}" aria-pressed="${f.via === v}">${l}</button>`).join('')}</div>
      ${VIA_MANAGE[f.via] ? `<a class="link-btn manage-link" href="${VIA_MANAGE[f.via]}" target="_blank" rel="noopener" style="padding:0">Manage or cancel in ${f.via === 'apple' ? 'App Store' : 'Play Store'} ↗</a>` : f.via === 'web' ? '<span class="muted" style="font-size:12px">Manage or cancel on the company\'s own website.</span>' : ''}</div>`}
    <div class="two">
      <label class="field grow"><span>${k === 'bill' ? 'Usual amount (estimate)' : k === 'loan' ? 'Payment each time' : 'Amount'}</span><input id="sAmt" inputmode="decimal" value="${esc(f.amountStr)}" placeholder="${f.currency === 'KHR' ? '0' : '0.00'}"></label>
      <div class="field"><span>Currency</span>${seg('scur', f.currency, [['USD', 'USD'], ['KHR', 'Riel']])}</div>
    </div>
    ${k === 'loan' ? `<label class="field"><span>Amount left to pay today <span class="muted" style="font-weight:400">· the app counts down each payment</span></span><input id="sLoanLeft" inputmode="decimal" value="${esc(f.loanLeftStr || '')}" placeholder="e.g. 4800"></label>` : ''}
    ${k === 'bill' ? '<div class="muted">On its due date the app reminds you on Home, and you type the real amount. Nothing is added by itself.</div>' : ''}
    <div class="field"><span>Repeats</span>${seg('scycle', f.cycle, [['monthly', 'Monthly'], ['yearly', 'Yearly']])}</div>
    <label class="field"><span>${k === 'bill' ? 'Next due date' : 'Next payment date'}</span><input type="date" id="sDate" value="${f.date}"></label>
    <div class="two">
      <div class="field grow"><span>Book</span>${seg('sbook', f.book, [['personal', 'Personal'], ['house', 'House']])}</div>
      <label class="field grow"><span>Category</span><select class="select tall" id="sCat">${cats.map((c) => `<option value="${c.id}" ${c.id === f.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    </div>
    <div class="field"><span>Paid with</span>${seg('spay', f.paidWith, PAY)}</div>
    <div class="toggle-row"><div class="grow"><div class="card-title" style="font-size:14px">Remind me</div><div class="muted">1 day before it renews (when you open the app)</div></div>
      <button type="button" class="switch" id="sRemind" role="switch" aria-checked="${f.remind}" aria-label="Remind me"><span></span></button></div>
    <div class="field"><span>Status</span>${seg('sstatus', f.status, [['active', 'Active'], ['paused', 'Paused'], ['cancelled', 'Cancelled']])}</div>
      <div class="muted">Paused or cancelled subscriptions stop adding expenses. Past renewals stay in your history.</div>
    <div class="error" id="subErr" role="alert"></div>
    <button class="btn" type="button" id="saveSub">${f.id ? 'Save changes' : `Save ${kindName(k).toLowerCase()}`}</button>
  </div>`;
}
function bindSubForm() {
  const f = state.subForm;
  const keep = () => { f.name = $('#sName').value; f.amountStr = $('#sAmt').value; f.date = $('#sDate').value || f.date; f.categoryId = $('#sCat').value; if ($('#sLoanLeft')) f.loanLeftStr = $('#sLoanLeft').value; };
  $$('[data-svia]').forEach((b) => { b.onclick = () => { keep(); f.via = f.via === b.dataset.svia ? null : b.dataset.svia; render(); }; });
  $$('[data-skind]').forEach((b) => { b.onclick = () => { keep(); if (f.kind !== b.dataset.skind) { f.kind = b.dataset.skind; f.categoryId = null; } render(); }; });
  $$('[data-scur]').forEach((b) => { b.onclick = () => { keep(); f.currency = b.dataset.scur; render(); }; });
  $$('[data-scycle]').forEach((b) => { b.onclick = () => { keep(); f.cycle = b.dataset.scycle; render(); }; });
  $$('[data-sbook]').forEach((b) => { b.onclick = () => { keep(); f.book = b.dataset.sbook; f.categoryId = null; render(); }; });
  $$('[data-sstatus]').forEach((b) => { b.onclick = () => { keep(); f.status = b.dataset.sstatus; render(); }; });
  $$('[data-spay]').forEach((b) => { b.onclick = () => { keep(); f.paidWith = b.dataset.spay; render(); }; });
  $('#sRemind').onclick = () => { keep(); f.remind = !f.remind; render(); };
  const del = $('#delSub');
  if (del) del.onclick = () => {
    if (!confirm(tr(`Delete "${f.name}"? Past renewals stay in your expenses. To keep it listed, set it to Cancelled instead.`))) return;
    deleteDoc(doc(userCol('subscriptions'), f.id)).catch((e) => toast('Not deleted: ' + (e.code || e.message)));
    toast('Subscription deleted'); state.subForm = null; location.hash = 'subs';
  };
  $('#saveSub').onclick = () => {
    keep();
    const amount = Number(String(f.amountStr).replace(/[^0-9.]/g, ''));
    if (!f.name.trim()) { $('#subErr').textContent = 'Type a name.'; return; }
    if ((!amount || amount <= 0) && f.status !== 'cancelled') { $('#subErr').textContent = 'Type the amount.'; return; } // a cancelled or free one may be $0
    if (!f.date) { $('#subErr').textContent = 'Pick the next billing date.'; return; }
    const next = parseYmd(f.date);
    const data = {
      name: f.name.trim(), amount, currency: f.currency, cycle: f.cycle, nextBillingDate: Timestamp.fromDate(next),
      anchorDay: next.getDate(), book: f.book, categoryId: f.categoryId, remind: f.remind, status: f.status, paidWith: f.paidWith || 'bank', updatedAt: serverTimestamp(),
      kind: f.kind || 'subscription',
      via: f.via || null
    };
    if (f.kind === 'loan') {
      const lv = Number(String(f.loanLeftStr || '').replace(/[^0-9.]/g, '')) || 0;
      const old = f.id ? state.subs.find((x) => x.id === f.id) : null;
      data.loanLeft = lv;
      // a new balance restarts the count from today
      data.loanSince = old && Number(old.loanLeft) === lv && old.loanSince ? old.loanSince : todayYmd();
    }
    const p = f.id ? updateDoc(doc(userCol('subscriptions'), f.id), data) : addDoc(userCol('subscriptions'), { ...data, createdAt: serverTimestamp() });
    p.catch((e) => toast('Not saved: ' + (e.code || e.message)));
    toast(f.id ? 'Updated' : 'Saved');
    if (f.remind && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    state.subForm = null; location.hash = 'subs';
  };
}

// =====================================================================
// Add / Edit expense
// =====================================================================
function fmtAmountStr(s, cur) {
  if (!s) return cur === 'KHR' ? '0 ៛' : '$0';
  const [i, d] = s.split('.');
  const int = Number(i || 0).toLocaleString('en-US');
  const txt = d !== undefined ? `${int}.${d}` : int;
  return cur === 'KHR' ? `${txt} ៛` : `$${txt}`;
}
// Expense | Income switch, used on the Add screen and in Quick add
function kindSwitch(kind, attr) {
  return `<div class="kind-switch" role="group" aria-label="Type">
    <button type="button" class="ks-out" data-${attr}="expense" aria-pressed="${kind !== 'income'}">${icon('up', 'currentColor', 16)}Expense</button>
    <button type="button" class="ks-in" data-${attr}="income" aria-pressed="${kind === 'income'}">${icon('down', 'currentColor', 16)}Income</button>
  </div>`;
}
function noIncomeCats(book) {
  return `<div class="card empty-kind"><div class="muted">${bookLabel(book)} has no income categories yet.</div><a href="#categories" class="link-btn" data-catbook="${book}" style="padding:0">+ Add an income category</a></div>`;
}
// Big amount shrinks as it gets longer so it stays on one line next to USD/Riel
const amtSize = (t) => (t.length <= 6 ? 48 : t.length <= 9 ? 38 : t.length <= 12 ? 30 : 24);
// Salary / bonus: which pay month it counts for (auto, or switched by hand)
function countsFor(f) {
  if (payStart() === 1 || !(f.categoryId === 'p-salary' || f.categoryId === 'p-bonus')) return '';
  const d = parseYmd(f.date || todayYmd());
  const auto = autoPeriod(d, true);
  const p = f.forPeriod ? (() => { const [y, m] = f.forPeriod.split('-').map(Number); return { y, m }; })() : auto;
  const own = periodOf(d), nx = (() => { const n = new Date(own.y, own.m + 1, 1); return { y: n.getFullYear(), m: n.getMonth() }; })();
  const other = (p.y === own.y && p.m === own.m) ? nx : own;
  return `<div class="counts-for">${icon('cal', 'currentColor', 14)}<span>Counts for <b>${periodLabel(p.y, p.m)}</b></span><button type="button" class="link-btn" id="cfSwap" data-p="${other.y}-${other.m}" style="padding:0 4px">Use ${periodLabel(other.y, other.m)}</button></div>`;
}
// Business spending: whose money paid for it
function fromRow(val, attr) {
  const cash = bizCash();
  return `<div class="pay-row from-row"><span class="pay-lbl">Paid from</span><div class="seg small" role="group" aria-label="Paid from">${FROM.map(([v, l]) => `<button type="button" data-${attr}="${v}" aria-pressed="${(val || 'personal') === v}">${l}</button>`).join('')}</div></div>
    <div class="from-hint muted">${(val || 'personal') === 'personal' ? 'Comes out of your Free to spend this month.' : `From business cash (${usd(Math.max(0, cash))} available).`}</div>`;
}
function addScreen() {
  const f = state.form;
  if (!f.kind) f.kind = kindOf(f.categoryId);
  const cats = catsOfKind(f.book, f.kind);
  const hiddenCurrent = f.id && state.catById[f.categoryId] && kindOf(f.categoryId) === f.kind && !cats.some((c) => c.id === f.categoryId);
  if (!cats.some((c) => c.id === f.categoryId) && !hiddenCurrent) f.categoryId = firstOfKind(f.book, f.kind);
  const shown = hiddenCurrent ? cats.concat([state.catById[f.categoryId]]) : cats;
  const inc = f.kind === 'income';
  const dark = isDark();
  const btn = (c) => {
    const col = catColor(c.color, dark);
    const sel = c.id === f.categoryId;
    return `<button type="button" class="cat-btn ${sel ? 'sel' : ''}" data-cat="${c.id}" aria-pressed="${sel}">${catIcon(c.icon, sel ? 'currentColor' : col.ink, 22)}<span>${esc(c.name)}</span></button>`;
  };
  let catBtns;
  if (!shown.length) catBtns = noIncomeCats(f.book);
  else if (inc || shown.length <= FAV_MAX) catBtns = `<div class="cat-grid-btns" id="catGrid">${shown.map(btn).join('')}</div>`;
  else {
    const favs = favCats(f.book).map((id) => shown.find((c) => c.id === id)).filter(Boolean);
    const selOther = f.categoryId && !favs.some((c) => c.id === f.categoryId) ? cat(f.categoryId) : null;
    const open = !!state.allCats;
    catBtns = `<div class="cat-grid-btns" id="catGrid">${(open ? shown : favs).map(btn).join('')}</div>
      <button type="button" class="all-cats ${selOther && !open ? 'has-sel' : ''}" id="allCats" aria-expanded="${open}">
        ${selOther && !open ? `<span class="ac-sel">${catIcon(selOther.icon, 'currentColor', 16)}${esc(selOther.name)}</span><span class="grow"></span>` : ''}
        <span>${open ? 'Show my 4' : `All categories (${shown.length})`}</span>${icon(open ? 'chevup' : 'chevdown', 'currentColor', 16)}
      </button>`;
  }
  const subs = f.categoryId ? subsOf(f.categoryId) : [];
  if (f.subId && !subs.some((x) => x.id === f.subId)) f.subId = null;
  const subRow = f.categoryId ? `<div class="sub-row" aria-label="Sub category">
      <span class="pay-lbl">${icon('sub', 'currentColor', 15)}${esc(cat(f.categoryId).name)}</span>
      <div class="chips">
        ${subs.length ? `<button type="button" class="chip ${!f.subId ? 'sel' : ''}" data-sub="">None</button>` : ''}
        ${subs.map((x) => `<button type="button" class="chip ${f.subId === x.id ? 'sel' : ''}" data-sub="${x.id}">${esc(x.name)}</button>`).join('')}
        ${state.subAdding ? `<span class="chip-add"><input id="subNew" maxlength="24" placeholder="e.g. Breakfast" aria-label="New sub category"><button type="button" class="chip sel" id="subNewOk" aria-label="Add">${icon('check', 'currentColor', 14)}</button></span>`
          : `<button type="button" class="chip ghost" id="subAdd">+ ${subs.length ? 'New' : 'Add sub category'}</button>`}
      </div>
    </div>` : '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) =>
    k === 'del' ? `<button type="button" class="key" data-key="del" aria-label="Delete digit">${icon('back', 'currentColor', 24)}</button>`
      : `<button type="button" class="key" data-key="${k}">${k}</button>`).join('');
  return `
  <div class="add">
    <div class="add-head">
      <a href="#${state.returnTo || 'home'}" class="round-btn" aria-label="Close">${icon('close', 'currentColor', 18)}</a>
      <div class="seg small" role="group" aria-label="Book">
        ${BOOKS.map(([v, l]) => `<button type="button" data-book="${v}" aria-pressed="${f.book === v}">${l}</button>`).join('')}
      </div>
      ${f.id ? `<button type="button" class="round-btn danger" id="delBtn" aria-label="${inc ? 'Delete income' : 'Delete expense'}">${icon('trash', 'currentColor', 18)}</button>` : '<span style="width:44px"></span>'}
    </div>
    ${kindSwitch(f.kind, 'kind')}
    <div class="amount-box">
      ${inc && f.categoryId ? `<div class="in-label">Money in · ${esc(cat(f.categoryId).name)}</div>` : ''}
      ${countsFor(f)}
      <div class="amount-line">
        <div class="add-amount ${inc ? 'amt-in' : ''}" id="amt" style="font-size:${amtSize(fmtAmountStr(f.amountStr, f.currency))}px">${fmtAmountStr(f.amountStr, f.currency)}</div>
        <div class="seg small cur-seg" role="group" aria-label="Currency">
          <button type="button" data-cur="USD" aria-pressed="${f.currency === 'USD'}">USD $</button>
          <button type="button" data-cur="KHR" aria-pressed="${f.currency === 'KHR'}">Riel ៛</button>
        </div>
      </div>
    </div>
    ${inc ? '' : `<div class="pay-row"><span class="pay-lbl">Paid with</span><div class="seg small" role="group" aria-label="Paid with">${PAY.map(([v, l]) => `<button type="button" data-pay="${v}" aria-pressed="${(f.paidWith || 'bank') === v}">${l}</button>`).join('')}</div></div>`}
    ${!inc && f.book === 'business' ? fromRow(f.from, 'from') : ''}
    ${catBtns}
    ${subRow}
    <div class="note-row">
      <label class="note"><span class="sr">Note</span><input id="note" placeholder="Add a note (optional)" value="${esc(f.note)}" maxlength="80" autocomplete="off" autocapitalize="sentences"></label>
      <label class="date-chip" title="Change date">${icon('cal', 'currentColor', 16)}<span id="dateLbl">${shortDay(parseYmd(f.date))}</span><input type="date" id="date" value="${f.date}" max="${todayYmd()}" aria-label="Date"></label>
    </div>
    <div class="chips note-sugs" id="noteSugs" hidden></div>
    <div class="keypad">${keys}</div>
    <div class="error" id="addErr" role="alert"></div>
    <div class="save-bar"><button class="btn" type="button" id="saveBtn">${f.id ? 'Save changes' : inc ? 'Save income' : 'Save expense'}</button></div>
  </div>`;
}
// Press and hold a category button on the Add screen, then drag it to a new spot.
// The new order is saved the same as in Settings → Categories.
function saveOrderOf(visibleIds) {
  const book = cat(visibleIds[0]).book;
  const full = catsFor(book, true).map((c) => c.id);
  const slots = full.map((id, i) => (visibleIds.includes(id) ? i : -1)).filter((i) => i >= 0);
  slots.forEach((slot, k) => { full[slot] = visibleIds[k]; });
  const b = writeBatch(db);
  full.forEach((id, i) => { if ((cat(id).order || 0) !== i + 1) b.update(doc(userCol('categories'), id), { order: i + 1 }); });
  b.commit().catch((e) => toast('Not saved: ' + (e.code || e.message)));
}
function bindCatHold() {
  const grid = $('#catGrid'); if (!grid) return;
  const btns = Array.from(grid.querySelectorAll('[data-cat]'));
  if (btns.length < 2) return;
  btns.forEach((btn) => {
    btn.onpointerdown = (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      const sx = ev.clientX, sy = ev.clientY;
      let timer = 0, dragging = false, lastEv = ev, rects, from, to, raf = 0;
      const cancelWait = () => { clearTimeout(timer); window.removeEventListener('pointermove', wait); window.removeEventListener('pointerup', cancelWait); window.removeEventListener('pointercancel', cancelWait); };
      const wait = (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancelWait(); };
      const noScroll = (e) => { if (dragging) e.preventDefault(); };
      const layout = () => {
        const dx = lastEv.clientX - sx, dy = lastEv.clientY - sy;
        btn.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
        const cx = rects[from].left + rects[from].width / 2 + dx, cy = rects[from].top + rects[from].height / 2 + dy;
        let best = from, bd = Infinity;
        rects.forEach((r, i) => { const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < bd) { bd = d; best = i; } });
        to = best;
        const order = btns.map((_, i) => i).filter((i) => i !== from); order.splice(to, 0, from);
        order.forEach((orig, slot) => { if (orig === from) return; const a = rects[orig], b2 = rects[slot]; btns[orig].style.transform = (a.left !== b2.left || a.top !== b2.top) ? `translate(${b2.left - a.left}px, ${b2.top - a.top}px)` : ''; });
      };
      const move = (e) => { lastEv = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; layout(); }); };
      const drop = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop);
        document.removeEventListener('touchmove', noScroll);
        cancelAnimationFrame(raf);
        const r = rects[to], a = rects[from];
        btn.classList.add('snap'); btn.style.transform = `translate(${r.left - a.left}px, ${r.top - a.top}px)`;
        state.holdDropped = true; setTimeout(() => { state.holdDropped = false; }, 400);
        setTimeout(() => {
          btns.forEach((b2) => { b2.classList.remove('lifted', 'snap', 'shift'); b2.style.transform = ''; });
          grid.classList.remove('arranging');
          state.dragging = false;
          if (to !== from) {
            const ids = btns.map((b2) => b2.dataset.cat); const [m] = ids.splice(from, 1); ids.splice(to, 0, m);
            if (to > from) grid.insertBefore(btn, btns[to].nextSibling); else grid.insertBefore(btn, btns[to]);
            saveOrderOf(ids); toast('Order saved');
          }
          if (state.renderPending) { state.renderPending = false; render(); }
        }, 170);
      };
      timer = setTimeout(() => {
        cancelWait();
        dragging = true; state.dragging = true;
        rects = btns.map((b2) => b2.getBoundingClientRect()); from = btns.indexOf(btn); to = from;
        grid.classList.add('arranging'); btn.classList.add('lifted'); btns.forEach((b2) => { if (b2 !== btn) b2.classList.add('shift'); });
        if (navigator.vibrate) navigator.vibrate(15);
        layout();
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
        document.addEventListener('touchmove', noScroll, { passive: false });
      }, 450);
      window.addEventListener('pointermove', wait); window.addEventListener('pointerup', cancelWait); window.addEventListener('pointercancel', cancelWait);
    };
    btn.oncontextmenu = (e) => e.preventDefault();
  });
}
// Note suggestions, like Excel's AutoComplete: past notes, the same category first, then the most used
function noteCandidates(prefix, catId) {
  const p = prefix.trim().toLowerCase(); if (!p) return [];
  const seen = new Map();
  state.expenses.forEach((e) => {
    const n = (e.note || '').trim(); if (!n) return;
    const k = n.toLowerCase(); if (k === p || !(k.startsWith(p) || k.includes(' ' + p))) return; // match from the start of a word
    const r = seen.get(k) || { text: n, count: 0, same: 0, last: 0, starts: k.startsWith(p) };
    r.count++; if (e.categoryId === catId) r.same++; r.last = Math.max(r.last, e.date.getTime());
    seen.set(k, r);
  });
  return [...seen.values()].sort((a, b) => (b.starts - a.starts) || (b.same - a.same) || (b.count - a.count) || (b.last - a.last));
}
function attachNoteSuggest(input, chipsBox, getCat, onChange) {
  if (!input) return;
  let typed = input.value;
  const chips = () => {
    if (!chipsBox) return;
    const list = noteCandidates(typed, getCat()).slice(0, 3);
    chipsBox.innerHTML = list.map((r) => `<button type="button" class="chip" data-nsug="${esc(r.text)}">${esc(r.text)}</button>`).join('');
    chipsBox.hidden = !list.length;
    chipsBox.querySelectorAll('[data-nsug]').forEach((b) => {
      b.onpointerdown = (ev) => ev.preventDefault(); // keep the keyboard open
      b.onclick = () => { input.value = b.dataset.nsug; typed = input.value; onChange(input.value); chipsBox.hidden = true; input.focus(); input.setSelectionRange(input.value.length, input.value.length); };
    });
  };
  input.addEventListener('input', (ev) => {
    typed = input.value;
    if (!ev.isComposing && ev.inputType && ev.inputType.startsWith('insert') && input.selectionStart === input.value.length) {
      const best = noteCandidates(typed, getCat()).find((r) => r.starts);
      if (best) {
        input.value = typed + best.text.slice(typed.length);   // rest of the word, selected, like Excel
        input.setSelectionRange(typed.length, input.value.length);
      }
    }
    onChange(input.value);
    chips();
  });
  input.addEventListener('keydown', (ev) => {
    const hasTail = input.selectionStart < input.selectionEnd && input.selectionEnd === input.value.length;
    if (hasTail && (ev.key === 'Tab' || ev.key === 'ArrowRight' || ev.key === 'Enter')) {
      if (ev.key !== 'Enter') ev.preventDefault();
      input.setSelectionRange(input.value.length, input.value.length);
      typed = input.value; onChange(input.value); if (chipsBox) chipsBox.hidden = true;
    } else if (hasTail && ev.key === 'Escape') {
      ev.preventDefault(); input.value = typed; onChange(typed);
    }
  });
  input.addEventListener('blur', () => { if (chipsBox) setTimeout(() => { chipsBox.hidden = true; }, 150); });
}
function bindAdd() {
  const f = state.form;
  const updAmt = () => { const t = fmtAmountStr(f.amountStr, f.currency); $('#amt').textContent = t; $('#amt').style.fontSize = amtSize(t) + 'px'; };
  const press = (k) => {
    if (k === 'del') f.amountStr = f.amountStr.slice(0, -1);
    else if (k === '.') { if (!f.amountStr.includes('.') && f.currency === 'USD') f.amountStr = (f.amountStr || '0') + '.'; }
    else {
      const [i, d] = f.amountStr.split('.');
      if (d !== undefined && d.length >= 2) return;
      if (d === undefined && (i || '').length >= 9) return;
      f.amountStr = f.amountStr === '0' ? k : f.amountStr + k;
    }
    updAmt();
  };
  $$('[data-key]').forEach((b) => { b.onclick = () => press(b.dataset.key); });
  $$('[data-from]').forEach((b) => { b.onclick = () => { f.from = b.dataset.from; f.note = $('#note').value; render(); }; });
  $$('[data-cur]').forEach((b) => { b.onclick = () => { f.currency = b.dataset.cur; if (f.currency === 'KHR') f.amountStr = f.amountStr.split('.')[0]; render(); }; });
  $$('[data-book]').forEach((b) => { b.onclick = () => { if (f.book === b.dataset.book) return; f.book = b.dataset.book; f.categoryId = firstOfKind(f.book, f.kind); render(); }; });
  $$('[data-kind]').forEach((b) => { b.onclick = () => { if (f.kind === b.dataset.kind) return; f.kind = b.dataset.kind; f.categoryId = firstOfKind(f.book, f.kind); render(); }; });
  $$('.empty-kind [data-catbook]').forEach((a) => { a.onclick = () => { state.catBook = a.dataset.catbook; state.newCat = { name: '', color: 'green', icon: 'income', kind: 'income' }; state.editCat = null; state.form = null; }; });
  bindCatHold();
  $$('[data-cat]').forEach((b) => { b.onclick = () => { if (state.holdDropped) { state.holdDropped = false; return; } if (f.categoryId !== b.dataset.cat) f.subId = null; f.categoryId = b.dataset.cat; state.subAdding = false; state.allCats = false; render(); }; });
  const ac = $('#allCats'); if (ac) ac.onclick = () => { state.allCats = !state.allCats; render(); };
  const cf = $('#cfSwap'); if (cf) cf.onclick = () => { const d = parseYmd(f.date || todayYmd()); const a = autoPeriod(d, true); f.forPeriod = cf.dataset.p === `${a.y}-${a.m}` ? null : cf.dataset.p; render(); };
  $$('[data-sub]').forEach((b) => { b.onclick = () => { f.subId = b.dataset.sub || null; render(); }; });
  const sa = $('#subAdd'); if (sa) sa.onclick = () => { state.subAdding = true; render(); setTimeout(() => $('#subNew') && $('#subNew').focus()); };
  const addSub = () => {
    const name = ($('#subNew').value || '').trim();
    state.subAdding = false;
    if (name) {
      const ex = subsOf(f.categoryId).find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (ex) f.subId = ex.id;
      else { const x = { id: newSubId(), name }; saveSubs(f.categoryId, subsOf(f.categoryId).concat([x])); f.subId = x.id; }
    }
    render();
  };
  const ok = $('#subNewOk'); if (ok) ok.onclick = addSub;
  const sn = $('#subNew'); if (sn) sn.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); addSub(); } else if (ev.key === 'Escape') { state.subAdding = false; render(); } };
  $$('[data-pay]').forEach((b) => { b.onclick = () => { f.paidWith = b.dataset.pay; render(); }; });
  attachNoteSuggest($('#note'), $('#noteSugs'), () => f.categoryId, (v) => { f.note = v; });
  $('#date').onchange = (e) => { if (e.target.value) { f.date = e.target.value; f.forPeriod = null; $('#dateLbl').textContent = shortDay(parseYmd(f.date)); if ($('.counts-for')) { f.note = $('#note').value; render(); } } };
  // Open the calendar on click/tap everywhere (desktop browsers otherwise only open it from a tiny icon)
  $('#date').onclick = (e) => { try { e.target.showPicker(); } catch (err) {} };
  $('#saveBtn').onclick = submitAdd;
  const del = $('#delBtn');
  if (del) del.onclick = () => { if (removeExpense(f.id) !== false) { state.form = null; location.hash = state.returnTo || 'home'; } };
  addKeyHandler = (ev) => {
    if (ev.target && ev.target.id === 'subNew') return;
    if (ev.target && (ev.target.id === 'note' || ev.target.type === 'date')) { if (ev.key === 'Enter' && ev.target.id === 'note') submitAdd(); return; }
    if (ev.target && ev.target.tagName === 'BUTTON' && ev.key === 'Enter') return;
    if (/^[0-9]$/.test(ev.key)) press(ev.key);
    else if (ev.key === '.' || ev.key === ',') press('.');
    else if (ev.key === 'Backspace') press('del');
    else if (ev.key === 'Enter') submitAdd();
    else if (ev.key === 'Escape') location.hash = state.returnTo || 'home';
  };
}
let addKeyHandler = null;
document.addEventListener('keydown', (ev) => {
  const rn = currentRoute().name;
  if (rn === 'add' || rn === 'edit') { if (addKeyHandler) addKeyHandler(ev); return; }
  if (state.user && (ev.key === 'n' || ev.key === 'N') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
    ev.preventDefault(); openAdd(rn === 'house' || rn === 'business' ? rn : 'personal');
  } else if (state.user && (ev.key === 'i' || ev.key === 'I') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
    ev.preventDefault(); openAdd(rn === 'business' ? 'business' : 'personal', null, 'income');
  }
});
function submitAdd() {
  const f = state.form;
  const amount = Number(f.amountStr);
  if (!amount || amount <= 0) { $('#addErr').textContent = 'Type an amount first.'; return; }
  if (!f.categoryId || kindOf(f.categoryId) !== (f.kind || 'expense')) { $('#addErr').textContent = 'Pick a category.'; return; }
  saveExpense({ ...f, amount });
  state.form = null;
  location.hash = state.returnTo || 'home';
}
function openAdd(book = 'personal', categoryId = null, kind = null) {
  state.allCats = false;
  const rn = currentRoute().name;
  const tabs = ['home', 'history', 'house', 'business', 'subs', 'settings'];
  state.returnTo = tabs.includes(rn) ? rn : (PARENT[rn] || 'home');
  state.form = newForm(book, null, kind || (categoryId ? kindOf(categoryId) : 'expense'));
  if (categoryId) state.form.categoryId = categoryId;
  location.hash = 'add';
}

// =====================================================================
// Settings + categories
// =====================================================================
function settingsScreen() {
  const t = getThemeChoice();
  const seg = ['light', 'dark', 'auto'].map((v) => `<button type="button" data-theme-choice="${v}" aria-pressed="${t === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('');
  const s = state.settings;
  const notif = !('Notification' in window) ? 'Not supported here'
    : Notification.permission === 'granted' ? 'On' : Notification.permission === 'denied' ? 'Blocked in browser settings' : '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const install = isStandalone() ? '<span class="val">Installed</span>'
    : installPrompt ? '<button class="btn small-btn inline" type="button" id="installBtn">Install</button>'
    : `<span class="val small">${ios ? 'Safari: Share → Add to Home Screen' : 'Browser menu → Install app'}</span>`;
  return `
    <h1 class="title">Settings</h1>
    <div class="card" style="gap:6px"><div class="label">Connection</div><div id="sync" style="font-size:14px">${syncHTML()}</div></div>
    <div class="section"><div class="section-title">Language</div><div class="seg" role="group" aria-label="Language" data-notr>
      <button type="button" data-lang="en" aria-pressed="${getLang() === 'en'}">English</button><button type="button" data-lang="km" aria-pressed="${getLang() === 'km'}">ខ្មែរ</button></div></div>
    <div class="section"><div class="section-title">Appearance</div><div class="seg" role="group" aria-label="Theme">${seg}</div></div>
    <div class="section"><div class="section-title">Money</div>
      <div class="list">
        <div class="list-row"><span class="grow">Main currency</span><span class="val">USD $</span></div>
        <label class="list-row"><span class="grow">Riel rate <span class="muted">(៛ for $1)</span></span><input class="inline-input" id="setRate" inputmode="numeric" value="${Number(s.rielRate)}"></label>
        <label class="list-row"><span class="grow">Monthly budget <span class="muted">($, Personal + House)</span></span><input class="inline-input" id="setBudget" inputmode="decimal" value="${Number(s.monthlyBudget)}"></label>
        <label class="list-row"><span class="grow">Month starts on day<span class="muted" style="display:block;font-size:12px;font-weight:400">Your payday. ${payStart() === 1 ? 'Months run 1st to end of month.' : `Now: ${periodLabel(periodOf(new Date()).y, periodOf(new Date()).m)}`}</span></span>
          <select class="select inline-select" id="setStart" aria-label="Month starts on day">${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${payStart() === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      </div>
      <div class="muted" style="padding:0 4px">Changing the rate only affects new expenses. Old ones keep the rate they were saved with.</div></div>
    ${goalsSection()}
    ${notesSection()}
    ${telegramSection()}
    <div class="section"><div class="section-title">Categories</div>
      <div class="list">
        <a class="list-row" href="#categories" data-catbook="personal"><span class="grow">Personal categories</span><span class="val">${catsFor('personal').length}</span>${icon('right', 'currentColor', 16)}</a>
        <a class="list-row" href="#categories" data-catbook="house"><span class="grow">House categories</span><span class="val">${catsFor('house').length}</span>${icon('right', 'currentColor', 16)}</a>
        <a class="list-row" href="#categories" data-catbook="business"><span class="grow">Business categories</span><span class="val">${catsFor('business').length}</span>${icon('right', 'currentColor', 16)}</a>
      </div></div>
    <div class="section"><div class="section-title">History</div>
      <div class="list"><div class="list-row"><span class="grow">Hold and drag to reorder entries<span class="muted" style="display:block;font-size:12px;font-weight:400">Press and hold an entry in History, then move it within its day</span></span>
        <button type="button" class="switch" id="sHistDrag" role="switch" aria-checked="${state.settings.histDrag !== false}" aria-label="Hold and drag to reorder entries"><span></span></button></div></div></div>
    <div class="section"><div class="section-title">Data</div>
      <div class="list">
        <a class="list-row" href="#import" id="setImport"><span class="grow">Import past expenses</span><span class="val">Excel, CSV</span>${icon('right', 'currentColor', 16)}</a>
        <div class="list-row wrap"><span class="grow">Export to Excel</span>
          <select class="select" id="expBook" aria-label="Which book"><option value="all">All books</option><option value="personal">Personal</option><option value="house">House</option><option value="business">Business</option></select>
          <button class="btn small-btn inline" type="button" id="expBtn">${icon('download', '#0A0A0A', 16)}Export</button></div>
      </div>
      <div class="muted" style="padding:0 4px">Export now and then to keep your own backup.</div></div>
    <div class="section"><div class="section-title">Monthly backups</div>
      <div class="list">
        ${state.backups == null ? '<div class="list-row"><span class="grow muted">Loading…</span></div>'
          : state.backups.length ? state.backups.map((b) => `<div class="list-row"><span class="tile" style="width:34px;height:34px;border-radius:10px;background:var(--green-tint);color:var(--green-text)">${icon('shield', 'currentColor', 17)}</span><span class="grow">${monthLabel(Number(b.id.slice(0, 4)), Number(b.id.slice(5, 7)) - 1)}<span class="muted" style="display:block;font-size:12px;font-weight:400">${plural(b.count || 0, 'entry', 'entries')}</span></span><button type="button" class="btn small-btn inline btn-plain" data-bkdl="${b.id}">${icon('download', 'currentColor', 15)}Download</button></div>`).join('')
          : '<div class="list-row"><span class="grow muted">No backups yet.</span></div>'}
        <div class="list-row"><span class="grow">Back up now</span><button type="button" class="btn small-btn inline" id="bkNow">${icon('shield', '#0A0A0A', 15)}Back up</button></div>
      </div>
      <div class="muted" style="padding:0 4px">A full copy of your money is saved in your account once a month, automatically. The last 6 are kept. Download one as Excel any time.</div></div>
    <div class="section"><div class="section-title">This device</div>
      <div class="list">
        <div class="list-row"><span class="grow">Renewal reminders</span>${notif ? `<span class="val">${notif}</span>` : '<button class="btn btn-plain small-btn inline" type="button" id="notifBtn">Turn on</button>'}</div>
        <div class="list-row"><span class="grow">Install app</span>${install}</div>
      </div></div>
    <div class="section"><div class="section-title">Account</div>
      <div class="list"><div class="list-row"><span class="grow">Signed in as</span><span class="val">${esc(state.user.email)}</span></div></div>
      <button class="btn btn-plain" type="button" id="signOut">Sign out</button></div>`;
}
function bindSettings() {
  if (state.backups === undefined) { state.backups = null; loadBackups(); }
  $$('[data-bkdl]').forEach((b) => { b.onclick = () => downloadBackup(b.dataset.bkdl); });
  const bn = $('#bkNow'); if (bn) bn.onclick = async () => { bn.disabled = true; await maybeBackup(true); };
  const hd = $('#sHistDrag'); if (hd) hd.onclick = () => { saveSettings({ histDrag: state.settings.histDrag === false }); render(); };
  $$('[data-theme-choice]').forEach((b) => { b.onclick = () => { setTheme(b.dataset.themeChoice); render(); }; });
  $$('[data-lang]').forEach((b) => { b.onclick = () => { setLang(b.dataset.lang); location.reload(); }; });
  bindGoals();
  bindNotesTg();
  if (state.scrollGoals) { state.scrollGoals = false; const g = $('#goalsSection'); if (g) setTimeout(() => g.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); }
  $('#signOut').onclick = () => { unsubs.forEach((u) => u()); unsubs = []; signOut(auth); };
  const num = (el, key, min, max) => {
    el.onchange = () => {
      const v = Number(String(el.value).replace(/[^0-9.]/g, ''));
      if (!(v >= min && v <= max)) { toast(`Use a number between ${min.toLocaleString()} and ${max.toLocaleString()}`); el.value = state.settings[key]; return; }
      if (v !== Number(state.settings[key])) saveSettings({ [key]: v });
    };
    el.onkeydown = (e) => { if (e.key === 'Enter') el.blur(); };
  };
  num($('#setRate'), 'rielRate', 1000, 10000);
  num($('#setBudget'), 'monthlyBudget', 0, 1000000);
  const ss = $('#setStart'); if (ss) ss.onchange = () => { saveSettings({ monthStart: Number(ss.value) }); render(); toast(Number(ss.value) === 1 ? 'Months now run 1st to end of month' : 'Pay month saved'); };
  $$('[data-catbook]').forEach((a) => { a.onclick = () => { state.catBook = a.dataset.catbook; state.newCat = null; state.editCat = null; }; });
  $('#setImport').onclick = () => { state.impBack = 'settings'; };
  $('#expBtn').onclick = async () => {
    try { const n = await exportExpenses(state.expenses, (id) => cat(id).name, $('#expBook').value, subName); toast(`Exported ${plural(n, 'expense', 'expenses')}`); }
    catch (e) { toast('Export failed: ' + e.message); }
  };
  const nb = $('#notifBtn'); if (nb) nb.onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} remindRenewals(); render(); };
  const ib = $('#installBtn'); if (ib) ib.onclick = async () => { installPrompt.prompt(); try { await installPrompt.userChoice; } catch (e) {} installPrompt = null; render(); };
}

// Colour choices: the ready-made colours plus a custom one (any colour)
function swatchRow(current, attr, customAttr) {
  const dark = isDark();
  const custom = isHex(current);
  return `<div class="swatches">${Object.keys(COLORS).map((k) => `<button type="button" class="swatch ${current === k ? 'sel' : ''}" data-${attr}="${k}" style="background:${catColor(k, dark).fg}" aria-label="${k}" aria-pressed="${current === k}"></button>`).join('')}
    <label class="swatch custom ${custom ? 'sel' : ''}" title="Custom colour" style="${custom ? `background:${current}` : ''}">${custom ? '' : icon('plus', '#FFFFFF', 14)}<input type="color" data-${customAttr} value="${custom ? current : catColor(current, false).fg}" aria-label="Custom colour"></label></div>`;
}
function categoriesScreen() {
  const book = state.catBook;
  const list = catsFor(book, true);
  const dark = isDark();
  const ed = state.editCat;
  const favs = favCats(book);
  const rows = list.map((c) => {
    const col = catColor(c.color, dark);
    const isFav = favs.includes(c.id);
    const star = c.kind === 'income' || c.hidden ? '<span style="width:36px"></span>' : `<button type="button" class="mini show star ${isFav ? 'on' : ''}" data-fav="${c.id}" aria-pressed="${isFav}" aria-label="${isFav ? 'Remove from my 4' : 'Add to my 4'}" title="${isFav ? 'On the Add screen' : 'Show on the Add screen'}">${icon(isFav ? 'starfill' : 'star', 'currentColor', 16)}</button>`;
    return `<div class="cat-edit ${c.hidden ? 'is-hidden' : ''} ${ed && ed.id === c.id ? 'editing' : ''}" data-row="${c.id}">
      <button type="button" class="drag" data-drag="${c.id}" aria-label="Move ${esc(c.name)} (drag, or use the arrow keys)" title="Drag to reorder">${icon('grip', 'currentColor', 18)}</button>
      <span class="tile" style="width:36px;height:36px;border-radius:11px;background:${col.tint}">${catIcon(c.icon, col.ink, 18)}</span>
      <button type="button" class="cat-name" data-editcat="${c.id}">${esc(c.name)}${c.kind === 'income' ? ' <span class="muted">· money in</span>' : ''}${c.hidden ? ' <span class="muted">· hidden</span>' : ''}</button>
      ${star}
      <button type="button" class="mini show" data-editcat="${c.id}" aria-label="Edit ${esc(c.name)}">${icon('edit', 'currentColor', 15)}</button>
      <button type="button" class="mini show" data-hide="${c.id}" aria-label="${c.hidden ? 'Show category' : 'Hide category'}" title="${c.hidden ? 'Hidden. Click to show' : 'Hide'}">${icon(c.hidden ? 'eyeoff' : 'eye', 'currentColor', 16)}</button>
    </div>`;
  }).join('');

  const picker = (n) => `
      <div class="field"><span>Colour</span>${swatchRow(n.color, 'ncolor', 'ncustom')}</div>
      <div class="field"><span>Icon</span><div class="icon-pick">${Object.keys(ICONS).filter((k) => k !== 'more').map((k) => `<button type="button" class="icon-btn ${n.icon === k ? 'sel' : ''}" data-nicon="${k}" aria-label="${k}" aria-pressed="${n.icon === k}">${catIcon(k, n.icon === k ? 'currentColor' : catColor(n.color, dark).ink, 20)}</button>`).join('')}</div></div>`;

  let form;
  if (ed) {
    const c = cat(ed.id);
    const used = state.expenses.filter((e) => e.categoryId === ed.id).length;
    const usedSubs = state.subs.filter((x) => x.categoryId === ed.id).length;
    const targets = catsFor(book, true).filter((x) => x.id !== ed.id && (x.kind === 'income') === (c.kind === 'income'));
    if (!ed.moveTo || !targets.some((x) => x.id === ed.moveTo)) ed.moveTo = (targets.find((x) => /other/i.test(x.name)) || targets[0] || {}).id;
    const canDelete = c.id !== 'b-profit' && targets.length > 0;
    const del = !canDelete
      ? `<div class="muted">${c.id === 'b-profit' ? 'This one records money coming back, so it can be renamed but not deleted.' : 'Add another category of the same type first, then you can delete this one.'}</div>`
      : ed.confirmDel
        ? `<div class="warn bad">${used || usedSubs ? `${[used ? plural(used, 'expense', 'expenses') : '', usedSubs ? plural(usedSubs, 'subscription', 'subscriptions') : ''].filter(Boolean).join(' and ')} ${used + usedSubs === 1 ? 'uses' : 'use'} this category.
            <label class="warn-pick">Move them to <select class="select" id="ecMove">${targets.map((x) => `<option value="${x.id}" ${x.id === ed.moveTo ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : 'No expenses use this category.'}
            <div class="two"><button class="btn btn-plain" type="button" id="ecDelNo" style="height:44px">Keep it</button><button class="btn danger-btn" type="button" id="ecDelYes" style="height:44px">Delete category</button></div></div>`
        : `<button class="link-btn danger-link" type="button" id="ecDel">${icon('trash', 'currentColor', 16)} Delete this category</button>`;
    form = `<div class="card" id="catForm">
      <div class="row"><div class="card-title">Edit category</div><span class="muted">${plural(used, 'expense', 'expenses')}</span></div>
      <label class="field"><span>Name</span><input id="ncName" value="${esc(ed.name)}" maxlength="30"></label>
      ${ed.kind === 'income' ? '' : `<label class="field"><span>Monthly budget <span class="muted" style="font-weight:400">· USD, leave empty for none</span></span><input id="ecBudget" class="input" inputmode="decimal" placeholder="e.g. 150" value="${catBudget(ed.id) || ''}"></label>`}
      <div class="field"><span>Sub categories <span class="muted" style="font-weight:400">· for digging in, not shown on charts</span></span>
        <div class="sub-edit">
          ${subsOf(ed.id).map((x) => {
            const n = state.expenses.filter((e) => e.categoryId === ed.id && e.subId === x.id).length;
            return `<div class="se-row"><input class="input" data-subname="${x.id}" value="${esc(x.name)}" maxlength="24" aria-label="Sub category name"><span class="muted se-n">${n}</span><button type="button" class="mini show danger" data-subdel="${x.id}" aria-label="Delete ${esc(x.name)}">${icon('trash', 'currentColor', 15)}</button></div>`;
          }).join('')}
          <div class="se-row"><input class="input" id="subAddName" maxlength="24" placeholder="New, e.g. Breakfast"><button type="button" class="btn small-btn inline" id="subAddBtn">${icon('plus', '#0A0A0A', 16)}Add</button></div>
        </div>
      </div>
      ${picker(ed)}
      <div class="error" id="ncErr"></div>
      <div class="two"><button class="btn btn-plain" type="button" id="ncCancel">Cancel</button><button class="btn" type="button" id="ncSave" style="height:48px">Save changes</button></div>
      ${del}
    </div>`;
  } else if (state.newCat) {
    const n = state.newCat;
    form = `<div class="card" id="catForm">
      <div class="card-title">New ${bookLabel(book)} category</div>
      <div class="field"><span>Type</span>${kindSwitch(n.kind || 'expense', 'nkind')}</div>
      <label class="field"><span>Name</span><input id="ncName" value="${esc(n.name)}" maxlength="30" placeholder="${n.kind === 'income' ? 'e.g. Rent received' : 'e.g. Water storage'}"></label>
      ${picker(n)}
      <div class="error" id="ncErr"></div>
      <div class="two"><button class="btn btn-plain" type="button" id="ncCancel">Cancel</button><button class="btn" type="button" id="ncSave" style="height:48px">Add category</button></div>
    </div>`;
  } else form = `<button class="btn btn-plain" type="button" id="ncOpen">${icon('plus', 'currentColor', 18)}Add category</button>`;

  return `
    <div class="row" style="justify-content:flex-start;gap:12px">
      <a href="#settings" class="round-btn" aria-label="Back">${icon('left', 'currentColor', 18)}</a>
      <h1 class="title" style="margin:0;font-size:22px">Categories</h1>
    </div>
    <div class="seg" role="group" aria-label="Book">
      ${BOOKS.map(([v, l]) => `<button type="button" data-cbook="${v}" aria-pressed="${book === v}">${l}</button>`).join('')}
    </div>
    ${book !== 'personal' ? `<div class="card book-color"><div class="row"><div class="card-title">${bookLabel(book)} colour on Home charts</div><span class="swatch big" style="background:${catColor(bookColor(book), dark).fg}"></span></div>${swatchRow(bookColor(book), 'bcolor', 'bcustom')}</div>` : ''}
    <div class="card fav-hint">${icon('starfill', 'currentColor', 16)}<span>Tap the star to choose the <b>4 categories</b> on the Add screen. The rest are under <b>All categories</b>.</span></div>
    <div class="list" id="catList">${rows}</div>
    <div class="muted" style="padding:0 4px">Drag ${icon('grip', 'currentColor', 14)} to change the order. Tap a category to change its name, colour or icon, or to delete it. Hidden categories disappear from the Add screen but keep their past expenses.</div>
    ${form}`;
}
// Drag a category row by its handle to reorder (mouse and touch); arrow keys move it too
function saveCatOrder() {
  const ids = $$('#catList [data-row]').map((r) => r.dataset.row);
  const b = writeBatch(db);
  ids.forEach((id, i) => { if ((cat(id).order || 0) !== i + 1) b.update(doc(userCol('categories'), id), { order: i + 1 }); });
  b.commit().catch((e) => toast('Not saved: ' + (e.code || e.message)));
}
function bindCatDrag() {
  const list = $('#catList'); if (!list) return;
  $$('[data-drag]').forEach((h) => {
    h.onpointerdown = (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      ev.preventDefault();
      const rows = Array.from(list.children);
      const row = h.closest('[data-row]');
      const from = rows.indexOf(row);
      // positions measured once, at the start: the list is not touched until you let go
      const tops = rows.map((r) => r.offsetTop), hts = rows.map((r) => r.offsetHeight);
      const pageY = (e) => e.clientY + window.scrollY;
      const startY = pageY(ev);
      let lastEv = ev, to = from, raf = 0, scrollTimer = 0;
      state.dragging = true;
      row.classList.add('dragging');
      rows.forEach((r) => { if (r !== row) r.classList.add('shift'); });
      const layout = () => {
        const dy = pageY(lastEv) - startY;
        const min = tops[0] - tops[from], max = tops[rows.length - 1] + hts[rows.length - 1] - (tops[from] + hts[from]);
        const d = Math.max(min, Math.min(max, dy));
        row.style.transform = `translateY(${d}px)`;
        const mid = tops[from] + hts[from] / 2 + dy;
        to = from;
        rows.forEach((r, i) => {
          if (r === row) return;
          const m = tops[i] + hts[i] / 2;
          let shift = 0;
          if (i > from && mid > m) { shift = -hts[from]; to = Math.max(to, i); }
          if (i < from && mid < m) { shift = hts[from]; to = Math.min(to, i); }
          r.style.transform = shift ? `translateY(${shift}px)` : '';
        });
      };
      const move = (e) => {
        lastEv = e;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; layout(); });
        // keep scrolling while held near the top or bottom of the screen
        clearInterval(scrollTimer);
        const edge = e.clientY < 90 ? -10 : e.clientY > window.innerHeight - 110 ? 10 : 0;
        if (edge) scrollTimer = setInterval(() => { window.scrollBy(0, edge); layout(); }, 16);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        clearInterval(scrollTimer); cancelAnimationFrame(raf);
        // snap into the slot
        const target = to > from ? tops[to] + hts[to] - hts[from] - tops[from] : tops[to] - tops[from];
        row.classList.add('snap');
        row.style.transform = `translateY(${target}px)`;
        setTimeout(() => {
          rows.forEach((r) => { r.classList.remove('shift', 'dragging', 'snap'); r.style.transform = ''; });
          if (to !== from) {
            if (to > from) list.insertBefore(row, rows[to].nextSibling); else list.insertBefore(row, rows[to]);
            saveCatOrder(); toast('Order saved');
          }
          state.dragging = false;
          if (state.renderPending) { state.renderPending = false; render(); }
        }, 160);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    h.onkeydown = (ev) => {
      if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
      ev.preventDefault();
      const row = h.closest('[data-row]');
      const other = ev.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
      if (!other) return;
      if (ev.key === 'ArrowUp') list.insertBefore(row, other); else list.insertBefore(other, row);
      h.focus(); saveCatOrder();
    };
  });
}
function bindCategories() {
  $$('[data-cbook]').forEach((b) => { b.onclick = () => { state.catBook = b.dataset.cbook; state.newCat = null; state.editCat = null; render(); }; });
  $$('[data-editcat]').forEach((b) => { b.onclick = () => {
    const c = cat(b.dataset.editcat);
    state.newCat = null;
    state.editCat = { id: b.dataset.editcat, name: c.name, color: c.color, icon: c.icon };
    render();
    const f = document.getElementById('catForm'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }; });
  const setBook = (v) => { saveSettings({ bookColors: { ...(state.settings.bookColors || {}), [state.catBook]: v } }); render(); };
  $$('[data-bcolor]').forEach((b) => { b.onclick = () => setBook(b.dataset.bcolor); });
  $$('[data-bcustom]').forEach((inp) => { inp.onchange = () => setBook(inp.value); });
  bindCatDrag();
  $$('[data-fav]').forEach((b) => { b.onclick = () => {
    const book = state.catBook, id = b.dataset.fav;
    let favs = favCats(book).slice();
    if (favs.includes(id)) favs = favs.filter((x) => x !== id);
    else if (favs.length >= FAV_MAX) { toast('You already have 4. Tap a star to remove one first'); return; }
    else favs.push(id);
    if (!favs.length) { toast('Keep at least one'); return; }
    saveSettings({ favCats: { ...(state.settings.favCats || {}), [book]: favs } }); render();
  }; });
  $$('[data-hide]').forEach((b) => { b.onclick = () => {
    const c = cat(b.dataset.hide);
    if (!c.hidden && catsFor(c.book).length <= 1) { toast('Keep at least one category visible'); return; }
    updateDoc(doc(userCol('categories'), b.dataset.hide), { hidden: !c.hidden }).catch((e) => toast('Not saved: ' + (e.code || e.message)));
  }; });
  const open = $('#ncOpen'); if (open) open.onclick = () => { state.editCat = null; state.newCat = { name: '', color: 'blue', icon: 'other' }; render(); setTimeout(() => { const n = $('#ncName'); if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } }); };
  const n = state.editCat || state.newCat;
  if (!n) return;
  $('#ncName').oninput = (e) => { n.name = e.target.value; };
  $$('[data-ncolor]').forEach((b) => { b.onclick = () => { n.color = b.dataset.ncolor; render(); }; });
  $$('[data-ncustom]').forEach((inp) => {
    inp.oninput = () => { inp.parentElement.style.background = inp.value; };
    inp.onchange = () => { n.color = inp.value; render(); };
  });
  $$('[data-nicon]').forEach((b) => { b.onclick = () => { n.icon = b.dataset.nicon; render(); }; });
  $$('[data-nkind]').forEach((b) => { b.onclick = () => { n.kind = b.dataset.nkind; render(); }; });
  $('#ncCancel').onclick = () => { state.newCat = null; state.editCat = null; render(); };
  $('#ncSave').onclick = () => {
    const name = n.name.trim();
    if (!name) { $('#ncErr').textContent = 'Type a name.'; return; }
    if (catsFor(state.catBook, true).some((c) => c.id !== n.id && c.name.toLowerCase() === name.toLowerCase())) { $('#ncErr').textContent = 'That name already exists.'; return; }
    if (state.editCat) {
      updateDoc(doc(userCol('categories'), n.id), { name, color: n.color, icon: n.icon }).catch((e) => toast('Not saved: ' + (e.code || e.message)));
      toast('Category updated'); state.editCat = null;
    } else {
      const order = Math.max(0, ...catsFor(state.catBook, true).map((c) => c.order || 0)) + 1;
      addDoc(userCol('categories'), { book: state.catBook, name, color: n.color, icon: n.icon, order, hidden: false, ...(n.kind === 'income' ? { kind: 'income' } : {}) })
        .catch((e) => toast('Not saved: ' + (e.code || e.message)));
      toast('Category added'); state.newCat = null;
    }
    render();
  };
  if (!state.editCat) return;
  const ed = state.editCat;
  $$('[data-subname]').forEach((inp) => { inp.onchange = () => {
    const name = inp.value.trim(); if (!name) { render(); return; }
    saveSubs(ed.id, subsOf(ed.id).map((x) => x.id === inp.dataset.subname ? { ...x, name } : x)); toast('Sub category renamed');
  }; });
  $$('[data-subdel]').forEach((b) => { b.onclick = () => deleteSub(ed.id, b.dataset.subdel); });
  const eb = $('#ecBudget'); if (eb) eb.onchange = () => {
    const v = Number(String(eb.value).replace(/[^0-9.]/g, '')) || 0;
    const all = { ...(state.settings.catBudgets || {}) }; if (v > 0) all[ed.id] = v; else delete all[ed.id];
    saveSettings({ catBudgets: all }); toast(v > 0 ? 'Budget saved' : 'Budget removed');
  };
  const addSubCat = () => {
    const name = ($('#subAddName').value || '').trim(); if (!name) { $('#subAddName').focus(); return; }
    if (subsOf(ed.id).some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast('That sub category already exists'); return; }
    saveSubs(ed.id, subsOf(ed.id).concat([{ id: newSubId(), name }])); toast('Sub category added');
    $('#subAddName').value = '';
  };
  $('#subAddBtn').onclick = addSubCat;
  $('#subAddName').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addSubCat(); } };
  const del = $('#ecDel'); if (del) del.onclick = () => { ed.confirmDel = true; render(); };
  const no = $('#ecDelNo'); if (no) no.onclick = () => { ed.confirmDel = false; render(); };
  const mv = $('#ecMove'); if (mv) mv.onchange = (e) => { ed.moveTo = e.target.value; };
  const yes = $('#ecDelYes'); if (yes) yes.onclick = async () => {
    yes.disabled = true;
    try {
      const exps = state.expenses.filter((e) => e.categoryId === ed.id);
      const subsUsing = state.subs.filter((x) => x.categoryId === ed.id);
      const refs = exps.map((e) => doc(userCol('expenses'), e.id)).concat(subsUsing.map((x) => doc(userCol('subscriptions'), x.id)));
      for (let i = 0; i < refs.length; i += 400) {
        const b = writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => b.update(r, r.path.includes('/expenses/') ? { categoryId: ed.moveTo, subId: null } : { categoryId: ed.moveTo }));
        await b.commit();
      }
      // Kept as a hidden "deleted" record so it is never re-created by an update
      await updateDoc(doc(userCol('categories'), ed.id), { deleted: true, hidden: true });
      toast(refs.length ? `Category deleted · ${plural(refs.length, 'item', 'items')} moved to ${cat(ed.moveTo).name}` : 'Category deleted');
      state.editCat = null; render();
    } catch (e) { toast('Not deleted: ' + (e.code || e.message)); yes.disabled = false; }
  };
}

// =====================================================================
// Routing + render
// =====================================================================
const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'house', label: 'House', icon: 'house' },
  { id: 'business', label: 'Business', icon: 'business' },
  { id: 'subs', label: 'Regular', icon: 'subs' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];
const PARENT = { import: 'house', categories: 'settings', sub: 'subs', subedit: 'subs' };
function currentRoute() {
  const h = location.hash.replace('#', '');
  if (h === 'add') return { name: 'add' };
  if (h === 'add-income') return { name: 'add', kind: 'income' }; // app-icon shortcut
  if (h.startsWith('edit/')) return { name: 'edit', id: h.slice(5) };
  if (h === 'sub') return { name: 'sub' };
  if (h.startsWith('sub/')) return { name: 'subedit', id: h.slice(4) };
  if (h === 'import' || h === 'categories') return { name: h };
  return { name: TABS.some((t) => t.id === h) ? h : 'home' };
}

function render() {
  // live updates redraw the page: keep what's typed in the tip boxes, and the cursor, while that happens
  const ae = document.activeElement;
  const keep = $$('.tip-input').map((t) => [t.id, t.value, ae === t ? [t.selectionStart, t.selectionEnd] : null]);
  renderPage();
  keep.forEach(([id, v, sel]) => {
    const t = document.getElementById(id); if (!t) return;
    t.value = v; t.dispatchEvent(new Event('input'));
    if (sel) { t.focus(); try { t.setSelectionRange(sel[0], sel[1]); } catch (e) { /* ignore */ } }
  });
}
function renderPage() {
  if (state.dragging) { state.renderPending = true; return; }
  if (!state.user) return;
  // start on the current pay month (and again whenever the start day changes)
  if (!state.month || state.monthFor !== payStart()) {
    const p = periodOf(new Date());
    state.month = { ...p }; state.hist = { ...state.hist, y: p.y, m: p.m }; state.monthFor = payStart();
  }
  const r = currentRoute();
  const desk = isDesk();
  addKeyHandler = null;

  if (r.name === 'add' && !state.form) state.form = newForm('personal', null, r.kind || 'expense');
  if (r.name === 'edit' && (!state.form || state.form.id !== r.id)) {
    if (!state.loaded) { app.innerHTML = '<div class="loading">Loading…</div>'; return; }
    state.form = newForm('personal', r.id);
    if (!state.form.id) { location.hash = 'history'; return; }
  }
  if (r.name === 'sub' && (!state.subForm || state.subForm.id)) state.subForm = newSubForm();
  if (r.name === 'subedit' && (!state.subForm || state.subForm.id !== r.id)) {
    if (!state.subsLoaded) { app.innerHTML = '<div class="loading">Loading…</div>'; return; }
    state.subForm = newSubForm(r.id);
    if (!state.subForm.id) { location.hash = 'subs'; return; }
  }
  const isForm = ['add', 'edit', 'sub', 'subedit'].includes(r.name);
  const tab = (r.name === 'add' || r.name === 'edit') ? (state.returnTo || 'home')
    : r.name === 'import' ? (state.impBack || 'house') : (PARENT[r.name] || r.name);

  let content;
  if (r.name === 'add' || r.name === 'edit') content = addScreen();
  else if (r.name === 'sub' || r.name === 'subedit') content = subFormScreen();
  else if (r.name === 'import') content = importScreen();
  else if (r.name === 'categories') content = categoriesScreen();
  else if (tab === 'home') content = desk ? deskHome() : phoneHome();
  else if (tab === 'history') content = desk ? deskHistory() : phoneHistory();
  else if (tab === 'house') content = (desk ? '' : projSwitch('house')) + houseScreen(desk);
  else if (tab === 'business') content = (desk ? '' : projSwitch('business')) + businessScreen(desk);
  else if (tab === 'subs') content = subsScreen(desk);
  else content = settingsScreen();

  if (tab === 'house' || tab === 'business') state.projTab = tab;
  const navTabs = desk ? TABS : TABS.filter((t) => t.id !== 'business').map((t) => t.id === 'house' ? { id: state.projTab, label: 'Projects', icon: 'house', group: ['house', 'business'] } : t);
  const nav = navTabs.map((t) => `<a href="#${t.id}" title="${t.label}" ${(t.group ? t.group.includes(tab) : t.id === tab) ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`).join('');
  const keepScroll = render._last === location.hash ? window.scrollY : 0;
  render._last = location.hash;
  const narrow = ['import', 'categories', 'settings'].includes(r.name);

  if (desk) {
    app.className = 'app desk';
    app.innerHTML = `
      <aside class="sidebar">
        <div class="brand"><span class="logo sm">${logoMark(36)}</span><span class="brand-name">My Money</span></div>
        <button class="btn side-add" type="button" id="sideAdd" title="Add an expense or income (N · I for income)">${icon('plus', '#0A0A0A', 18)}<span class="lbl">Add</span><kbd>N</kbd></button>
        <nav class="side-nav">${nav}</nav>
        <div class="grow"></div>
        ${langSwitch('side-lang')}
        <div class="side-sync">${state.sync.state === 'ok' ? '<span class="dot ok"></span><span class="sync-txt">Synced</span>' : state.sync.state === 'checking' ? '<span class="dot"></span><span class="sync-txt">Connecting…</span>' : '<span class="dot bad"></span><span class="sync-txt">Offline · changes sync later</span>'}</div>
      </aside>
      <main class="desk-main ${isForm ? 'form-mode' : ''} ${narrow ? 'narrow' : ''}">${isForm ? `<div class="form-card card">${content}</div>` : content}</main>`;
  } else {
    app.className = 'app';
    const fab = r.name === 'home';
    app.innerHTML = `
      <main class="screen ${isForm ? 'form-screen' : ''}">${isForm ? '' : `<div class="top-bar">${langSwitch('top-lang')}</div>`}${content}</main>
      ${fab ? `<button class="fab" type="button" aria-label="Add expense or income" id="fab">${icon('plus', '#0A0A0A', 28)}</button>` : ''}
      ${isForm ? '' : `<nav class="tabbar">${nav}</nav>`}`;
  }
  window.scrollTo(0, keepScroll);
  bind(r, tab, desk);
}

// Language switch shown on every screen
const langSwitch = (cls) => `<div class="seg lang-sw ${cls}" role="group" aria-label="Language" data-notr><button type="button" data-lang="en" aria-pressed="${getLang() === 'en'}">EN</button><button type="button" data-lang="km" aria-pressed="${getLang() === 'km'}">ខ្មែរ</button></div>`;

function bindSubBreak() {
  $$('[data-hsub]').forEach((b) => { b.onclick = () => { const h = state.hist; h.sub = h.sub === b.dataset.hsub ? 'all' : b.dataset.hsub; render(); }; });
}
// History: press and hold an entry, then drag it up or down within its day
function saveDayOrder(day, visibleIds) {
  const full = state.expenses.filter((e) => ymd(e.date) === day).map((e) => e.id);
  const slots = full.map((id, i) => (visibleIds.includes(id) ? i : -1)).filter((i) => i >= 0);
  slots.forEach((slot, k) => { full[slot] = visibleIds[k]; });
  const b = writeBatch(db);
  full.forEach((id, i) => b.update(doc(userCol('expenses'), id), { pos: i }));
  b.commit().catch((e) => toast('Not saved: ' + (e.code || e.message)));
}
function bindHistDrag() {
  if (state.settings.histDrag === false) return;
  $$('[data-day][data-edit]').forEach((row) => {
    row.onpointerdown = (ev) => {
      if ((ev.button !== undefined && ev.button !== 0) || ev.target.closest('[data-del]')) return;
      const day = row.dataset.day;
      const rows = $$(`[data-day="${day}"][data-edit]`);
      if (rows.length < 2) return;
      holdDrag(ev, row, rows, (ids) => { saveDayOrder(day, ids); toast('Order saved'); });
    };
    row.oncontextmenu = (e) => { if (state.settings.histDrag !== false) e.preventDefault(); };
  });
}
// Shared press-and-hold drag for list rows (History and Regular): mouse drags on move, touch after a short hold
function holdDrag(ev, row, rows, onSave) {
      const sx = ev.clientX, sy = ev.clientY;
      let timer = 0, lastEv = ev, raf = 0, from, to, tops, hts, startY;
      const pageY = (e) => e.clientY + window.scrollY;
      const stopWait = () => { clearTimeout(timer); window.removeEventListener('pointermove', wait); window.removeEventListener('pointerup', stopWait); window.removeEventListener('pointercancel', stopWait); };
      // mouse: start dragging as soon as it moves; touch: press and hold first (a swipe still scrolls)
      const wait = (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > (ev.pointerType === 'mouse' ? 5 : 8)) { if (ev.pointerType === 'mouse') { lastEv = e; start(); } else stopWait(); } };
      const noScroll = (e) => e.preventDefault();
      const layout = () => {
        const raw = pageY(lastEv) - startY;
        const d = Math.max(tops[0] - tops[from], Math.min(tops[rows.length - 1] + hts[rows.length - 1] - tops[from] - hts[from], raw));
        row.style.transform = `translateY(${d}px)`;
        const mid = tops[from] + hts[from] / 2 + raw; // the pointer itself decides the slot, so the first and last spots are reachable
        to = from;
        rows.forEach((r, i) => {
          if (r === row) return;
          const m = tops[i] + hts[i] / 2; let sh = 0;
          if (i > from && mid > m) { sh = -hts[from]; to = Math.max(to, i); }
          if (i < from && mid < m) { sh = hts[from]; to = Math.min(to, i); }
          r.style.transform = sh ? `translateY(${sh}px)` : '';
        });
      };
      const move = (e) => { lastEv = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; layout(); }); };
      const drop = () => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop);
        document.removeEventListener('touchmove', noScroll); cancelAnimationFrame(raf);
        const target = to > from ? tops[to] + hts[to] - hts[from] - tops[from] : tops[to] - tops[from];
        row.classList.add('snap'); row.style.transform = `translateY(${target}px)`;
        state.holdDropped = true; setTimeout(() => { state.holdDropped = false; }, 400);
        setTimeout(() => {
          rows.forEach((r) => { r.classList.remove('h-shift', 'h-lift', 'snap'); r.style.transform = ''; });
          state.dragging = false;
          if (to !== from) {
            const ids = rows.map((r) => r.dataset.edit || r.dataset.sub); const [m] = ids.splice(from, 1); ids.splice(to, 0, m);
            if (to > from) rows[to].after(row); else rows[to].before(row);
            onSave(ids);
          }
          if (state.renderPending) { state.renderPending = false; render(); }
        }, 170);
      };
      const start = () => {
        stopWait();
        state.dragging = true;
        tops = rows.map((r) => r.getBoundingClientRect().top + window.scrollY); hts = rows.map((r) => r.getBoundingClientRect().height);
        from = rows.indexOf(row); to = from; startY = pageY(ev);
        row.classList.add('h-lift'); rows.forEach((r) => { if (r !== row) r.classList.add('h-shift'); });
        if (navigator.vibrate) navigator.vibrate(15);
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
        document.addEventListener('touchmove', noScroll, { passive: false });
        layout();
      };
      if (ev.pointerType === 'mouse') ev.preventDefault(); // no text selection while dragging with a mouse
      timer = setTimeout(start, 450);
      window.addEventListener('pointermove', wait); window.addEventListener('pointerup', stopWait); window.addEventListener('pointercancel', stopWait);
}
// Regular: drag a payment within its group; the order is saved for every payment so it stays put
function bindSubDrag() {
  $$('.list[data-subgroup]').forEach((list) => {
    const rows = [...list.querySelectorAll('[data-sub]')];
    if (rows.length < 2) return;
    rows.forEach((row) => {
      row.onpointerdown = (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        holdDrag(ev, row, rows, (ids) => {
          const all = [];
          $$('.list[data-subgroup]').forEach((l) => { const g = l === list ? ids : [...l.querySelectorAll('[data-sub]')].map((r) => r.dataset.sub); all.push(...g); });
          const b = writeBatch(db);
          all.forEach((id, i) => { const x = state.subs.find((y) => y.id === id); if (x) x.order = i + 1; b.update(doc(userCol('subscriptions'), id), { order: i + 1 }); });
          b.commit().then(() => toast('Order saved')).catch((e) => toast('Not saved: ' + (e.code || e.message)));
        });
      };
      row.oncontextmenu = (e) => e.preventDefault();
    });
  });
}
function resetSubOrder() {
  const b = writeBatch(db);
  state.subs.forEach((x) => { if (x.order) { x.order = null; b.update(doc(userCol('subscriptions'), x.id), { order: null }); } });
  b.commit().then(() => toast('Sorted by next date')).catch((e) => toast('Not saved: ' + (e.code || e.message)));
  render();
}
function bindEditLinks(tab) {
  if (tab === 'history') setTimeout(bindHistDrag);
  $$('[data-txmore]').forEach((b) => { b.onclick = () => { const k = b.dataset.txmore; state.txLimit = { ...(state.txLimit || {}), [k]: ((state.txLimit || {})[k] || 15) + 15 }; render(); }; });
  $$('[data-edit]').forEach((el) => { el.onclick = (ev) => { if (ev.target.closest('[data-del]') || state.holdDropped) return; state.returnTo = tab; state.form = null; location.hash = 'edit/' + el.dataset.edit; }; });
  $$('[data-del]').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); removeExpense(b.dataset.del); }; });
}

function bind(r, tab, desk) {
  $$('[data-goto-goals]').forEach((x) => { x.onclick = () => { state.scrollGoals = true; }; });
  $$('.lang-sw [data-lang]').forEach((b) => { b.onclick = () => { if (b.dataset.lang !== getLang()) { setLang(b.dataset.lang); location.reload(); } }; });
  const sa = $('#sideAdd'); if (sa) sa.onclick = () => openAdd(tab === 'house' || tab === 'business' ? tab : 'personal');
  const si = $('#sideIncome'); if (si) si.onclick = () => openAdd(tab === 'business' ? 'business' : 'personal', null, 'income');
  if (r.name === 'add' || r.name === 'edit') { bindAdd(); return; }
  if (r.name === 'sub' || r.name === 'subedit') { bindSubForm(); return; }
  if (r.name === 'import') { bindImport(); return; }
  if (r.name === 'categories') { bindCategories(); return; }
  const fab = $('#fab'); if (fab) fab.onclick = () => openAdd('personal');
  $$('[data-month]').forEach((b) => { b.onclick = () => { shiftMonth(state.month, Number(b.dataset.month.split(':')[1])); render(); }; });
  bindEditLinks(tab);
  bindCharts();
  $$('[data-billpay]').forEach((b) => { b.onclick = () => {
    const sb = state.subs.find((x) => x.id === b.dataset.billpay); if (!sb) return;
    openAdd(sb.book || 'personal', sb.categoryId, 'expense');
    state.form.note = sb.name; state.form.billFor = sb.id; state.form.paidWith = sb.paidWith || state.form.paidWith; state.form.currency = sb.currency || 'USD';
    render();
  }; });
  $$('[data-billskip]').forEach((b) => { b.onclick = () => { advanceBill(b.dataset.billskip); toast('Skipped until next time'); }; });
  const ai = $('#addIncome'); if (ai) ai.onclick = () => openAdd('personal', null, 'income');
  $$('[data-goto]').forEach((b) => { b.onclick = () => { const [yy, mm] = b.dataset.goto.split('-').map(Number); state.month = { y: yy, m: mm }; render(); window.scrollTo(0, 0); }; });
  bindTip();
  $$('[data-catmore]').forEach((b) => { b.onclick = () => { state.catMore = b.dataset.catmore === '1'; render(); }; });
  $$('[data-catlink]').forEach((b) => { b.onclick = () => {
    const id = b.dataset.catlink, p2 = state._catPeriod;
    const month = p2 && p2 !== 'all' ? { y: p2.y, m: p2.m } : { y: 'all' };
    const hist = { ...state.hist, q: '', pay: 'all', sub: 'all', ...month };
    if (id === '__house' || id === '__business') Object.assign(hist, { book: id.slice(2), cat: 'all' });
    else Object.assign(hist, { book: 'all', cat: id });
    state.hist = hist; location.hash = 'history';
  }; });
  const cl = $('#cardLine'); if (cl) cl.onclick = () => { state.hist = { ...state.hist, pay: 'card', book: 'all', cat: 'all', q: '', y: state.month.y, m: state.month.m }; };
  if (desk && tab === 'home') bindQuick();
  if (tab === 'history') {
    const h = state.hist;
    $('#histQ').oninput = (e) => {
      h.q = e.target.value;
      const lst = historyList();
      $('#histBody').innerHTML = desk ? deskTable(lst, false, true) : phoneHistoryBody();
      const c = $('#histCount'); if (c) c.innerHTML = histCount(lst);
      const sbx = $('#subBreak'); if (sbx) { sbx.innerHTML = subBreakdown(); bindSubBreak(); }
      bindEditLinks(tab);
    };
    $('#histMonth').onchange = (e) => { if (e.target.value === 'all') { h.y = 'all'; } else { const [y, m] = e.target.value.split('-').map(Number); h.y = y; h.m = m; } render(); };
    $('#histBook').onchange = (e) => { h.book = e.target.value; h.cat = 'all'; h.sub = 'all'; render(); };
    $('#histCat').onchange = (e) => { h.cat = e.target.value; h.sub = 'all'; render(); };
    const hs = $('#histSub'); if (hs) hs.onchange = (e) => { h.sub = e.target.value; render(); };
    bindSubBreak();
    $('#histPay').onchange = (e) => { h.pay = e.target.value; render(); };
  }
  if (tab === 'house') {
    $('#addHouse').onclick = () => openAdd('house');
    $$('[data-hrange]').forEach((b) => { b.onclick = () => { state.houseRange = b.dataset.hrange; render(); }; });
    $('#seeHouse').onclick = () => { state.hist = { ...state.hist, book: 'house', cat: 'all', y: 'all', q: '' }; };
    $('#goImport').onclick = () => { state.imp.book = 'house'; state.impBack = 'house'; };
  }
  if (tab === 'business') {
    $$('[data-brange]').forEach((b) => { b.onclick = () => { state.bizRange = b.dataset.brange; render(); }; });
    $('#addBizOut').onclick = () => openAdd('business');
    $('#addBizIn').onclick = () => openAdd('business', 'b-profit');
    bindBizChart();
    $('#addBizTop').onclick = () => openAdd('business');
    $('#seeBiz').onclick = () => { state.hist = { ...state.hist, book: 'business', cat: 'all', y: 'all', q: '' }; };
  }
  if (tab === 'subs') {
    $('#addSub').onclick = () => { state.subForm = null; location.hash = 'sub'; };
    $$('[data-sub]').forEach((el) => { el.onclick = () => { if (state.holdDropped) return; state.subForm = null; location.hash = 'sub/' + el.dataset.sub; }; });
    const so = $('#subSortDate'); if (so) so.onclick = resetSubOrder;
    setTimeout(bindSubDrag);
  }
  if (tab === 'settings') bindSettings();
}

window.addEventListener('hashchange', () => {
  const r = currentRoute();
  if (r.name !== 'add' && r.name !== 'edit') state.form = null;
  if (r.name !== 'sub' && r.name !== 'subedit') state.subForm = null;
  if (state.user) render();
});
deskMQ.addEventListener('change', () => { if (state.user) render(); });

onAuthStateChanged(auth, (u) => {
  state.user = u;
  if (!u) { unsubs.forEach((x) => x()); unsubs = []; state.expenses = []; state.subs = []; state.loaded = false; state.subsLoaded = false; renderLogin(); return; }
  render();
  listen();
  loadUser().then(render);
});
