// KING_BUDGET v3 - Josh + Aimee budget app. Data in TEST Supabase (budget_* tables, household-locked by RLS).
(() => {
const SB_URL = "https://cqetawiuvnwkmmcrluxj.supabase.co";
const SB_KEY = "sb_publishable_lpyZu3BGBfMRHRzEqLmqXw_VbxFAN5U";
const sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n, d = 0) => (n < 0 ? "-" : "") + "$" + Math.abs(+n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const money2 = n => money(n, Math.abs(n) % 1 ? 2 : 0);
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const parseD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const short = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const I = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  spend: '<path d="M4 7h16v12H4z"/><path d="M4 11h16"/><path d="M8 15h3"/>',
  bills: '<path d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z"/><path d="M10 8h4M10 12h4"/>',
  money: '<path d="M4 18V9M10 18V5M16 18v-7M22 18H2"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  up: '<path d="M5 12l5 5L20 7"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  pay: '<path d="M12 3v18M16 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H8"/>',
  cart: '<path d="M3 4h2l2 12h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
  car: '<path d="M5 16l1.5-5h11L19 16"/><rect x="3" y="16" width="18" height="3" rx="1"/><circle cx="7.5" cy="19.5" r=".5"/><circle cx="16.5" cy="19.5" r=".5"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v6M7 7h4M17 3c-2 2-2 6 0 8v10"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  plane: '<path d="M2 14l20-8-6 14-3-6z"/>', dot: '<circle cx="12" cy="12" r="3"/>',
  bank: '<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H14"/>',
  house: '<path d="M3 11l9-7 9 7"/><path d="M6 10v10h12V10"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k] || I.dot}</svg>`;
const CAT_IC = { Groceries: "cart", Gas: "car", "Eating out": "food", "Fun money": "star", Shopping: "bag", Entertainment: "play", Travel: "plane" };
const TABS = [["home", "Home"], ["spend", "Spending"], ["bills", "Bills"], ["money", "Money"], ["set", "Setup"]];

let S = { tab: "home", month: new Date(new Date().getFullYear(), new Date().getMonth(), 1), me: null, member: null, hh: null,
  people: [], accounts: [], holdings: [], bills: [], cats: [], tx: [], goals: [], members: [] };

/* ---------- auth ---------- */
// KING_BUDGET v3: invite links (?invite=TOKEN). The token is the home code, so nobody types one,
// and invited people get an account without a confirm-your-email step (edge function budget-signup).
let INVITE = null;
try { const q = new URLSearchParams(location.search).get("invite");
  if (q && /^[a-z0-9]{20}$/.test(q)) { localStorage.setItem("budgetInvite", q); history.replaceState(null, "", location.pathname + location.hash); }
  INVITE = localStorage.getItem("budgetInvite"); } catch (e) {}
const dropInvite = () => { INVITE = null; try { localStorage.removeItem("budgetInvite"); } catch (e) {} };
function showAuth(step, info) {
  $("#boot").hidden = true; $("#app").hidden = true; $("#auth").hidden = false;
  $("#authForm").hidden = step !== "login"; $("#joinForm").hidden = step !== "join"; $("#inviteForm").hidden = step !== "invite";
  $("#authTitle").textContent = step === "join" ? "Join your home" : step === "invite" ? "You're invited" : "Sign in";
  $("#authSub").textContent = step === "join" ? "Enter the home code once. After that it opens straight to your budget."
    : step === "invite" ? "Make an account and you're in. Your home is already linked to this invite." : "Your home budget, together.";
  $("#authHint").hidden = !!INVITE;
  if (step === "invite" && info?.name && !$("#iname").value) $("#iname").value = info.name;
}
$("#authForm").onsubmit = async e => {
  e.preventDefault(); const m = $("#authMsg"); m.className = "msg"; m.textContent = "One sec...";
  const r = await sb.auth.signInWithPassword({ email: $("#em").value.trim(), password: $("#pw").value });
  if (r.error) { m.className = "msg err"; m.textContent = /invalid/i.test(r.error.message) ? "That email and password don't match." : r.error.message; return; }
  m.textContent = ""; start();
};
$("#inviteForm").onsubmit = async e => {
  e.preventDefault(); const m = $("#inviteMsg"); m.className = "msg"; m.textContent = "Setting up your account...";
  const email = $("#iem").value.trim(), password = $("#ipw").value, name = $("#iname").value.trim();
  let res = {};
  try { const r = await fetch(SB_URL + "/functions/v1/budget-signup", { method: "POST", headers: { "Content-Type": "application/json", apikey: SB_KEY },
    body: JSON.stringify({ token: INVITE, email, password, name }) }); res = await r.json(); } catch (x) { res = { error: "Couldn't reach the server. Try again." }; }
  if (res.error === "exists") { $("#em").value = email; showAuth("login"); $("#authMsg").textContent = "You already have an account with that email. Sign in and you'll join your home."; return; }
  if (!res.ok) { m.className = "msg err"; m.textContent = res.error || "Something went wrong."; return; }
  dropInvite();
  const s2 = await sb.auth.signInWithPassword({ email, password });
  if (s2.error) { m.className = "msg err"; m.textContent = s2.error.message; return; }
  start();
};
$("#inviteHave").onclick = () => showAuth("login");
$("#joinForm").onsubmit = async e => {
  e.preventDefault(); const m = $("#joinMsg"); m.className = "msg"; m.textContent = "Joining...";
  const { error } = await sb.rpc("budget_join", { p_code: $("#jc").value, p_name: $("#jn").value.trim() });
  if (error) { m.className = "msg err"; m.textContent = error.message.includes("match") ? "That code doesn't match. Check it and try again." : error.message; return; }
  start();
};
$("#joinOut").onclick = async () => { await sb.auth.signOut(); showAuth("login"); };

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    if (INVITE) { const { data } = await sb.rpc("budget_invite_info", { p_token: INVITE });
      if (data?.ok) return showAuth("invite", data); dropInvite(); }
    return showAuth("login");
  }
  S.me = session.user;
  let { data: mem } = await sb.from("budget_members").select("*").eq("user_id", S.me.id).maybeSingle();
  if (!mem && INVITE) { const { error } = await sb.rpc("budget_accept_invite", { p_token: INVITE, p_name: S.me.user_metadata?.budget_name || "" });
    dropInvite(); if (!error) ({ data: mem } = await sb.from("budget_members").select("*").eq("user_id", S.me.id).maybeSingle()); }
  if (!mem) return showAuth("join");
  S.member = mem;
  await load();
  $("#boot").hidden = true; $("#auth").hidden = true; $("#app").hidden = false;
  const h = location.hash.slice(1); if (TABS.some(t => t[0] === h)) S.tab = h;
  render();
  refreshPrices();
}

