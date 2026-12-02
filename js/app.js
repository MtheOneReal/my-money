import { firebaseConfig } from './config.js';
import {
  initializeApp, getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, sendPasswordResetEmail,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, serverTimestamp
} from '../vendor/firebase-13.4.0.js';

const app = document.getElementById('app');

// ---------- small helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => app.querySelector(sel);

const DEFAULT_SETTINGS = { mainCurrency: 'USD', rielRate: 4100, monthlyBudget: 800 };

// ---------- theme (saved per device) ----------
function getThemeChoice() {
  try { return localStorage.getItem('theme') || 'auto'; } catch (e) { return 'auto'; }
}
function applyTheme() {
  const t = getThemeChoice();
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0A0A0A' : '#F5F6F8');
}
function setTheme(t) {
  try { localStorage.setItem('theme', t); } catch (e) {}
  applyTheme();
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

// ---------- not configured yet ----------
const configured = !Object.values(firebaseConfig).some((v) => !v || v === 'PASTE_HERE');
if (!configured) {
  app.innerHTML = `
    <div class="login">
      <div class="logo">${icon('plus', '#0A0A0A', 28)}</div>
      <h1 class="title">Almost ready</h1>
      <p class="muted" style="font-size:15px;line-height:1.5">The app is installed, but it isn't connected to Firebase yet.
      Follow <b>SETUP.md</b> in the GitHub repo, then paste your Firebase settings into <b>js/config.js</b>.</p>
    </div>`;
  throw new Error('Firebase config missing: fill in js/config.js');
}

// ---------- Firebase ----------
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
const db = initializeFirestore(fb, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

let user = null;
let settings = { ...DEFAULT_SETTINGS };
let sync = { state: 'checking', at: null }; // checking | ok | slow | error

// ---------- icons (same shapes as the mockup) ----------
function icon(name, color = 'currentColor', size = 22) {
  const p = {
    home: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    history: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    house: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>',
    subs: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  }[name];
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${name === 'plus' ? 2.4 : 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// ---------- login screen ----------
function renderLogin(mode = 'signin', message = '') {
  const isNew = mode === 'signup';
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
    const email = $('#email').value.trim();
    const password = $('#password').value;
    const btn = $('#loginBtn');
    btn.disabled = true; $('#loginError').textContent = '';
    try {
      if (isNew) await createUserWithEmailAndPassword(auth, email, password);
      else await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      $('#loginError').textContent = friendlyError(e);
      btn.disabled = false;
    }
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
    'auth/operation-not-allowed': 'Email/password sign-in is off. Turn it on in Firebase (SETUP.md, step 2).',
    'auth/admin-restricted-operation': 'New accounts are turned off in Firebase (that’s fine once you have yours).'
  };
  return map[code] || ('Something went wrong: ' + (code || e.message || e));
}

// ---------- user data + connection test ----------
async function loadUser() {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data().settings) settings = { ...DEFAULT_SETTINGS, ...snap.data().settings };
  } catch (e) { /* offline: keep defaults, the test below will show the problem */ }

  // Connection test: a write that only finishes when Firebase's server has it.
  sync = { state: 'checking', at: null }; refreshSync();
  const slow = setTimeout(() => { if (sync.state === 'checking') { sync.state = 'slow'; refreshSync(); } }, 10000);
  try {
    await setDoc(ref, { settings, email: user.email, lastSeen: serverTimestamp() }, { merge: true });
    sync = { state: 'ok', at: new Date() };
  } catch (e) {
    sync = { state: 'error', at: null, msg: e.code || e.message };
  }
  clearTimeout(slow);
  refreshSync();
}

function syncHTML() {
  if (sync.state === 'ok') {
    const t = sync.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `<span class="status ok"><span class="dot"></span>Connected · saved to Firebase at ${t}</span>`;
  }
  if (sync.state === 'slow') return '<span class="status bad"><span class="dot"></span>Can’t reach Firebase yet. Still trying…</span>';
  if (sync.state === 'error') return `<span class="status bad"><span class="dot"></span>Firebase refused the save (${esc(sync.msg)}). Check the rules in SETUP.md, step 3.</span>`;
  return '<span class="status" style="color:var(--text-2)"><span class="dot"></span>Checking connection…</span>';
}
function refreshSync() { const el = document.getElementById('sync'); if (el) el.innerHTML = syncHTML(); }

// ---------- app shell ----------
const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'history', label: 'History' },
  { id: 'house', label: 'House' },
  { id: 'subs', label: 'Subscriptions' },
  { id: 'settings', label: 'Settings' }
];
const money = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthName = () => new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

