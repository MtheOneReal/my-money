// My Money advisor chat — always running on the Mac mini.
// Watches for questions you type in the app's Money tips chat, asks Claude (Claude Code) or Gemini (Antigravity CLI)
// with your latest money data and the conversation so far, and writes the answer back to the app.
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';

const HERE = dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries((existsSync(join(HERE, '.env')) ? readFileSync(join(HERE, '.env'), 'utf8') : '')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => [l.split('=')[0].trim(), l.slice(l.indexOf('=') + 1).trim()]));
const UID = env.UID || process.env.UID;
const HOME = process.env.HOME || '';
const PATH = `/opt/homebrew/bin:/usr/local/bin:${HOME}/.local/bin:${HOME}/.npm-global/bin:${process.env.PATH || ''}`;
if (!UID) { console.error('Missing UID in .env'); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(readFileSync(join(HERE, 'service-account.json'), 'utf8'))) });
const db = admin.firestore();
const user = db.collection('users').doc(UID);
const day = (d) => d.toISOString().slice(0, 10);
const toDate = (t) => (t && t.toDate ? t.toDate() : t ? new Date(t) : null);

async function gather() {
  const [uSnap, cSnap, eSnap, sSnap, tSnap] = await Promise.all([
    user.get(), user.collection('categories').get(),
    user.collection('expenses').where('date', '>=', admin.firestore.Timestamp.fromDate(new Date(Date.now() - 100 * 864e5))).get(),
    user.collection('subscriptions').get(),
    user.collection('tips').orderBy('createdAt', 'desc').limit(60).get()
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
  const data = { today: day(new Date()), payMonthStartsOnDay: start, monthlyBudgetUSD: Number(settings.monthlyBudget) || null, categoryBudgetsUSD: settings.catBudgets || null, payMonths: months, regularPayments: regular, recentExpenses: recent.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 150), pastTips };
  return JSON.parse(JSON.stringify(data, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
}


// Money data changes slowly; reuse it for 10 minutes so replies come faster
let cache = { at: 0, data: null };
async function moneyData() {
  if (!cache.data || Date.now() - cache.at > 10 * 60 * 1000) cache = { at: Date.now(), data: await gather() };
  return cache.data;
}

const NAMES = { claude: 'Claude', gemini: 'Gemini' };
function chatPrompt(by, data, history, question, lang, tip) {
  const { pastTips, ...money } = data;
  const myTips = pastTips.filter((t) => t.by === by).slice(0, 12);
  const convo = history.map((m) => `${m.role === 'user' ? 'Vibol' : NAMES[by]}: ${m.text}`).join('\n');
  return `You are ${NAMES[by]}, a careful, practical personal financial advisor chatting with Vibol inside his money app "My Money".
He lives in Cambodia (USD and Khmer riel). Books: "personal" (living costs), "house" (building/running his house), "business" (his share in a family business: he may put personal money in, never takes business money out for personal use).

His money data (USD; pay months start on day ${money.payMonthStartsOnDay}):
${JSON.stringify(money)}

Your recent tips to him (with his ratings): ${JSON.stringify(myTips)}

${tip ? `He opened this chat from one of your tips: "${tip}"\n\n` : ''}Conversation so far:
${convo || '(none)'}

Vibol: ${question}

Answer as ${NAMES[by]}. Be specific to his numbers, practical and kind. Keep it short: a few sentences, or a short list if steps help.
No investment product recommendations. If his data can't answer something, say so plainly.
Reply in ${lang === 'km' || /[\u1780-\u17FF]/.test(question) ? 'natural everyday Khmer (keep numbers and $ amounts)' : 'English'}. Reply with the answer text only.`;
}

const RUN = {
  claude: (text) => ['claude', ['-p', '--output-format', 'text'], { stdin: text }],
  // expect gives agy its own terminal even with no window, so print mode doesn't hang
  gemini: (text) => ['/usr/bin/expect', ['-c', 'set timeout 300; log_user 1; spawn -noecho agy -p $env(AGY_PROMPT); expect eof'], { env: { AGY_PROMPT: text } }]
};
function run(by, text) {
  const [cmd, args, opt] = RUN[by](text);
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: { ...process.env, PATH, ...(opt.env || {}) } });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error('timed out')); }, 5 * 60 * 1000);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      out = out.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, '').replace(/\r/g, '').trim();
      if (code !== 0 && !out) return reject(new Error(`exited ${code}: ${err.slice(0, 300)}`));
      resolve(out);
    });
    p.stdin.end(opt.stdin || '');
  });
}

const busy = new Set();
async function answer(by, ref) {
  if (busy.has(ref.id)) return;
  busy.add(ref.id);
  const col = user.collection('chats').doc(by).collection('messages');
  try {
    // claim it, so a second copy of this service never answers the same question
    const ok = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists || s.data().status !== 'pending') return false;
      tx.update(ref, { status: 'working', startedAt: admin.firestore.FieldValue.serverTimestamp() });
      return true;
    });
    if (!ok) return;
    const msg = (await ref.get()).data();
    const hist = (await col.orderBy('createdAt', 'desc').limit(21).get()).docs.map((d) => d.data()).reverse()
      .filter((m) => m.text && m.createdAt && (!msg.createdAt || m.createdAt.toMillis() < msg.createdAt.toMillis()));
    const reply = await run(by, chatPrompt(by, await moneyData(), hist.slice(-20), msg.text, msg.lang, msg.tip || (hist.find((m) => m.tip) || {}).tip));
    const b = db.batch();
    b.set(col.doc(), { role: 'assistant', text: reply || '(no answer)', createdAt: admin.firestore.FieldValue.serverTimestamp() });
    b.update(ref, { status: 'done' });
    await b.commit();
    console.log(`${new Date().toLocaleString()} ${by}: answered`);
  } catch (e) {
    console.error(`${new Date().toLocaleString()} ${by}: ${e.message}`);
    await ref.update({ status: 'error', error: String(e.message).slice(0, 200) }).catch(() => {});
  } finally { busy.delete(ref.id); }
}

for (const by of ['claude', 'gemini']) {
  user.collection('chats').doc(by).collection('messages').where('status', '==', 'pending').onSnapshot(
    (snap) => snap.docs.forEach((d) => answer(by, d.ref)),
    (e) => { console.error(`${by} listener: ${e.message}`); process.exit(1); } // launchd restarts us
  );
}
console.log(`${new Date().toLocaleString()}: chat service listening`);