/* ---------- data ---------- */
async function load() {
  const q = (t, o = "sort") => sb.from(t).select("*").order(o);
  const m0 = new Date(S.month.getFullYear(), S.month.getMonth() - 1, 1), m1 = new Date(S.month.getFullYear(), S.month.getMonth() + 1, 1);
  const r = await Promise.all([
    sb.from("budget_households").select("*").maybeSingle(), q("budget_people"), q("budget_accounts"), sb.from("budget_holdings").select("*"),
    q("budget_bills"), q("budget_categories"), q("budget_goals"), sb.from("budget_members").select("user_id,display_name"),
    sb.from("budget_tx").select("*").gte("day", ymd(m0)).lt("day", ymd(m1)).order("day", { ascending: false }).order("created_at", { ascending: false })
  ]);
  const bad = r.find(x => x.error); if (bad) toast("Couldn't load: " + bad.error.message);
  [S.hh, S.people, S.accounts, S.holdings, S.bills, S.cats, S.goals, S.members, S.tx] = r.map(x => x.data || []);
}
async function save(table, row) {
  const { id, ...rest } = row;
  const r = id ? await sb.from(table).update(rest).eq("id", id) : await sb.from(table).insert(rest);
  if (r.error) { toast("Couldn't save: " + r.error.message); return false; }
  await load(); render(); return true;
}
async function del(table, id) {
  const r = await sb.from(table).delete().eq("id", id);
  if (r.error) { toast("Couldn't delete: " + r.error.message); return false; }
  await load(); render(); return true;
}
// KING_BUDGET v2: every holding (stocks, ETFs, crypto) gets a fresh price each time the app opens or comes back.
async function refreshPrices() {
  const hs = S.holdings.filter(h => h.symbol && h.kind !== "other"); if (!hs.length) return;
  const syms = [...new Map(hs.map(h => [h.symbol.toUpperCase(), { symbol: h.symbol, kind: h.kind }])).values()];
  let prices = {};
  try { const { data, error } = await sb.functions.invoke("budget-prices", { body: { symbols: syms } }); if (!error && data) prices = data.prices || {}; } catch (e) {}
  const now = new Date().toISOString(); let changed = false;
  hs.forEach(h => { const p = +prices[h.symbol.toUpperCase()];
    if (p > 0) { h.price = p; h.price_at = now; changed = true; sb.from("budget_holdings").update({ price: p, price_at: now }).eq("id", h.id).then(() => {}); } });
  S.pricesAt = changed ? now : S.pricesAt;
  if (changed && (S.tab === "money")) render();
}

/* ---------- math ---------- */
const checkAmt = p => (+p.pay_amount || 0) + (+p.tips_per_check || 0);
function paydays(p, from, to) { // [from, to)
  if (!p.pay_anchor) return [];
  const a = parseD(p.pay_anchor), step = (p.pay_days || 14) * 864e5, out = [];
  let k = Math.ceil((from - a) / step), d = new Date(a.getTime() + k * step);
  while (d < to) { if (d >= from) out.push(new Date(d.getFullYear(), d.getMonth(), d.getDate())); d = new Date(d.getTime() + step); }
  return out;
}
const billMonthly = b => !b.active ? 0 : b.freq === "yearly" ? (+b.amount || 0) / 12 : (+b.amount || 0);
function billDates(b, from, to) {
  if (!b.active || !b.due_day) return [];
  const out = [];
  for (let d = new Date(from.getFullYear(), from.getMonth(), 1); d < to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    if (b.freq === "yearly" && d.getMonth() + 1 !== b.due_month) continue;
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const due = new Date(d.getFullYear(), d.getMonth(), Math.min(b.due_day, last));
    if (due >= from && due < to) out.push(due);
  }
  return out;
}
function monthMath(m = S.month) {
  const from = new Date(m.getFullYear(), m.getMonth(), 1), to = new Date(m.getFullYear(), m.getMonth() + 1, 1);
  const days = Math.round((to - from) / 864e5), today = new Date(), isNow = today >= from && today < to;
  const dayN = isNow ? today.getDate() : today < from ? 0 : days, pace = dayN / days;
  const checks = S.people.map(p => ({ p, dates: paydays(p, from, to) }));
  const payIncome = checks.reduce((s, c) => s + c.dates.length * checkAmt(c.p), 0);
  const inMonth = S.tx.filter(t => { const d = parseD(t.day); return d >= from && d < to; });
  const extraIncome = inMonth.filter(t => t.kind === "income").reduce((s, t) => s + +t.amount, 0);
  const income = payIncome + extraIncome;
  const tithe = income * ((S.hh?.tithe_pct ?? 10) / 100);
  const bills = S.bills.reduce((s, b) => s + billMonthly(b), 0);
  const spends = inMonth.filter(t => t.kind === "spend");
  const spent = spends.reduce((s, t) => s + +t.amount, 0);
  const byCat = {}; spends.forEach(t => byCat[t.category || "Other"] = (byCat[t.category || "Other"] || 0) + +t.amount);
  const planned = S.cats.reduce((s, c) => s + (+c.monthly_limit || 0), 0);
  const left = income - tithe - bills - spent;
  const willSave = income - tithe - bills - Math.max(planned, spent);
  const budgetNow = planned * pace;
  const state = spent <= budgetNow * 1.05 + 1 ? "on" : spent <= budgetNow * 1.25 ? "close" : "off";
  return { from, to, days, dayN, pace, isNow, checks, payIncome, extraIncome, income, tithe, bills, spent, byCat, planned, left, willSave, state, spends };
}

