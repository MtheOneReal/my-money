// My Money advisor — runs on the Mac mini every morning.
// Reads your My Money data, asks Claude (Claude Code) and Gemini (Gemini CLI) for tips at the same time,
// using the subscriptions you are already signed in to, and saves both sets of tips to your app.
//
// Needs, in this folder:  service-account.json  (Firebase service account key)
//                          .env  with  UID=<your Firebase user id>
// Run by hand:  node advisor.mjs        Try without saving:  node advisor.mjs --dry
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';

const HERE = dirname(fileURLToPath(import.meta.url));
const DRY = process.argv.includes('--dry');
const env = Object.fromEntries((existsSync(join(HERE, '.env')) ? readFileSync(join(HERE, '.env'), 'utf8') : '')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => [l.split('=')[0].trim(), l.slice(l.indexOf('=') + 1).trim()]));
const UID = env.UID || process.env.UID;
const TIPS_EACH = Number(env.TIPS_EACH || 8);
// Each advisor's best model (change in .env with CLAUDE_MODEL= / GEMINI_MODEL= if you want)
const CLAUDE_MODEL = env.CLAUDE_MODEL || 'opus';
const GEMINI_MODEL = env.GEMINI_MODEL || 'gemini-4-neon-high';
const HOME = process.env.HOME || '';
const PATH = `/opt/homebrew/bin:/usr/local/bin:${HOME}/.local/bin:${HOME}/.npm-global/bin:${process.env.PATH || ''}`;
if (!UID) { console.error('Missing UID in .env'); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(readFileSync(join(HERE, 'service-account.json'), 'utf8'))) });
const db = admin.firestore();
db.settings({ preferRest: true });
const user = db.collection('users').doc(UID);
const day = (d) => d.toISOString().slice(0, 10);
// Shared playbook: both advisors read the same skill, so the comparison stays fair
const SKILL = existsSync(join(HERE, 'skill.md')) ? readFileSync(join(HERE, 'skill.md'), 'utf8') : '';
const toDate = (t) => (t && t.toDate ? t.toDate() : t ? new Date(t) : null);

async function gather() {
  const [uSnap, cSnap, eSnap, sSnap, tSnap, nSnap] = await Promise.all([
    user.get(), user.collection('categories').get(),
    user.collection('expenses').where('date', '>=', admin.firestore.Timestamp.fromDate(new Date(Date.now() - 100 * 864e5))).get(),
    user.collection('subscriptions').get(),
    user.collection('tips').orderBy('createdAt', 'desc').limit(60).get(),
    user.collection('advisorNotes').orderBy('createdAt', 'asc').limit(150).get()
  ]);
  const settings = (uSnap.data() || {}).settings || {};
  const start = Math.min(28, Math.max(1, Number(settings.monthStart) || 1));
  const cats = Object.fromEntries(cSnap.docs.map((d) => [d.id, d.data()]));
  const catName = (id) => (cats[id] && cats[id].name) || id || 'Unknown';
  const payMonth = (d) => { const x = new Date(d); if (x.getDate() < start) x.setMonth(x.getMonth() - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
  const months = {}; const recent = [];
  for (const d of eSnap.docs) {
    const e = d.data(); const dt = toDate(e.date); if (!dt) continue;
    const pm = payMonth(dt); const usd = Number(e.amountUSD ?? e.amount) || 0;
    const m = months[pm] || (months[pm] = { spent: 0, income: 0, byBook: {}, byCategory: {}, creditCard: 0 });
    if (e.type === 'income') { m.income += usd; continue; }
    const book = e.book || 'personal';
    m.spent += usd; m.byBook[book] = (m.byBook[book] || 0) + usd;
    const key = `${book} / ${catName(e.categoryId)}`; m.byCategory[key] = (m.byCategory[key] || 0) + usd;
    if (e.paidWith === 'card') m.creditCard += usd;
    if (Date.now() - dt < 45 * 864e5) recent.push({ date: day(dt), usd, book, category: catName(e.categoryId), note: e.note || '', paidWith: e.paidWith || '', from: e.from || undefined });
  }
  const regular = sSnap.docs.map((d) => d.data()).map((s) => ({ name: s.name, kind: s.kind || 'subscription', amount: s.amount, currency: s.currency || 'USD', cycle: s.cycle || 'monthly', status: s.status || 'active', billedThrough: s.via || null, book: s.book || 'personal', loanLeft: s.loanLeft || undefined }));
  const pastTips = tSnap.docs.map((d) => d.data()).filter((t) => t.text).map((t) => ({ by: t.by, text: t.text, rating: t.rating === 1 ? 'helpful' : t.rating === -1 ? 'not helpful' : 'not rated' }));
  const data = { today: day(new Date()), payMonthStartsOnDay: start, monthlyBudgetUSD: Number(settings.monthlyBudget) || null, categoryBudgetsUSD: settings.catBudgets || null, goals: settings.goals || null, whatWeKnowAboutHim: nSnap.docs.map((d) => d.data().text).filter(Boolean), payMonths: months, regularPayments: regular, recentExpenses: recent.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 150), pastTips };
  return JSON.parse(JSON.stringify(data, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
}

// Both advisors get exactly the same instructions and data, so the comparison is fair.
function prompt(data, by) {
  const mine = data.pastTips.filter((t) => t.by === by);
  return `${SKILL}

---
Today you are writing his daily tips. His data (USD; pay months start on day ${data.payMonthStartsOnDay}):
${JSON.stringify({ ...data, pastTips: mine })}

Write ${TIPS_EACH} tips. Mix: about half on spending, a quarter on saving (his goals in \`goals\`, emergency fund, monthly target), a quarter on investing basics or growing his money (beginner level unless \`goals\` says otherwise).
- Each tip is 1–2 short sentences, specific to HIS numbers (name the category, amount, goal or payment).
- pastTips are your own earlier tips with his ratings: do more of what he rated helpful, avoid what he rated not helpful, never repeat one.
Give every tip in English AND in natural, everyday Khmer (the same advice, not a word-for-word translation; keep numbers and $ amounts).
Reply with ONLY a JSON array of ${TIPS_EACH} objects like {"en": "...", "km": "..."}, nothing else.`;
}

function ask(cmd, args, text, promptAsEnv) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: { ...process.env, PATH, AGY_MODEL: GEMINI_MODEL, ...(promptAsEnv ? { [promptAsEnv]: text } : {}) } });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error(`${cmd} timed out`)); }, 10 * 60 * 1000);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`${cmd} exited ${code}: ${err.slice(0, 400)}`));
      out = out.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, '').replace(/\r/g, ''); // drop terminal colour codes
      // take the last JSON list in the reply: objects {en, km} (or plain English strings)
      const end = out.lastIndexOf(']');
      const ok = (t) => typeof t === 'string' && t.trim().length > 10 && t.trim().length < 600;
      for (let i = out.lastIndexOf('[', end); i >= 0; i = out.lastIndexOf('[', i - 1)) {
        try {
          const arr = JSON.parse(out.slice(i, end + 1));
          if (!Array.isArray(arr) || !arr.length) continue;
          const tips = arr.map((t) => (typeof t === 'string' ? { en: t } : t && typeof t === 'object' ? { en: t.en, km: t.km } : null))
            .filter((t) => t && ok(t.en)).map((t) => ({ en: t.en.trim(), km: ok(t.km) ? t.km.trim() : null }));
          if (tips.length) return resolve(tips);
        } catch (e) { /* keep looking */ }
      }
      reject(new Error(`${cmd} gave no tip list: ${out.slice(-300)}`));
    });
    p.stdin.end(promptAsEnv ? '' : text);
  });
}