function currentTab() {
  const id = location.hash.replace('#', '');
  return TABS.some((t) => t.id === id) ? id : 'home';
}

function screenHTML(tab) {
  switch (tab) {
    case 'home':
      return `
        <h1 class="title">${monthName()}</h1>
        <div class="card">
          <div class="label">Spent this month</div>
          <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">
            <div class="big-amount">${money(0)}</div><div class="muted">≈ 0 ៛</div>
          </div>
          <div class="bar"><span style="width:0%"></span></div>
          <div class="row muted"><span>0% of ${money(settings.monthlyBudget)} budget</span><span style="color:var(--text);font-weight:600">${money(settings.monthlyBudget)} left</span></div>
        </div>
        <div class="card coming">Adding and listing expenses arrives in <b>Phase 2</b>.<br>For now, check Settings: the green dot should say <b>Connected</b>.</div>`;
    case 'history':
      return `<h1 class="title">History</h1><div class="card coming">Your expenses, grouped by day, arrive in <b>Phase 2</b>.</div>`;
    case 'house':
      return `<h1 class="title">House</h1><p class="subtitle">Homeland house</p><div class="card coming">House totals, years and categories arrive in <b>Phase 3</b>.<br>Importing past data arrives in <b>Phase 4</b>.</div>`;
    case 'subs':
      return `<h1 class="title">Subscriptions</h1><div class="card coming">Subscriptions and automatic renewals arrive in <b>Phase 5</b>.</div>`;
    case 'settings': {
      const t = getThemeChoice();
      const seg = ['light', 'dark', 'auto'].map((v) =>
        `<button type="button" data-theme-choice="${v}" aria-pressed="${t === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('');
      return `
        <h1 class="title">Settings</h1>
        <div class="card" style="gap:6px"><div class="label">Connection</div><div id="sync" style="font-size:14px">${syncHTML()}</div></div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="section-title">Appearance</div>
          <div class="seg" role="group" aria-label="Theme">${seg}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="section-title">Money</div>
          <div class="list">
            <div class="list-row"><span class="grow">Main currency</span><span class="val">${esc(settings.mainCurrency)} $</span></div>
            <div class="list-row"><span class="grow">Riel rate</span><span class="val">${Number(settings.rielRate).toLocaleString('en-US')} ៛ = $1</span></div>
            <div class="list-row"><span class="grow">Monthly budget</span><span class="val">${money(settings.monthlyBudget)}</span></div>
          </div>
          <div class="muted" style="padding:0 4px">Editing these comes in Phase 6.</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div class="section-title">Account</div>
          <div class="list"><div class="list-row"><span class="grow">Signed in as</span><span class="val">${esc(user.email)}</span></div></div>
          <button class="btn btn-plain" type="button" id="signOut">Sign out</button>
        </div>`;
    }
  }
}

function renderApp() {
  const tab = currentTab();
  app.innerHTML = `
    <main class="screen">${screenHTML(tab)}</main>
    ${tab === 'home' ? `<button class="fab" type="button" aria-label="Add expense" id="fab">${icon('plus', '#0A0A0A', 28)}</button>` : ''}
    <nav class="tabbar">
      ${TABS.map((t) => `<a href="#${t.id}" ${t.id === tab ? 'aria-current="page"' : ''}>${icon(t.id)}${t.label}</a>`).join('')}
    </nav>`;

  if (tab === 'settings') {
    app.querySelectorAll('[data-theme-choice]').forEach((b) => {
      b.onclick = () => { setTheme(b.dataset.themeChoice); renderApp(); };
    });
    $('#signOut').onclick = () => signOut(auth);
  }
  const fab = $('#fab');
  if (fab) fab.onclick = () => alert('Adding expenses arrives in Phase 2.');
}

window.addEventListener('hashchange', () => { if (user) renderApp(); });

onAuthStateChanged(auth, (u) => {
  user = u;
  if (!u) { renderLogin(); return; }
  renderApp();
  loadUser().then(renderApp);
});