/* ---------- render ---------- */
function render() {
  const tabs = TABS.map(([k, n]) => `<button class="tab${S.tab === k ? " on" : ""}" data-tab="${k}" type="button">${svg(k)}<span>${n}</span></button>`).join("");
  $("#tabs").innerHTML = tabs; $("#bar").innerHTML = tabs;
  $("#view").innerHTML = ({ home, spend, bills, money: moneyView, set: setup })[S.tab]();
  if (history.replaceState) history.replaceState(null, "", "#" + S.tab);
  requestAnimationFrame(() => document.querySelectorAll(".meter b[data-w]").forEach(b => b.style.width = b.dataset.w));
}
const monthNav = () => `<div class="month"><button class="icon" data-act="mprev" type="button" aria-label="Previous month">${svg("left")}</button><b>${MONTHS[S.month.getMonth()]} ${S.month.getFullYear()}</b><button class="icon" data-act="mnext" type="button" aria-label="Next month">${svg("right")}</button></div>`;
const meter = (v, max, pace) => { const pct = max > 0 ? Math.min(100, v / max * 100) : 0;
  return `<div class="meter"><b class="${max > 0 && v > max ? "over" : ""}" style="width:0" data-w="${pct.toFixed(1)}%"></b>${pace != null && max > 0 ? `<span class="pace" style="left:${(pace * 100).toFixed(1)}%"></span>` : ""}</div>`; };

function home() {
  const M = monthMath(), st = { on: ["On track", "up"], close: ["Close to the line", "warn"], off: ["Over pace", "dn"] }[M.state];
  const now = new Date(), in14 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 15), today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const up = [];
  S.bills.forEach(b => billDates(b, today0, in14).forEach(d => up.push({ d, t: "bill", b })));
  S.people.forEach(p => paydays(p, today0, in14).forEach(d => up.push({ d, t: "pay", p })));
  up.sort((a, b) => a.d - b.d);
  const cats = S.cats.map(c => ({ c, v: M.byCat[c.name] || 0 }));
  const habits = [];
  cats.forEach(({ c, v }) => { if (!c.monthly_limit) return; const lim = +c.monthly_limit, exp = lim * M.pace;
    if (v > lim) habits.push(["dn", "warn", `${c.name} is over its ${money(lim)} limit by ${money(v - lim)}.`]);
    else if (M.dayN > 3 && v > exp * 1.15) habits.push(["warn", "warn", `${c.name} is running ahead: ${money(v)} spent, ${money(exp)} would be on pace.`]);
    else if (M.dayN > 3) habits.push(["up", "up", `${c.name} is under pace: ${money(v)} of ${money(lim)}.`]); });
  const wk = new Date(today0.getTime() - 6 * 864e5), wkTx = S.tx.filter(t => t.kind === "spend" && parseD(t.day) >= wk);
  const wkSum = wkTx.reduce((s, t) => s + +t.amount, 0), wkBudget = M.planned * 7 / M.days;
  const wkTop = Object.entries(wkTx.reduce((o, t) => (o[t.category || "Other"] = (o[t.category || "Other"] || 0) + +t.amount, o), {})).sort((a, b) => b[1] - a[1])[0];
  const habitHtml = habits.length ? habits.sort((a, b) => ["dn", "warn", "up"].indexOf(a[0]) - ["dn", "warn", "up"].indexOf(b[0])).slice(0, 5)
    .map(([cl, ic, t]) => `<div class="habit"><span class="${cl}">${svg(ic)}</span><span>${esc(t)}</span></div>`).join("") : `<p class="empty">Add a few purchases and this fills in with what you're doing well and what to watch.</p>`;
  return `
  <div class="pagehead"><div><h1>${M.isNow ? "This month" : MONTHS[S.month.getMonth()]}</h1><p>${M.isNow ? `Day ${M.dayN} of ${M.days}` : ""}</p></div>${monthNav()}</div>
  <div class="grid">
    <section class="card c12"><div class="hero">
      <div><span class="status ${st[1]}"><i></i>${st[0]}</span>
        <div class="big serif">${money(M.left)}</div>
        <p class="sub">left this month after tithing, bills and what you've spent so far. If you stay inside your limits you'll have about <b class="num">${money(M.willSave)}</b> to save and invest.</p></div>
      <div class="flow">
        <div class="flowrow"><span>Coming in (${M.checks.reduce((s, c) => s + c.dates.length, 0)} paychecks${M.extraIncome ? " + extra" : ""})</span><span class="num">${money(M.income)}</span></div>
        <div class="flowrow"><span>Tithing ${S.hh?.tithe_pct ?? 10}%</span><span class="num">-${money(M.tithe)}</span></div>
        <div class="flowrow"><span>Bills</span><span class="num">-${money(M.bills)}</span></div>
        <div class="flowrow"><span>Spent so far</span><span class="num">-${money(M.spent)}</span></div>
        <div class="flowrow"><span>Left</span><span class="num">${money(M.left)}</span></div>
      </div></div></section>
    <section class="card c7"><h2>Spending limits <button class="link" data-tab="set" type="button">Edit</button></h2>
      ${cats.filter(x => x.c.monthly_limit || x.v).map(({ c, v }) => `<div class="cat"><div class="top"><b>${esc(c.name)}${c.estimate ? '<span class="tag">estimate</span>' : ""}</b><span class="num">${money(v)}${c.monthly_limit ? " of " + money(c.monthly_limit) : ""}</span></div>${meter(v, +c.monthly_limit || 0, M.isNow ? M.pace : null)}</div>`).join("")}
      <p class="mut" style="font-size:14px;margin:12px 0 0">The thin line is where you'd be if you spread the limit evenly over the month.</p></section>
    <section class="card c5"><h2>Next two weeks</h2><div class="list">
      ${up.length ? up.slice(0, 9).map(u => u.t === "pay" ? `<div class="item"><span class="ic up">${svg("pay")}</span><span class="main"><b>${esc(u.p.name)} gets paid</b><small>${short(u.d)}</small></span><span class="amt num up">+${money(checkAmt(u.p))}</span></div>`
        : `<button class="item" data-edit="bill" data-id="${u.b.id}" type="button"><span class="ic">${svg("bills")}</span><span class="main"><b>${esc(u.b.name)}</b><small>${short(u.d)} · ${esc(u.b.payer || "")}${u.b.autopay ? " · autopay" : ""}</small></span><span class="amt num">${money2(u.b.amount)}</span></button>`).join("") : '<p class="empty">Nothing due in the next two weeks.</p>'}
    </div></section>
    <section class="card c6"><h2>How you're doing</h2><div class="habits">${habitHtml}</div></section>
    <section class="card c6"><h2>Last 7 days</h2>
      <div class="kv"><span class="mut">Spent</span><b class="num">${money(wkSum)}</b></div>
      <div class="kv"><span class="mut">Weekly share of your limits</span><b class="num">${money(wkBudget)}</b></div>
      <div class="kv"><span class="mut">Biggest category</span><b>${wkTop ? esc(wkTop[0]) + " · " + money(wkTop[1]) : "None yet"}</b></div>
      ${meter(wkSum, wkBudget)}
    </section>
    <section class="card c12"><h2>Paycheck plan</h2>${payPlan()}</section>
  </div>`;
}
function payPlan() {
  const now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return `<div class="grid">${S.people.map(p => {
    const next = paydays(p, t0, new Date(t0.getTime() + 15 * 864e5))[0]; if (!next) return "";
    const after = new Date(next.getTime() + (p.pay_days || 14) * 864e5), amt = checkAmt(p);
    const due = S.bills.filter(b => (b.payer === p.name) || (b.payer === "Joint" && p.sort === 0)).reduce((s, b) => s + billDates(b, next, after).reduce(x => x + +b.amount, 0), 0);
    const tithe = amt * ((S.hh?.tithe_pct ?? 10) / 100), fun = 50, rest = Math.max(0, amt - tithe - due - fun);
    return `<div class="c6"><div class="kv"><b>${esc(p.name)} · ${short(next)}</b><b class="num">${money(amt)}</b></div>
      <div class="flowrow"><span>Tithing</span><span class="num">${money(tithe)}</span></div>
      <div class="flowrow"><span>Bills due before the next check</span><span class="num">${money(due)}</span></div>
      <div class="flowrow"><span>Free money</span><span class="num">${money(fun)}</span></div>
      <div class="flowrow"><span>To savings (about ${money(rest * .2)} of it to investing)</span><span class="num">${money(rest)}</span></div></div>`;
  }).join("")}</div><p class="mut" style="font-size:14px;margin:10px 0 0">Follows your order: tithing first, bills, a little free money, then the rest to the Robinhood pool with about 20% invested.</p>`;
}