const ADVISORS = [
  { by: 'claude', cmd: 'claude', args: () => ['--model', CLAUDE_MODEL, '-p', '--output-format', 'text'] },
  // Gemini CLI was retired in 2026; Gemini now runs through Antigravity CLI (agy). `script` gives it a terminal so print mode doesn't hang.
  // expect gives agy its own terminal even when run by the morning schedule (no window), so print mode doesn't hang
  { by: 'gemini', cmd: '/usr/bin/expect', args: () => ['-c', 'set timeout 540; log_user 1; spawn -noecho agy --model $env(AGY_MODEL) -p $env(AGY_PROMPT); expect eof'], promptAsEnv: 'AGY_PROMPT' }
];

const data = await gather();
const batch = new Date().toISOString();
// Ask both at the same time
const results = await Promise.allSettled(ADVISORS.map((a) => { const t = prompt(data, a.by); return ask(a.cmd, a.args(t), t, a.promptAsEnv); }));
let saved = 0;
for (let i = 0; i < ADVISORS.length; i++) {
  const a = ADVISORS[i]; const r = results[i];
  if (r.status !== 'fulfilled') { console.error(`${a.by}: ${r.reason && r.reason.message}`); continue; }
  console.log(`${a.by}: ${r.value.length} tips`);
  if (DRY) { r.value.forEach((t) => console.log('  - ' + t.en + (t.km ? '\n    ' + t.km : ''))); continue; }
  const b = db.batch();
  r.value.forEach((t, j) => b.set(user.collection('tips').doc(), { by: a.by, text: t.en, ...(t.km ? { textKm: t.km } : {}), batch, createdAt: admin.firestore.Timestamp.fromMillis(Date.now() - j * 1000) }));
  await b.commit(); saved += r.value.length;
}
console.log(`${new Date().toLocaleString()}: saved ${saved} tips`);
// Morning message on Telegram: each advisor's first two tips, from its own bot
const TG = { claude: env.TG_CLAUDE_TOKEN || '', gemini: env.TG_GEMINI_TOKEN || '' };
const tgSet = (((await user.get()).data() || {}).settings || {}).telegram || {};
if (!DRY && tgSet.chatId) {
  for (let i = 0; i < ADVISORS.length; i++) {
    const a = ADVISORS[i], r = results[i];
    if (!TG[a.by] || r.status !== 'fulfilled' || !r.value.length) continue;
    const km = tgSet.lang === 'km';
    const lines = r.value.slice(0, 2).map((t, j) => `${j + 1}. ${km && t.km ? t.km : t.en}`).join('\n\n');
    const text = `${km ? '☀️ គន្លឹះលុយថ្ងៃនេះ' : '☀️ Today\'s money tips'}\n\n${lines}\n\n${km ? 'សួរខ្ញុំបានគ្រប់ពេល។' : 'Reply here to ask me anything.'}`;
    await fetch(`https://api.telegram.org/bot${TG[a.by]}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: tgSet.chatId, text }) })
      .then((x) => x.json()).then((j) => { if (!j.ok) console.error(`${a.by} telegram: ${j.description}`); }).catch((e) => console.error(`${a.by} telegram: ${e.message}`));
  }
}
process.exit(0);
