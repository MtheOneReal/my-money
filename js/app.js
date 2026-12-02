import { firebaseConfig } from './config.js';
import { DEFAULT_CATEGORIES, catColor, catIcon } from './cats.js';
import {
  initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, sendPasswordResetEmail,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, serverTimestamp, collection, addDoc, updateDoc, deleteDoc,
  query, orderBy, onSnapshot, writeBatch, Timestamp
} from '../vendor/firebase-13.4.0.js';

const app = document.getElementById('app');

// =====================================================================
// Helpers
// =====================================================================
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => app.querySelector(sel);
const $$ = (sel) => Array.from(app.querySelectorAll(sel));
const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const riel = (n) => Math.round(Number(n || 0)).toLocaleString('en-US') + ' ៛';
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayYmd = () => ymd(new Date());
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); };
const monthLabel = (y, m) => new Date(y, m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const sameMonth = (d, y, m) => d.getFullYear() === y && d.getMonth() === m;
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
const deskMQ = window.matchMedia('(min-width: 1024px)');
const isDesk = () => deskMQ.matches;

function dayLabel(d) {
  const t = new Date(); t.setHours(12, 0, 0, 0);
  const diff = Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)) / 86400000);
  const base = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  if (diff === 0) return 'Today · ' + base;
  if (diff === 1) return 'Yesterday · ' + base;
  return base;
}
function shortDay(d) {
  const diff = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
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
// Icons for the app chrome
// =====================================================================
function icon(name, color = 'currentColor', size = 22) {
  const p = {
    home: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    history: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    house: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>',
    subs: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>',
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
    down: '<path d="M6 9l6 6 6-6"/>'
  }[name];
  const sw = name === 'plus' ? 2.4 : 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// =====================================================================
// Not configured yet
// =====================================================================
const configured = !Object.values(firebaseConfig).some((v) => !v || v === 'PASTE_HERE');
if (!configured) {
  app.innerHTML = `<div class="login"><div class="logo">${icon('plus', '#0A0A0A', 28)}</div><h1 class="title">Almost ready</h1>
    <p class="muted" style="font-size:15px;line-height:1.5">The app isn't connected to Firebase yet. Follow <b>SETUP.md</b>, then paste your Firebase settings into <b>js/config.js</b>.</p></div>`;
  throw new Error('Firebase config missing: fill in js/config.js');
}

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
  cats: [],
  catById: {},
  expenses: [],
  loaded: false,
  sync: { state: 'checking', at: null },
  month: { y: now.getFullYear(), m: now.getMonth() },
  hist: { q: '', cat: 'all', book: 'personal', y: now.getFullYear(), m: now.getMonth() },
  form: null,
  lastCat: { personal: null, house: null }
};
let unsubs = [];

function userCol(name) { return collection(db, 'users', state.user.uid, name); }

async function loadUser() {
  const ref = doc(db, 'users', state.user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().settings) state.settings = { ...DEFAULT_SETTINGS, ...snap.data().settings };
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

function listen() {
  unsubs.forEach((u) => u()); unsubs = [];
  let seeded = false;
  unsubs.push(onSnapshot(query(userCol('categories'), orderBy('order')), (snap) => {
    if (snap.empty && !snap.metadata.fromCache && !seeded) {
      seeded = true;
      const b = writeBatch(db);
      DEFAULT_CATEGORIES.forEach((c) => { const { id, ...data } = c; b.set(doc(userCol('categories'), id), { ...data, hidden: false }); });
      b.commit().catch((e) => toast('Could not create categories: ' + (e.code || e.message)));
      return;
    }
    state.cats = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    state.catById = Object.fromEntries(state.cats.map((c) => [c.id, c]));
    if (!state.cats.length) {
      // Show defaults until Firestore has them (first run, offline).
      state.cats = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
      state.catById = Object.fromEntries(state.cats.map((c) => [c.id, c]));
    }
    render();
  }, (e) => toast('Categories: ' + (e.code || e.message))));

  unsubs.push(onSnapshot(query(userCol('expenses'), orderBy('date', 'desc')), (snap) => {
    state.expenses = snap.docs.map((d) => {
      const x = d.data();
      const date = x.date && x.date.toDate ? x.date.toDate() : new Date();
      const created = x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : Date.now();
      return { id: d.id, ...x, date, created };
    }).sort((a, b) => (b.date - a.date) || (b.created - a.created));
    state.loaded = true;
    render();
  }, (e) => toast('Expenses: ' + (e.code || e.message))));
}

// =====================================================================
// Data helpers
// =====================================================================
const catsFor = (book) => state.cats.filter((c) => c.book === book && !c.hidden);
const cat = (id) => state.catById[id] || { name: 'Other', color: 'gray', icon: 'other' };
const inMonth = (book, y, m) => state.expenses.filter((e) => e.book === book && sameMonth(e.date, y, m));
const sum = (list) => list.reduce((s, e) => s + (Number(e.amountUSD) || 0), 0);

function byCategory(list) {
  const map = {};
  list.forEach((e) => { map[e.categoryId] = (map[e.categoryId] || 0) + (Number(e.amountUSD) || 0); });
  return Object.entries(map).map(([id, v]) => ({ id, v, c: cat(id) })).sort((a, b) => b.v - a.v);
}

function saveExpense(f) {
  const amount = Number(f.amount);
  const rate = Number(state.settings.rielRate) || 4100;
  const amountUSD = f.currency === 'KHR' ? Math.round((amount / rate) * 100) / 100 : amount;
  const data = {
    book: f.book, date: Timestamp.fromDate(parseYmd(f.date)), amount, currency: f.currency,
    rateUsed: rate, amountUSD, categoryId: f.categoryId, note: (f.note || '').trim(), updatedAt: serverTimestamp()
  };
  state.lastCat[f.book] = f.categoryId;
  // Don't await: with the offline cache the write shows instantly and syncs when online.
  const p = f.id
    ? updateDoc(doc(userCol('expenses'), f.id), data)
    : addDoc(userCol('expenses'), { ...data, source: 'manual', createdAt: serverTimestamp() });
  p.catch((e) => toast('Not saved: ' + (e.code || e.message)));
  toast(f.id ? 'Expense updated' : 'Expense saved');
}

function removeExpense(id) {
  const e = state.expenses.find((x) => x.id === id);
  if (!e) return;
  if (!confirm(`Delete "${e.note || cat(e.categoryId).name}" (${usd(e.amountUSD)})? This can't be undone.`)) return false;
  deleteDoc(doc(userCol('expenses'), id)).catch((err) => toast('Not deleted: ' + (err.code || err.message)));
  toast('Expense deleted');
  return true;
}

function newForm(book = 'personal', id = null) {
  if (id) {
    const e = state.expenses.find((x) => x.id === id);
    if (e) return { id, book: e.book, amountStr: e.currency === 'KHR' ? String(Math.round(e.amount)) : Number(e.amount).toFixed(2).replace(/\.00$/, ''), currency: e.currency || 'USD', categoryId: e.categoryId, note: e.note || '', date: ymd(e.date) };
  }
  const first = state.lastCat[book] || (catsFor(book)[0] || {}).id;
  return { id: null, book, amountStr: '', currency: 'USD', categoryId: first, note: '', date: todayYmd() };
}

// =====================================================================
// Login
// =====================================================================
function renderLogin(mode = 'signin', message = '') {
  const isNew = mode === 'signup';
  app.className = 'app';
  app.innerHTML = `
    <form class="login" id="loginForm" novalidate>
      <div class="logo">${icon('plus', '#0A0A0A', 28)}</div>
      <div>
        <h1 class="title" style="margin:0">${isNew ? 'Create your account' : 'Welcome back'}</h1>
        <p class="muted" style="margin:6px 0 0">${isNew ? 'Do this once. Then sign in with it on your phone and office PC.' : 'Sign in to see your expenses.'}</p>
      </div>
      <label class="field"><span>Email</span><input id="email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Password</span><input id="password" type="password" autocomplete="${isNew ? 'new-password' : 'current-password'}" minlength="6" required></label>
      <div class="error" id="loginError" role="alert">${esc(message)}</div>
      <button class="btn" type="submit" id="loginBtn">${isNew ? 'Create account' : 'Sign in'}</button>
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap">
        <button class="link-btn" type="button" id="switchMode">${isNew ? 'I already have an account' : 'First time? Create account'}</button>
        ${isNew ? '' : '<button class="link-btn" type="button" id="forgot">Forgot password?</button>'}
      </div>
    </form>`;
  $('#switchMode').onclick = () => renderLogin(isNew ? 'signin' : 'signup');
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
  if (s.state === 'ok') return `<span class="status ok"><span class="dot"></span>Connected · saved to Firebase at ${s.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>`;
  if (s.state === 'slow') return '<span class="status bad"><span class="dot"></span>Can’t reach Firebase yet. Still trying…</span>';
  if (s.state === 'error') return `<span class="status bad"><span class="dot"></span>Firebase refused the save (${esc(s.msg)}).</span>`;
  return '<span class="status" style="color:var(--text-2)"><span class="dot"></span>Checking connection…</span>';
}
function refreshSync() { const el = document.getElementById('sync'); if (el) el.innerHTML = syncHTML(); }

function catTile(c, size = 40, iconSize = 20, radius = 12) {
  const col = catColor(c.color, isDark());
  return `<span class="tile" style="width:${size}px;height:${size}px;border-radius:${radius}px;background:${col.tint}">${catIcon(c.icon, col.fg, iconSize)}</span>`;
}
function catChip(c) {
  const col = catColor(c.color, isDark());
  return `<span class="chip" style="background:${col.tint};color:${col.fg}"><span class="dot" style="background:${col.fg}"></span>${esc(c.name)}</span>`;
}
function amountSub(e) { return e.currency === 'KHR' ? `paid ${riel(e.amount)}` : ''; }

function monthSwitcher(id) {
  return `<div class="month-switch">
    <button class="round-btn" type="button" data-month="${id}:-1" aria-label="Previous month">${icon('left', 'currentColor', 18)}</button>
    <h1 class="title" style="margin:0">${monthLabel(state.month.y, state.month.m)}</h1>
    <button class="round-btn" type="button" data-month="${id}:1" aria-label="Next month">${icon('right', 'currentColor', 18)}</button>
  </div>`;
}
function shiftMonth(obj, d) { const dt = new Date(obj.y, obj.m + d, 1); obj.y = dt.getFullYear(); obj.m = dt.getMonth(); }

function categoryBreakdown(list) {
  const rows = byCategory(list);
  if (!rows.length) return '<div class="muted">No spending this month yet.</div>';
  const total = sum(list) || 1;
  const dark = isDark();
  const bar = rows.map((r) => `<span style="width:${(r.v / total * 100).toFixed(2)}%;background:${catColor(r.c.color, dark).fg}"></span>`).join('');
  const list2 = rows.map((r) => `<div class="cat-line"><span class="dot" style="background:${catColor(r.c.color, dark).fg}"></span><span class="grow">${esc(r.c.name)}</span><b>${usd(r.v)}</b></div>`).join('');
  return `<div class="stack-bar">${bar}</div><div class="cat-grid">${list2}</div>`;
}

function expenseRow(e) {
  const c = cat(e.categoryId);
  const sub = [e.note ? esc(c.name) : '', amountSub(e)].filter(Boolean).join(' · ');
  return `<button class="exp-row" type="button" data-edit="${e.id}">
    ${catTile(c, 40, 20, 12)}
    <span class="grow"><span class="exp-title">${esc(e.note || c.name)}</span>${sub ? `<span class="exp-sub">${sub}</span>` : ''}</span>
    <span class="exp-amt">−${usd(e.amountUSD)}</span>
  </button>`;
}

// =====================================================================
// PHONE: Home
// =====================================================================
function phoneHome() {
  const { y, m } = state.month;
  const list = inMonth('personal', y, m);
  const total = sum(list);
  const budget = Number(state.settings.monthlyBudget) || 0;
  const pct = budget ? Math.min(100, total / budget * 100) : 0;
  const left = budget - total;
  const recent = state.expenses.filter((e) => e.book === 'personal').slice(0, 3);
  return `
    ${monthSwitcher('home')}
    <div class="card">
      <div class="label">Spent this month</div>
      <div class="amount-line"><div class="big-amount">${usd(total)}</div><div class="muted">≈ ${riel(total * state.settings.rielRate)}</div></div>
      ${budget ? `<div class="bar"><span style="width:${pct}%"></span></div>
      <div class="row muted"><span>${Math.round(total / budget * 100)}% of ${usd(budget)} budget</span><span style="color:var(--text);font-weight:600">${left >= 0 ? usd(left) + ' left' : usd(-left) + ' over'}</span></div>` : ''}
    </div>
    <div class="card"><div class="card-title">By category</div>${categoryBreakdown(list)}</div>
    <div class="section">
      <div class="section-head"><span class="card-title">Recent</span><a href="#history">See all</a></div>
      ${recent.length ? `<div class="list">${recent.map(expenseRow).join('')}</div>` : `<div class="card empty">${state.loaded ? 'No expenses yet. Tap <b>+</b> to add your first one.' : 'Loading…'}</div>`}
    </div>`;
}

// =====================================================================
// History (phone list, also used for filters on desktop)
// =====================================================================
function historyList() {
  const h = state.hist;
  const q = h.q.trim().toLowerCase();
  return state.expenses.filter((e) =>
    (h.book === 'all' || e.book === h.book) &&
    sameMonth(e.date, h.y, h.m) &&
    (h.cat === 'all' || e.categoryId === h.cat) &&
    (!q || (e.note || '').toLowerCase().includes(q) || cat(e.categoryId).name.toLowerCase().includes(q)));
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
  const books = h.book === 'all' ? state.cats : catsFor(h.book);
  const catOpts = ['<option value="all">All categories</option>'].concat(books.map((c) =>
    `<option value="${c.id}" ${h.cat === c.id ? 'selected' : ''}>${esc(c.name)}${h.book === 'all' ? (c.book === 'house' ? ' (House)' : '') : ''}</option>`)).join('');
  const monthOpts = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthOpts.push(`<option value="${d.getFullYear()}-${d.getMonth()}" ${d.getFullYear() === h.y && d.getMonth() === h.m ? 'selected' : ''}>${monthLabel(d.getFullYear(), d.getMonth())}</option>`);
  }
  return `
    <label class="search">${icon('search', 'currentColor', 18)}<input id="histQ" aria-label="Search notes" placeholder="Search notes" value="${esc(h.q)}"></label>
    <div class="filters">
      <select class="select" id="histMonth" aria-label="Month">${monthOpts.join('')}</select>
      <select class="select" id="histBook" aria-label="Book">
        <option value="personal" ${h.book === 'personal' ? 'selected' : ''}>Personal</option>
        <option value="house" ${h.book === 'house' ? 'selected' : ''}>House</option>
        <option value="all" ${h.book === 'all' ? 'selected' : ''}>All books</option>
      </select>
      <select class="select" id="histCat" aria-label="Category">${catOpts}</select>
    </div>`;
}
function phoneHistoryBody() {
  const list = historyList();
  if (!list.length) return `<div class="card empty">${state.loaded ? 'No expenses match.' : 'Loading…'}</div>`;
  return groupByDay(list).map((g) => `
    <div class="section">
      <div class="day-head"><span>${dayLabel(g.date)}</span><span>${usd(sum(g.items))}</span></div>
      <div class="list">${g.items.map(expenseRow).join('')}</div>
    </div>`).join('');
}
function phoneHistory() {
  return `<h1 class="title">History</h1>${historyFilters()}<div id="histBody" class="sections">${phoneHistoryBody()}</div>`;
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
function addScreen() {
  const f = state.form;
  const cats = catsFor(f.book);
  if (!cats.some((c) => c.id === f.categoryId)) f.categoryId = state.lastCat[f.book] || (cats[0] || {}).id;
  const dark = isDark();
  const catBtns = cats.map((c) => {
    const col = catColor(c.color, dark);
    const sel = c.id === f.categoryId;
    return `<button type="button" class="cat-btn ${sel ? 'sel' : ''}" data-cat="${c.id}" aria-pressed="${sel}">${catIcon(c.icon, sel ? 'currentColor' : col.fg, 22)}<span>${esc(c.name)}</span></button>`;
  }).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((k) =>
    k === 'del' ? `<button type="button" class="key" data-key="del" aria-label="Delete digit">${icon('back', 'currentColor', 24)}</button>`
      : `<button type="button" class="key" data-key="${k}">${k}</button>`).join('');
  return `
  <div class="add">
    <div class="add-head">
      <a href="#${state.returnTo || 'home'}" class="round-btn" aria-label="Close">${icon('close', 'currentColor', 18)}</a>
      <div class="seg small" role="group" aria-label="Book">
        <button type="button" data-book="personal" aria-pressed="${f.book === 'personal'}">Personal</button>
        <button type="button" data-book="house" aria-pressed="${f.book === 'house'}">House</button>
      </div>
      ${f.id ? `<button type="button" class="round-btn danger" id="delBtn" aria-label="Delete expense">${icon('trash', 'currentColor', 18)}</button>` : '<span style="width:44px"></span>'}
    </div>
    <div class="amount-box">
      <div class="add-amount" id="amt">${fmtAmountStr(f.amountStr, f.currency)}</div>
      <div class="seg small" role="group" aria-label="Currency">
        <button type="button" data-cur="USD" aria-pressed="${f.currency === 'USD'}">USD $</button>
        <button type="button" data-cur="KHR" aria-pressed="${f.currency === 'KHR'}">Riel ៛</button>
      </div>
    </div>
    <div class="cat-grid-btns">${catBtns}</div>
    <div class="note-row">
      <label class="note"><span class="sr">Note</span><input id="note" placeholder="Add a note (optional)" value="${esc(f.note)}" maxlength="80"></label>
      <label class="date-chip">${icon('cal', 'currentColor', 16)}<span id="dateLbl">${shortDay(parseYmd(f.date))}</span><input type="date" id="date" value="${f.date}" max="${todayYmd()}" aria-label="Date"></label>
    </div>
    <div class="keypad">${keys}</div>
    <div class="error" id="addErr" role="alert"></div>
    <button class="btn" type="button" id="saveBtn">${f.id ? 'Save changes' : 'Save expense'}</button>
  </div>`;
}
function bindAdd() {
  const f = state.form;
  const updAmt = () => { $('#amt').textContent = fmtAmountStr(f.amountStr, f.currency); };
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
  $$('[data-cur]').forEach((b) => { b.onclick = () => { f.currency = b.dataset.cur; if (f.currency === 'KHR') f.amountStr = f.amountStr.split('.')[0]; render(); }; });
  $$('[data-book]').forEach((b) => { b.onclick = () => { if (f.book === b.dataset.book) return; f.book = b.dataset.book; f.categoryId = state.lastCat[f.book] || (catsFor(f.book)[0] || {}).id; render(); }; });
  $$('[data-cat]').forEach((b) => { b.onclick = () => { f.categoryId = b.dataset.cat; render(); }; });
  $('#note').oninput = (e) => { f.note = e.target.value; };
  $('#date').onchange = (e) => { if (e.target.value) { f.date = e.target.value; $('#dateLbl').textContent = shortDay(parseYmd(f.date)); } };
  $('#saveBtn').onclick = submitAdd;
  const del = $('#delBtn');
  if (del) del.onclick = () => { if (removeExpense(f.id) !== false) { state.form = null; location.hash = state.returnTo || 'home'; } };
  addKeyHandler = (ev) => {
    if (ev.target && (ev.target.id === 'note' || ev.target.type === 'date')) { if (ev.key === 'Enter' && ev.target.id === 'note') submitAdd(); return; }
    if (/^[0-9]$/.test(ev.key)) press(ev.key);
    else if (ev.key === '.' || ev.key === ',') press('.');
    else if (ev.key === 'Backspace') press('del');
    else if (ev.key === 'Enter') submitAdd();
    else if (ev.key === 'Escape') location.hash = state.returnTo || 'home';
  };
}
let addKeyHandler = null;
document.addEventListener('keydown', (ev) => {
  if (currentRoute().name === 'add' || currentRoute().name === 'edit') { if (addKeyHandler) addKeyHandler(ev); return; }
  // Desktop shortcut: N opens Add expense (when not typing in a field)
  if (state.user && (ev.key === 'n' || ev.key === 'N') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !ev.metaKey && !ev.ctrlKey) {
    ev.preventDefault(); openAdd('personal');
  }
});
function submitAdd() {
  const f = state.form;
  const amount = Number(f.amountStr);
  if (!amount || amount <= 0) { $('#addErr').textContent = 'Type an amount first.'; return; }
  if (!f.categoryId) { $('#addErr').textContent = 'Pick a category.'; return; }
  saveExpense({ ...f, amount });
  state.form = null;
  location.hash = state.returnTo || 'home';
}
function openAdd(book = 'personal') {
  state.returnTo = currentRoute().name === 'add' ? state.returnTo : currentRoute().name;
  state.form = newForm(book);
  location.hash = 'add';
}

// =====================================================================
// Placeholder tabs + Settings
// =====================================================================
function placeholder(tab) {
  if (tab === 'house') {
    const { y, m } = state.month;
    const list = inMonth('house', y, m);
    const all = state.expenses.filter((e) => e.book === 'house');
    return `<h1 class="title">House</h1><p class="subtitle">Homeland house</p>
      <div class="card"><div class="label">Spent on the house, all time</div><div class="big-amount">${usd(sum(all))}</div>
      <div class="muted">${all.length} ${all.length === 1 ? "entry" : "entries"} · this month ${usd(sum(list))}</div></div>
      <button class="btn" type="button" id="addHouse">Add house expense</button>
      <div class="card coming">The full House dashboard (years, categories) arrives in <b>Phase 3</b>.<br>Importing past data arrives in <b>Phase 4</b>.</div>`;
  }
  return `<h1 class="title">Subscriptions</h1><div class="card coming">Subscriptions and automatic renewals arrive in <b>Phase 5</b>.</div>`;
}
function settingsScreen() {
  const t = getThemeChoice();
  const seg = ['light', 'dark', 'auto'].map((v) => `<button type="button" data-theme-choice="${v}" aria-pressed="${t === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('');
  const s = state.settings;
  return `
    <h1 class="title">Settings</h1>
    <div class="card" style="gap:6px"><div class="label">Connection</div><div id="sync" style="font-size:14px">${syncHTML()}</div></div>
    <div class="section"><div class="section-title">Appearance</div><div class="seg" role="group" aria-label="Theme">${seg}</div></div>
    <div class="section"><div class="section-title">Money</div>
      <div class="list">
        <div class="list-row"><span class="grow">Main currency</span><span class="val">${esc(s.mainCurrency)} $</span></div>
        <div class="list-row"><span class="grow">Riel rate</span><span class="val">${Number(s.rielRate).toLocaleString('en-US')} ៛ = $1</span></div>
        <div class="list-row"><span class="grow">Monthly budget</span><span class="val">${usd(s.monthlyBudget)}</span></div>
      </div>
      <div class="muted" style="padding:0 4px">Editing these comes in Phase 6.</div></div>
    <div class="section"><div class="section-title">Account</div>
      <div class="list"><div class="list-row"><span class="grow">Signed in as</span><span class="val">${esc(state.user.email)}</span></div></div>
      <button class="btn btn-plain" type="button" id="signOut">Sign out</button></div>`;
}

// =====================================================================
// DESKTOP: Home + History
// =====================================================================
function deskQuickAdd() {
  const f = state.quick || (state.quick = { book: 'personal', currency: 'USD', categoryId: null, date: todayYmd() });
  const cats = catsFor(f.book);
  if (!cats.some((c) => c.id === f.categoryId)) f.categoryId = state.lastCat[f.book] || (cats[0] || {}).id;
  return `<form class="card quick" id="quickForm" novalidate>
    <div class="row"><div class="card-title">Quick add</div>
      <div class="seg small" role="group" aria-label="Book">
        <button type="button" data-qbook="personal" aria-pressed="${f.book === 'personal'}">Personal</button>
        <button type="button" data-qbook="house" aria-pressed="${f.book === 'house'}">House</button>
      </div></div>
    <div class="q-row">
      <label class="q-grow"><span class="sr">Amount</span><input id="qAmt" class="input big" inputmode="decimal" placeholder="${f.currency === 'KHR' ? '0 ៛' : '$ 0.00'}" autocomplete="off"></label>
      <select class="select" id="qCur" aria-label="Currency"><option value="USD" ${f.currency === 'USD' ? 'selected' : ''}>USD</option><option value="KHR" ${f.currency === 'KHR' ? 'selected' : ''}>Riel</option></select>
    </div>
    <div class="q-row">
      <select class="select q-grow" id="qCat" aria-label="Category">${cats.map((c) => `<option value="${c.id}" ${c.id === f.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <input type="date" class="input" id="qDate" value="${f.date}" max="${todayYmd()}" aria-label="Date">
    </div>
    <label><span class="sr">Note</span><input id="qNote" class="input" placeholder="Note (optional)" maxlength="80"></label>
    <div class="error" id="qErr" role="alert"></div>
    <button class="btn small-btn" type="submit">Save · Enter ↵</button>
  </form>`;
}
function bindQuick() {
  const f = state.quick;
  $$('[data-qbook]').forEach((b) => { b.onclick = () => { f.book = b.dataset.qbook; f.categoryId = null; render(); setTimeout(() => $('#qAmt') && $('#qAmt').focus()); }; });
  $('#qCur').onchange = (e) => { f.currency = e.target.value; $('#qAmt').placeholder = f.currency === 'KHR' ? '0 ៛' : '$ 0.00'; };
  $('#qCat').onchange = (e) => { f.categoryId = e.target.value; };
  $('#qDate').onchange = (e) => { if (e.target.value) f.date = e.target.value; };
  $('#quickForm').onsubmit = (ev) => {
    ev.preventDefault();
    const amount = Number(String($('#qAmt').value).replace(/[^0-9.]/g, ''));
    if (!amount || amount <= 0) { $('#qErr').textContent = 'Type an amount first.'; $('#qAmt').focus(); return; }
    saveExpense({ id: null, book: f.book, amount, currency: f.currency, categoryId: $('#qCat').value, note: $('#qNote').value, date: f.date });
    $('#qAmt').value = ''; $('#qNote').value = ''; $('#qErr').textContent = '';
    $('#qAmt').focus();
  };
}
function deskTable(list, withDate, withActions) {
  if (!list.length) return `<div class="empty pad">${state.loaded ? 'No expenses yet.' : 'Loading…'}</div>`;
  const head = `<tr>${withDate ? '<th>Date</th>' : ''}<th>Note</th><th>Category</th>${withActions ? '<th>Book</th>' : ''}<th class="r">Amount</th>${withActions ? '<th></th>' : ''}</tr>`;
  const row = (e) => {
    const c = cat(e.categoryId);
    const sub = amountSub(e);
    return `<tr class="click" data-edit="${e.id}">
      ${withDate ? `<td class="muted">${shortDay(e.date)}</td>` : ''}
      <td class="strong">${esc(e.note || c.name)}${sub ? `<div class="exp-sub">${sub}</div>` : ''}</td>
      <td>${catChip(c)}</td>
      ${withActions ? `<td class="muted">${e.book === 'house' ? 'House' : 'Personal'}</td>` : ''}
      <td class="r strong">−${usd(e.amountUSD)}</td>
      ${withActions ? `<td class="r actions"><button type="button" class="mini" data-edit="${e.id}" aria-label="Edit">${icon('edit', 'currentColor', 15)}</button><button type="button" class="mini danger" data-del="${e.id}" aria-label="Delete">${icon('trash', 'currentColor', 15)}</button></td>` : ''}
    </tr>`;
  };
  let body = '';
  if (withActions) {
    groupByDay(list).forEach((g) => {
      body += `<tr class="group"><td colspan="5"><span>${dayLabel(g.date)}</span><span>${usd(sum(g.items))}</span></td></tr>`;
      body += g.items.map(row).join('');
    });
  } else body = list.map(row).join('');
  return `<div class="table-wrap"><table class="table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function deskHome() {
  const { y, m } = state.month;
  const list = inMonth('personal', y, m);
  const total = sum(list);
  const budget = Number(state.settings.monthlyBudget) || 0;
  const left = budget - total;
  const house = inMonth('house', y, m);
  const houseAll = state.expenses.filter((e) => e.book === 'house');
  const recent = state.expenses.filter((e) => e.book === 'personal').slice(0, 8);
  return `
    <div class="desk-head">${monthSwitcher('home')}<div class="muted">Personal · USD · ${Number(state.settings.rielRate).toLocaleString('en-US')} ៛ = $1</div></div>
    <div class="stats">
      <div class="card stat"><div class="label">Spent this month</div><div class="stat-num">${usd(total)}</div>
        ${budget ? `<div class="bar"><span style="width:${Math.min(100, total / budget * 100)}%"></span></div><div class="muted">${Math.round(total / budget * 100)}% of ${usd(budget)} budget · ${left >= 0 ? usd(left) + ' left' : usd(-left) + ' over'}</div>` : ''}</div>
      <div class="card stat"><div class="label">In riel</div><div class="stat-num">${riel(total * state.settings.rielRate)}</div><div class="muted">${list.length} expenses this month</div></div>
      <div class="card stat"><div class="label">House this month</div><div class="stat-num">${usd(sum(house))}</div><div class="muted">All time ${usd(sum(houseAll))}</div></div>
    </div>
    <div class="desk-cols">
      <div class="card table-card"><div class="row pad-x"><div class="card-title">Recent expenses</div><a href="#history">See all</a></div>${deskTable(recent, true, false)}</div>
      <div class="side-col">${deskQuickAdd()}<div class="card"><div class="card-title">By category</div>${categoryBreakdown(list)}</div></div>
    </div>`;
}
function deskHistory() {
  const list = historyList();
  return `
    <div class="desk-head"><h1 class="title" style="margin:0">History</h1><div class="muted">${list.length} expenses · <b style="color:var(--text)">${usd(sum(list))}</b></div></div>
    <div class="desk-filters">${historyFilters()}</div>
    <div class="card table-card" id="histBody">${deskTable(list, false, true)}</div>
    <div class="muted">Click a row to edit it. Hover a row to delete it.</div>`;
}

// =====================================================================
// Routing + render
// =====================================================================
const TABS = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'house', label: 'House', icon: 'house' },
  { id: 'subs', label: 'Subscriptions', icon: 'subs' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];
function currentRoute() {
  const h = location.hash.replace('#', '');
  if (h === 'add') return { name: 'add' };
  if (h.startsWith('edit/')) return { name: 'edit', id: h.slice(5) };
  return { name: TABS.some((t) => t.id === h) ? h : 'home' };
}

function render() {
  if (!state.user) return;
  const r = currentRoute();
  const desk = isDesk();
  addKeyHandler = null;

  if (r.name === 'add' && !state.form) state.form = newForm('personal');
  if (r.name === 'edit' && (!state.form || state.form.id !== r.id)) {
    if (!state.loaded) { app.innerHTML = '<div class="loading">Loading…</div>'; return; }
    state.form = newForm('personal', r.id);
    if (!state.form.id) { location.hash = 'history'; return; }
  }
  const isForm = r.name === 'add' || r.name === 'edit';
  const tab = isForm ? (state.returnTo || 'home') : r.name;

  let content;
  if (isForm) content = addScreen();
  else if (tab === 'home') content = desk ? deskHome() : phoneHome();
  else if (tab === 'history') content = desk ? deskHistory() : phoneHistory();
  else if (tab === 'settings') content = settingsScreen();
  else content = placeholder(tab);

  const nav = TABS.map((t) => `<a href="#${t.id}" ${t.id === tab ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`).join('');

  // Keep the scroll position when re-rendering the same screen (live updates)
  const keepScroll = render._last === location.hash ? window.scrollY : 0;
  render._last = location.hash;

  if (desk) {
    app.className = 'app desk';
    app.innerHTML = `
      <aside class="sidebar">
        <div class="brand"><span class="logo sm">${icon('plus', '#0A0A0A', 20)}</span>My Expenses</div>
        <button class="btn side-add" type="button" id="sideAdd">${icon('plus', '#0A0A0A', 18)}Add expense<kbd>N</kbd></button>
        <nav class="side-nav">${nav}</nav>
        <div class="grow"></div>
        <div class="side-sync" id="sideSync">${state.sync.state === 'ok' ? '<span class="dot ok"></span>Synced' : state.sync.state === 'checking' ? '<span class="dot"></span>Connecting…' : '<span class="dot bad"></span>Offline'}</div>
      </aside>
      <main class="desk-main ${isForm ? 'form-mode' : ''}">${isForm ? `<div class="form-card card">${content}</div>` : content}</main>`;
  } else {
    app.className = 'app';
    app.innerHTML = `
      <main class="screen ${isForm ? 'form-screen' : ''}">${content}</main>
      ${!isForm && tab === 'home' ? `<button class="fab" type="button" aria-label="Add expense" id="fab">${icon('plus', '#0A0A0A', 28)}</button>` : ''}
      ${isForm ? '' : `<nav class="tabbar">${nav}</nav>`}`;
  }
  window.scrollTo(0, keepScroll);
  bind(r, tab, desk, isForm);
}

function bind(r, tab, desk, isForm) {
  if (isForm) { bindAdd(); return; }
  const fab = $('#fab'); if (fab) fab.onclick = () => openAdd('personal');
  const sa = $('#sideAdd'); if (sa) sa.onclick = () => openAdd('personal');
  $$('[data-month]').forEach((b) => { b.onclick = () => { shiftMonth(state.month, Number(b.dataset.month.split(':')[1])); render(); }; });
  $$('[data-edit]').forEach((el) => { el.onclick = (ev) => { if (ev.target.closest('[data-del]')) return; state.returnTo = tab; state.form = null; location.hash = 'edit/' + el.dataset.edit; }; });
  $$('[data-del]').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); removeExpense(b.dataset.del); }; });
  if (desk && tab === 'home') bindQuick();
  if (tab === 'history') {
    const h = state.hist;
    $('#histQ').oninput = (e) => {
      h.q = e.target.value;
      const body = $('#histBody');
      body.innerHTML = desk ? deskTable(historyList(), false, true) : phoneHistoryBody();
      if (desk) { const lst = historyList(); const c = $('.desk-head .muted'); if (c) c.innerHTML = `${lst.length} expenses · <b style="color:var(--text)">${usd(sum(lst))}</b>`; }
      $$('#histBody [data-edit]').forEach((el) => { el.onclick = (ev) => { if (ev.target.closest('[data-del]')) return; state.returnTo = tab; state.form = null; location.hash = 'edit/' + el.dataset.edit; }; });
      $$('#histBody [data-del]').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); removeExpense(b.dataset.del); }; });
    };
    $('#histMonth').onchange = (e) => { const [y, m] = e.target.value.split('-').map(Number); h.y = y; h.m = m; render(); };
    $('#histBook').onchange = (e) => { h.book = e.target.value; h.cat = 'all'; render(); };
    $('#histCat').onchange = (e) => { h.cat = e.target.value; render(); };
  }
  if (tab === 'house') { const b = $('#addHouse'); if (b) b.onclick = () => openAdd('house'); }
  if (tab === 'settings') {
    $$('[data-theme-choice]').forEach((b) => { b.onclick = () => { setTheme(b.dataset.themeChoice); render(); }; });
    $('#signOut').onclick = () => { unsubs.forEach((u) => u()); unsubs = []; signOut(auth); };
  }
}

window.addEventListener('hashchange', () => {
  const r = currentRoute();
  if (r.name !== 'add' && r.name !== 'edit') state.form = null;
  if (state.user) render();
});
deskMQ.addEventListener('change', () => { if (state.user) render(); });

onAuthStateChanged(auth, (u) => {
  state.user = u;
  if (!u) { unsubs.forEach((x) => x()); unsubs = []; state.expenses = []; state.loaded = false; renderLogin(); return; }
  render();
  listen();
  loadUser().then(render);
});