function spend() {
  const M = monthMath(); const f = S.filter || "";
  const list = M.spends.concat(S.tx.filter(t => t.kind === "income" && parseD(t.day) >= M.from && parseD(t.day) < M.to)).filter(t => !f || t.category === f).sort((a, b) => b.day.localeCompare(a.day));
  let last = "", rows = "";
  list.forEach(t => { if (t.day !== last) { last = t.day; rows += `<div class="day">${parseD(t.day).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</div>`; }
    rows += `<button class="item" data-edit="tx" data-id="${t.id}" type="button"><span class="ic ${t.kind === "income" ? "up" : ""}">${svg(t.kind === "income" ? "pay" : CAT_IC[t.category] || "dot")}</span><span class="main"><b>${esc(t.note || t.category || "Spending")}</b><small>${esc(t.kind === "income" ? "Extra income" : t.category || "")}${t.who ? " · " + esc(t.who) : ""}</small></span><span class="amt num ${t.kind === "income" ? "up" : ""}">${t.kind === "income" ? "+" : ""}${money2(t.amount)}</span></button>`; });
  return `<div class="pagehead"><div><h1>Spending</h1><p>${money(M.spent)} spent in ${MONTHS[S.month.getMonth()]}</p></div>${monthNav()}</div>
  <div class="card"><div class="chips" style="margin-bottom:8px"><button class="chip${!f ? " on" : ""}" data-filter="" type="button">All</button>${S.cats.map(c => `<button class="chip${f === c.name ? " on" : ""}" data-filter="${esc(c.name)}" type="button">${esc(c.name)}</button>`).join("")}</div>
  <div class="list">${rows || `<p class="empty">Nothing here yet. Tap Add spending each time you buy something; it takes five seconds.</p>`}</div></div>`;
}

function bills() {
  const mo = S.bills.filter(b => b.freq === "monthly"), yr = S.bills.filter(b => b.freq === "yearly");
  const tot = S.bills.reduce((s, b) => s + billMonthly(b), 0);
  const row = b => `<button class="item" data-edit="bill" data-id="${b.id}" type="button"><span class="ic">${svg(/insurance/i.test(b.name) ? "car" : /rent/i.test(b.name) ? "house" : "bills")}</span><span class="main"><b>${esc(b.name)}${b.estimate ? '<span class="tag">estimate</span>' : ""}${!b.active ? '<span class="tag">paused</span>' : ""}</b><small>${b.due_day ? (b.freq === "yearly" ? MONTHS[(b.due_month || 1) - 1] + " " + b.due_day : "Due the " + ord(b.due_day)) : "Due date not set"} · ${esc(b.payer || "")}${b.account ? " · " + esc(b.account) : ""}${b.autopay ? " · autopay" : ""}</small></span><span class="amt num">${money2(b.amount)}${b.freq === "yearly" ? "/yr" : ""}</span></button>`;
  return `<div class="pagehead"><div><h1>Bills</h1><p>${money(tot)} a month, with yearly bills set aside a little each month</p></div><button class="btn" data-new="bill" type="button">${svg("plus")}Add bill</button></div>
  <div class="grid">${realCard()}<section class="card c7"><h2>Every month</h2><div class="list">${mo.map(row).join("")}</div></section>
  <section class="card c5"><h2>Once a year</h2><div class="list">${yr.map(row).join("") || '<p class="empty">None.</p>'}</div>
  <p class="mut" style="font-size:14px">Set aside ${money(yr.reduce((s, b) => s + (+b.amount || 0), 0) / 12)} a month so these never surprise you.</p></section></div>`;
}
// KING_BUDGET v2: estimates (Aimee's bills, both car insurances) get typed in right here.
function realCard() {
  const est = S.bills.filter(b => b.estimate && b.active); if (!est.length && !S.realDone) return "";
  return `<section class="card c12 real"><h2>Enter real amounts</h2>
    <p class="mut" style="margin:-6px 0 12px">These are guesses for now. Type the real monthly amount and tap Save; Aimee can split hers into separate bills with Add Aimee's bill.</p>
    <div class="list">${est.map(b => `<div class="realrow"><span class="ic">${svg(/insurance/i.test(b.name) ? "car" : "bills")}</span>
      <label class="main" for="real_${b.id}"><b>${esc(b.name)}</b><small>Guess: ${money2(b.amount)} a month</small></label>
      <input id="real_${b.id}" class="realin" inputmode="decimal" placeholder="${esc(b.amount)}" aria-label="Real amount for ${esc(b.name)}">
      <button class="btn ink" data-real="${b.id}" type="button">Save</button></div>`).join("") || '<p class="empty">All real now. Nice.</p>'}</div>
    <button class="btn" data-new="aimeebill" type="button" style="margin-top:12px">${svg("plus")}Add Aimee's bill</button></section>`;
}
async function saveReal(id) {
  const v = parseFloat(($("#real_" + id)?.value || "").replace(/[^0-9.]/g, ""));
  if (!(v >= 0) || isNaN(v)) return toast("Type the amount first");
  S.realDone = true;
  if (await save("budget_bills", { id, amount: v, estimate: false })) toast("Saved");
}
const ord = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");

function moneyView() {
  const hv = a => S.holdings.filter(h => h.account_id === a.id).reduce((s, h) => s + (+h.qty || 0) * (+h.price || 0), 0);
  const val = a => (a.kind === "investing" || a.kind === "crypto") ? hv(a) + (+a.balance || 0) : +a.balance || 0;
  const total = S.accounts.reduce((s, a) => s + val(a), 0);
  const ic = { checking: "bank", savings: "bank", investing: "money", crypto: "coin", credit: "card" };
  const acctRow = a => `<button class="item" data-edit="account" data-id="${a.id}" type="button"><span class="ic">${svg(ic[a.kind])}</span><span class="main"><b>${esc(a.name)} <span class="tag">${esc(a.owner || "")}</span></b><small>${esc(a.note || "")}</small></span><span class="amt num ${val(a) < 0 ? "dn" : ""}">${money(val(a))}</span></button>`;
  const cashCard = (k, n) => { const as = S.accounts.filter(a => a.kind === k); if (!as.length) return "";
    return `<section class="card c6"><h2>${n}<span class="num" style="letter-spacing:0">${money(as.reduce((s, a) => s + val(a), 0))}</span></h2><div class="list">${as.map(acctRow).join("")}</div></section>`; };
  const pd = n => money(n, n < 1 ? 4 : 2);
  const invCard = (k, n) => { const as = S.accounts.filter(a => a.kind === k);
    const hs = S.holdings.filter(h => as.some(a => a.id === h.account_id)).sort((x, y) => (+y.qty * +y.price) - (+x.qty * +x.price));
    const rows = hs.map(h => { const a = as.find(x => x.id === h.account_id);
      return `<button class="item" data-edit="holding" data-id="${h.id}" type="button"><span class="ic sym">${esc((h.symbol || "?").slice(0, 4))}</span><span class="main"><b>${esc(h.name || h.symbol)} <span class="tag">${esc(TYPE_LBL[h.kind] || h.kind)}</span></b><small>${(+h.qty).toLocaleString("en-US", { maximumFractionDigits: 6 })} at ${pd(+h.price || 0)} · ${esc(a ? a.name : "")} · added ${h.added_on ? short(parseD(h.added_on)) : "?"}</small></span><span class="amt num">${money((+h.qty || 0) * (+h.price || 0))}</span></button>`; }).join("");
    return `<section class="card c6"><h2>${n}<span class="num" style="letter-spacing:0">${money(as.reduce((s, a) => s + val(a), 0))}</span></h2>
      <div class="list">${rows || `<p class="empty">No ${n.toLowerCase()} yet.</p>`}</div>
      <button class="btn wide" data-newinv="${k}" type="button" style="margin-top:12px">${svg("plus")}Add ${k === "crypto" ? "crypto" : "investment"}</button></section>`; };
  const g = S.goals[0];
  return `<div class="pagehead"><div><h1>Money</h1><p>Everything you two have, in one place</p></div><button class="btn" data-new="account" type="button">${svg("plus")}Add account</button></div>
  <div class="grid"><section class="card c12"><h2>Net worth</h2><div class="nw serif">${money(total)}</div><p class="mut" style="margin:0">Stock and crypto prices update every time either of you opens the app${S.pricesAt ? ", last at " + new Date(S.pricesAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : ""}. Tap an account to update its balance.</p></section>
  ${invCard("investing", "Investments")}${invCard("crypto", "Crypto")}
  ${cashCard("checking", "Cash")}${cashCard("savings", "Savings")}${cashCard("credit", "Credit cards")}
  ${(() => { const inv = S.accounts.filter(a => a.kind === "investing" || a.kind === "crypto"); return inv.length ? `<section class="card c6"><h2>Investment accounts</h2><div class="list">${inv.map(acctRow).join("")}</div><p class="mut" style="font-size:14px;margin:8px 0 0">Value = your holdings above plus any cash sitting in the account.</p></section>` : ""; })()}
  ${g ? `<section class="card c12"><h2>${esc(g.name)} <button class="link" data-edit="goal" data-id="${g.id}" type="button">Update</button></h2>
    <div class="kv"><span class="serif" style="font-size:32px">${money(g.saved)}</span><span class="mut">${g.target ? "of " + money(g.target) : "No target yet. Set one when you know the price range."}</span></div>${g.target ? meter(+g.saved, +g.target) : ""}</section>` : ""}
  </div>`;
}
const TYPE_LBL = { stock: "Stock", etf: "ETF", crypto: "Crypto", other: "Other" };

function setup() {
  const people = S.people.map(p => { const mo = checkAmt(p) * 26 / 12;
    return `<button class="item" data-edit="person" data-id="${p.id}" type="button"><span class="ic">${svg("pay")}</span><span class="main"><b>${esc(p.name)}</b><small>${money(p.pay_amount)} a check${+p.tips_per_check ? " + about " + money(p.tips_per_check) + " tips" : ""} · every ${p.pay_days} days from ${p.pay_anchor ? short(parseD(p.pay_anchor)) : "?"}</small></span><span class="amt num">${money(mo)}/mo</span></button>`; }).join("");
  const cats = S.cats.map(c => `<button class="item" data-edit="cat" data-id="${c.id}" type="button"><span class="ic">${svg(CAT_IC[c.name] || "dot")}</span><span class="main"><b>${esc(c.name)}${c.estimate ? '<span class="tag">estimate</span>' : ""}</b><small>${c.monthly_limit ? "Limit " + money(c.monthly_limit) + " a month" : "No limit, just tracked"}</small></span></button>`).join("");
  return `<div class="pagehead"><div><h1>Setup</h1><p>Paychecks, limits and your home</p></div></div>
  <div class="grid"><section class="card c6"><h2>Paychecks</h2><div class="list">${people}</div></section>
  <section class="card c6"><h2>Spending limits <button class="link" data-new="cat" type="button">Add</button></h2><div class="list">${cats}</div></section>
  <section class="card c6"><h2>Home</h2>
    <div class="kv"><span class="mut">Home code (backup way to join)</span><b class="num">${esc(S.hh?.invite_code || "")}</b></div>
    <div class="kv"><span class="mut">Tithing</span><button class="link btn ghost" data-edit="home" type="button">${S.hh?.tithe_pct ?? 10}%</button></div>
    <div class="kv"><span class="mut">Signed in</span><span>${esc(S.member?.display_name || "")} · ${esc(S.me?.email || "")}</span></div>
    <div class="kv"><span class="mut">People in this home</span><span>${S.members.map(m => esc(m.display_name)).join(", ")}</span></div>
    <button class="btn wide" data-act="invite" type="button" style="margin-top:12px">Invite someone</button>
    <button class="btn wide ghost" data-act="out" type="button" style="margin-top:6px">Sign out</button></section>
  <section class="card c6"><h2>Install on your phone</h2><p style="margin:0">iPhone: open this page in Safari, tap Share, then Add to Home Screen. It opens full screen like an app.</p></section></div>`;
}

/* ---------- sheets ---------- */
function openSheet(title, html, onReady) {
  $("#sheetTitle").textContent = title; $("#sheetBody").innerHTML = html; $("#sheet").hidden = false;
  onReady && onReady($("#sheetBody"));
  setTimeout(() => { const f = $("#sheetBody [autofocus]") || $("#sheetBody input"); f && f.focus(); }, 60);
}
const closeSheet = () => { $("#sheet").hidden = true; $("#sheetBody").innerHTML = ""; };
const field = (k, label, v, type = "text", extra = "") => `<label class="lbl" for="f_${k}">${label}</label>` + (type === "select"
  ? `<select id="f_${k}" name="${k}">${extra.split("|").map(o => `<option${String(v ?? "") === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
  : `<input id="f_${k}" name="${k}" type="${type}" ${type === "number" ? 'inputmode="decimal" step="any"' : ""} value="${esc(v ?? "")}" ${extra}>`);
const who = () => (S.member?.display_name || "").toLowerCase().startsWith("a") ? "Aimee" : "Josh";

function addSpend(t) {
  const isNew = !t; t = t || { kind: "spend", day: ymd(new Date()), who: who(), category: "" };
  openSheet(isNew ? "Add spending" : t.kind === "income" ? "Extra income" : "Spending", `
    <div class="chips" style="justify-content:center;margin:8px 0"><button class="chip${t.kind === "spend" ? " on" : ""}" data-kind="spend" type="button">Spent</button><button class="chip${t.kind === "income" ? " on" : ""}" data-kind="income" type="button">Extra income</button></div>
    <input class="amountin" id="amt" inputmode="decimal" placeholder="$0" value="${t.amount ? esc(t.amount) : ""}" aria-label="Amount" autofocus>
    <div id="catWrap"><label class="lbl">Category</label><div class="chips" id="catChips">${S.cats.map(c => `<button class="chip${t.category === c.name ? " on" : ""}" data-cat="${esc(c.name)}" type="button">${esc(c.name)}</button>`).join("")}</div></div>
    ${field("note", "What was it <span class='mut'>(optional)</span>", t.note)}
    <div class="row2"><div>${field("who", "Who", t.who, "select", "Josh|Aimee|Both")}</div><div>${field("day", "Date", t.day, "date")}</div></div>
    <div class="actions">${isNew ? "" : '<button class="btn danger" data-del type="button">Delete</button>'}<button class="btn ink" data-go type="button">${isNew ? "Add" : "Save"}</button></div>`, b => {
    let kind = t.kind, cat = t.category;
    const sync = () => { b.querySelectorAll("[data-kind]").forEach(x => x.classList.toggle("on", x.dataset.kind === kind)); $("#catWrap", b).hidden = kind === "income"; };
    sync();
    b.querySelectorAll("[data-kind]").forEach(x => x.onclick = () => { kind = x.dataset.kind; sync(); });
    b.querySelectorAll("[data-cat]").forEach(x => x.onclick = () => { cat = x.dataset.cat; b.querySelectorAll("[data-cat]").forEach(y => y.classList.toggle("on", y === x)); });
    $("#amt", b).oninput = e => { e.target.value = e.target.value.replace(/[^0-9.]/g, ""); };
    const go = async () => { const amount = parseFloat($("#amt", b).value);
      if (!(amount > 0)) { toast("Type an amount first"); return; }
      if (kind === "spend" && !cat) { toast("Pick a category"); return; }
      const row = { id: t.id, kind, amount, category: kind === "spend" ? cat : null, note: $("#f_note", b).value.trim() || null, who: $("#f_who", b).value, day: $("#f_day", b).value || ymd(new Date()) };
      if (await save("budget_tx", row)) { closeSheet(); toast(isNew ? "Added" : "Saved"); } };
    $("[data-go]", b).onclick = go; $("#amt", b).onkeydown = e => { if (e.key === "Enter") go(); };
    const d = $("[data-del]", b); if (d) d.onclick = async () => { if (await del("budget_tx", t.id)) { closeSheet(); toast("Deleted"); } };
  });
}
function editForm(title, table, row, fields, canDelete) {
  openSheet(title, fields.map(f => field(...f)).join("") + `<div class="actions">${canDelete && row.id ? '<button class="btn danger" data-del type="button">Delete</button>' : ""}<button class="btn ink" data-go type="button">Save</button></div>`, b => {
    $("[data-go]", b).onclick = async () => {
      const out = { id: row.id };
      fields.forEach(([k, , , type]) => { const v = $("#f_" + k, b).value;
        out[k] = type === "number" ? (v === "" ? null : parseFloat(v)) : type === "select" && (v === "Yes" || v === "No") ? v === "Yes" : (v === "" ? null : v); });
      if (table === "budget_accounts") out.updated_at = new Date().toISOString();
      if (await save(table, out)) { closeSheet(); toast("Saved"); }
    };
    const d = $("[data-del]", b); if (d) d.onclick = async () => { if (await del(table, row.id)) { closeSheet(); toast("Deleted"); } };
  });
}
const yn = v => v ? "Yes" : "No";
// KING_BUDGET v2: add/edit an investment (name, type, shares, symbol, account); the entry date is kept.
function editHolding(h, group) {
  const isNew = !h; group = group || (h && h.kind === "crypto" ? "crypto" : "investing");
  const accts = S.accounts.filter(a => a.kind === group);
  h = h || { kind: group === "crypto" ? "crypto" : "stock", added_on: ymd(new Date()), account_id: accts[0]?.id };
  const types = group === "crypto" ? [["crypto", "Crypto"]] : [["stock", "Stock"], ["etf", "ETF"], ["other", "Other"]];
  openSheet(isNew ? (group === "crypto" ? "Add crypto" : "Add investment") : (h.name || h.symbol), `
    ${field("name", "Name", h.name, "text", 'placeholder="' + (group === "crypto" ? "Dogecoin" : "Fermi") + '" autofocus')}
    <div class="row2"><div>${field("symbol", "Symbol", h.symbol, "text", 'autocapitalize="characters" placeholder="' + (group === "crypto" ? "DOGE" : "FRMI") + '"')}</div>
    <div><label class="lbl" for="f_kind">Type</label><select id="f_kind">${types.map(([v, l]) => `<option value="${v}"${h.kind === v ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>
    ${field("qty", group === "crypto" ? "Coins" : "Shares", h.qty, "number")}
    <div class="row2"><div><label class="lbl" for="f_acct">Account</label><select id="f_acct">${accts.map(a => `<option value="${a.id}"${h.account_id === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div>
    <div>${field("added_on", "Date added", h.added_on, "date")}</div></div>
    <p class="mut" style="font-size:14px;margin:12px 0 0">The price fills in by itself from the symbol.</p>
    <div class="actions">${isNew ? "" : '<button class="btn danger" data-del type="button">Delete</button>'}<button class="btn ink" data-go type="button">${isNew ? "Add" : "Save"}</button></div>`, b => {
    $("[data-go]", b).onclick = async () => {
      const sym = $("#f_symbol", b).value.trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, ""), qty = parseFloat($("#f_qty", b).value);
      if (!sym) return toast("Add the symbol");
      if (!(qty > 0)) return toast("Add how many you have");
      const row = { id: h.id, name: $("#f_name", b).value.trim() || sym, symbol: sym, kind: $("#f_kind", b).value, qty,
        account_id: $("#f_acct", b).value || null, added_on: $("#f_added_on", b).value || ymd(new Date()) };
      if (await save("budget_holdings", row)) { closeSheet(); toast(isNew ? "Added" : "Saved"); refreshPrices(); }
    };
    const d = $("[data-del]", b); if (d) d.onclick = async () => { if (await del("budget_holdings", h.id)) { closeSheet(); toast("Deleted"); } };
  });
}
function edit(kind, id) {
  if (kind === "tx") return addSpend(S.tx.find(t => t.id === id));
  if (kind === "aimeebill") kind = "bill", id = "__aimee";
  if (kind === "bill") { const b = S.bills.find(x => x.id === id) || { freq: "monthly", active: true, payer: id === "__aimee" ? "Aimee" : who() };
    return editForm(b.id ? b.name : "New bill", "budget_bills", b, [["name", "Name", b.name], ["amount", "Amount", b.amount, "number"], ["freq", "How often", b.freq, "select", "monthly|yearly"],
      ["due_day", "Due day of the month", b.due_day, "number"], ["due_month", "Due month (yearly bills, 1-12)", b.due_month, "number"], ["payer", "Who pays", b.payer, "select", "Josh|Aimee|Joint"],
      ["account", "Paid from", b.account], ["autopay", "Autopay", yn(b.autopay), "select", "Yes|No"], ["estimate", "Is this a guess", yn(b.estimate), "select", "Yes|No"], ["active", "Active", yn(b.active), "select", "Yes|No"]], true); }
  if (kind === "account") { const a = S.accounts.find(x => x.id === id) || { kind: "checking", owner: who() }; const hs = S.holdings.some(h => h.account_id === a.id);
    return editForm(a.id ? a.name : "New account", "budget_accounts", a, [["name", "Nickname (never the account number)", a.name], ...(hs ? [] : [["balance", "Balance now", a.balance, "number"]]),
      ["kind", "Type", a.kind, "select", "checking|savings|investing|crypto|credit"], ["owner", "Whose", a.owner, "select", "Josh|Aimee|Joint"], ["note", "Note", a.note]], true); }
  if (kind === "person") { const p = S.people.find(x => x.id === id);
    return editForm(p.name + "'s paycheck", "budget_people", p, [["pay_amount", "Take-home per check", p.pay_amount, "number"], ["tips_per_check", "Tips per check (on top)", p.tips_per_check, "number"],
      ["pay_anchor", "A real payday", p.pay_anchor, "date"], ["pay_days", "Days between checks", p.pay_days, "number"], ["note", "Note", p.note]], false); }
  if (kind === "cat") { const c = S.cats.find(x => x.id === id) || { sort: S.cats.length };
    return editForm(c.id ? c.name : "New category", "budget_categories", c, [["name", "Name", c.name], ["monthly_limit", "Monthly limit (empty = just track)", c.monthly_limit, "number"], ["estimate", "Is the limit a guess", yn(c.estimate), "select", "Yes|No"]], true); }
  if (kind === "goal") { const g = S.goals.find(x => x.id === id);
    return editForm(g.name, "budget_goals", g, [["name", "Name", g.name], ["saved", "Saved so far", g.saved, "number"], ["target", "Target (optional)", g.target, "number"]], false); }
  if (kind === "holding") return editHolding(S.holdings.find(x => x.id === id));
  if (kind === "home") return editForm("Home", "budget_households", S.hh, [["name", "Name", S.hh.name], ["tithe_pct", "Tithing %", S.hh.tithe_pct, "number"]], false);
}

// KING_BUDGET v3: make a one-time invite link (the code rides inside it and fills itself in).
function inviteSheet() {
  openSheet("Invite someone", `${field("iv_name", "Their name", "")}<p class="mut" style="font-size:14px;margin:10px 0 0">You get a link that works once, for 30 days. They tap it, make an account, and they're in. No code to type.</p>
    <div id="ivOut"></div><div class="actions"><button class="btn ink" data-go type="button">Make link</button></div>`, b => {
    $("[data-go]", b).onclick = async () => {
      const { data, error } = await sb.rpc("budget_create_invite", { p_name: $("#f_iv_name", b).value.trim() });
      if (error) return toast("Couldn't make it: " + error.message);
      const url = location.origin + location.pathname + "?invite=" + data;
      $("#ivOut", b).innerHTML = `<label class="lbl" for="ivLink">Invite link</label><input id="ivLink" readonly value="${esc(url)}">`;
      const go = $("[data-go]", b); go.textContent = "Copy link";
      go.onclick = async () => { try { await navigator.clipboard.writeText(url); toast("Copied"); } catch (e) { $("#ivLink", b).select(); toast("Press and hold to copy"); } };
    };
  });
}
/* ---------- events ---------- */
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-tab],[data-act],[data-edit],[data-new],[data-newinv],[data-filter],[data-real]"); if (!el) return;
  if (el.dataset.newinv) return editHolding(null, el.dataset.newinv);
  if (el.dataset.real) return saveReal(el.dataset.real);
  if (el.dataset.tab) { S.tab = el.dataset.tab; render(); scrollTo({ top: 0 }); return; }
  if (el.dataset.edit) return edit(el.dataset.edit, el.dataset.id);
  if (el.dataset.new) return edit(el.dataset.new, null);
  if (el.dataset.filter !== undefined) { S.filter = el.dataset.filter; render(); return; }
  const a = el.dataset.act;
  if (a === "add") addSpend();
  if (a === "close") closeSheet();
  if (a === "mprev" || a === "mnext") { S.month = new Date(S.month.getFullYear(), S.month.getMonth() + (a === "mnext" ? 1 : -1), 1); await load(); render(); }
  if (a === "invite") return inviteSheet();
  if (a === "out") { await sb.auth.signOut(); location.hash = ""; showAuth("login"); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });
document.addEventListener("visibilitychange", async () => { if (!document.hidden && S.member) { await load(); render(); refreshPrices(); } });
window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (TABS.some(t => t[0] === h) && h !== S.tab) { S.tab = h; render(); } });
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2200); }
sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") { S.member = null; } });
start();
})();
