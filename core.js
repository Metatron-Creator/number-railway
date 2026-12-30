// Number Railway v0.3 — core: state, saving, voice, sounds, number pad, round flow.
// Plain script, no build step, works offline. Progress lives in this device's localStorage.
"use strict";
const VERSION = "0.3";
const KEY = "numberRailway.v3", OLD_KEY = "numberRailway.v1";

/* ---------- lines and modes ---------- */
const LINES = [
  { id: "loop", modes: ["board", "ticket"], cars: 8 },
  { id: "special", modes: ["couple"], cars: 12 },
  { id: "shinkansen", modes: ["melody", "stops", "fraction"], cars: 16 },
  { id: "yamatoji", modes: ["track", "clock"], cars: 6 },
  { id: "hanwa", modes: ["split"], cars: 8 },
  { id: "yamanote", modes: ["doors", "share"], cars: 11 }
];
const LINE = Object.fromEntries(LINES.map((l) => [l.id, l]));
const MODE_LINE = {}; LINES.forEach((l) => l.modes.forEach((m) => (MODE_LINE[m] = l.id)));
// Tickets needed to open each mode. One ticket per finished round.
const UNLOCK = { board: 0, couple: 0, melody: 0, track: 4, split: 8, stops: 12, doors: 17, clock: 23, ticket: 30, share: 38, fraction: 47 };
const MODE_ORDER = Object.keys(UNLOCK);
const STAMPS = {
  loop: [["Osaka", "おおさか"], ["Tennoji", "てんのうじ"], ["Kyobashi", "きょうばし"], ["Tsuruhashi", "つるはし"], ["Nishikujo", "にしくじょう"], ["Bentencho", "べんてんちょう"], ["Imamiya", "いまみや"], ["Morinomiya", "もりのみや"]],
  yamatoji: [["Tennoji", "てんのうじ"], ["Kyuhoji", "きゅうほうじ"], ["Kashiwara", "かしわら"], ["Oji", "おうじ"], ["Horyuji", "ほうりゅうじ"], ["Koriyama", "こおりやま"], ["Nara", "なら"], ["JR Namba", "JRなんば"]],
  special: [["Kyoto", "きょうと"], ["Takatsuki", "たかつき"], ["Shin-Osaka", "しんおおさか"], ["Osaka", "おおさか"], ["Sannomiya", "さんのみや"], ["Kobe", "こうべ"], ["Akashi", "あかし"], ["Himeji", "ひめじ"]],
  hanwa: [["Tennoji", "てんのうじ"], ["Bishoen", "びしょうえん"], ["Mikunigaoka", "みくにがおか"], ["Izumi-Fuchu", "いずみふちゅう"], ["Kumatori", "くまとり"], ["Hineno", "ひねの"], ["Kansai Airport", "かんさいくうこう"], ["Wakayama", "わかやま"]],
  yamanote: [["Tokyo", "とうきょう"], ["Shinagawa", "しながわ"], ["Shibuya", "しぶや"], ["Shinjuku", "しんじゅく"], ["Ikebukuro", "いけぶくろ"], ["Ueno", "うえの"], ["Akihabara", "あきはばら"], ["Takanawa Gateway", "たかなわゲートウェイ"]],
  shinkansen: [["Tokyo", "とうきょう"], ["Shinagawa", "しながわ"], ["Shin-Yokohama", "しんよこはま"], ["Nagoya", "なごや"], ["Kyoto", "きょうと"], ["Shin-Osaka", "しんおおさか"], ["Shin-Kobe", "しんこうべ"], ["Hakata", "はかた"]]
};

/* ---------- state ---------- */
const fresh = () => ({ v: 3, lang: "en", voice: true, limit: 15, openAll: false, tickets: 0, d: {}, streak: {}, cards: [], stamps: {}, wins: {}, aha: [], seen: {}, stats: {}, recent: {}, legacy: null, started: Date.now() });
let S = fresh();
function normalize(o) {
  const s = Object.assign(fresh(), o || {});
  for (const k of ["d", "streak", "stamps", "wins", "seen", "stats", "recent"]) if (!s[k] || typeof s[k] !== "object") s[k] = {};
  if (!Array.isArray(s.cards)) s.cards = [];
  if (!Array.isArray(s.aha)) s.aha = [];
  if (s.lang !== "ja") s.lang = "en";
  return s;
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (raw) { try { S = normalize(JSON.parse(raw)); return; } catch (e) {} }
  S = fresh();
  try { const old = localStorage.getItem(OLD_KEY); if (old) migrate(JSON.parse(old)); } catch (e) {}
}
// Carry version 0.2 progress forward, and keep a summary of it for grown-ups.
function migrate(o) {
  if (!o || typeof o !== "object") return;
  const map = { board: "board", track: "track", couple: "couple", split: "split", doors: "doors", melody: "melody", hops: "stops" };
  const plays = o.plays || {}, lv = o.lv || {};
  S.legacy = { plays, lv, cards: o.cards || [], stamps: Object.fromEntries(Object.entries(o.stamps || {}).map(([k, v]) => [k, (v || []).length])), aha: (o.aha || []).length, at: Date.now() };
  let rounds = 0;
  for (const [old, now] of Object.entries(map)) {
    const p = plays[old] || 0; rounds += p * 3;
    if (lv[old]) S.d[now] = Math.max(1, lv[old]);
    if (p) S.wins[now] = p * 3;
  }
  S.tickets = rounds;
  S.cards = (o.cards || []).filter((c) => LINE[c]);
  for (const [k, v] of Object.entries(o.stamps || {})) if (Array.isArray(v)) S.stamps[k] = v.slice();
  if (Array.isArray(o.aha)) S.aha = o.aha.slice(0, 40);
  if (o.lang === "ja") S.lang = "ja";
  if (typeof o.voice === "boolean") S.voice = o.voice;
  if (typeof o.limit === "number") S.limit = o.limit;
  save();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const T = (k, ...a) => { const v = (STR[S.lang] && STR[S.lang][k]) ?? STR.en[k]; return typeof v === "function" ? v(...a) : v; };
const tx = (en, ja) => (S.lang === "ja" ? ja : en);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === "class") e.className = v;
    else if (k === "style") e.style.cssText = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const art = (name, cls) => el("img", { src: `art/${name}.webp`, alt: "", class: cls || null, draggable: "false" });
const strip = (h) => String(h).replace(/<rt>.*?<\/rt>/g, "").replace(/<[^>]+>/g, "");
const lineName = (id) => T("lines")[id];
const modeName = (m) => T("modes")[m];
const dOf = (m) => S.d[m] || 1;
const ticketsFor = (m) => (S.openAll ? 0 : UNLOCK[m]);
const isOpen = (m) => S.tickets >= ticketsFor(m);
const stat = (m) => (S.stats[m] = S.stats[m] || { plays: 0, wins: 0, misses: 0, hints: 0, quits: 0, ms: 0, best: 1 });

/* ---------- sounds (short tones only; speech comes from recorded clips) ---------- */
let AC = null;
function ac() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); } catch (e) { AC = null; } return AC; }
function tone(freq, dur = 0.3, type = "triangle", vol = 0.22, when = 0) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
function piano(m, when = 0, dur = 0.6) { tone(midi(m), dur, "triangle", 0.26, when); tone(midi(m + 12), dur * 0.5, "sine", 0.05, when); }
const sfx = {
  tap: () => tone(880, 0.07, "sine", 0.12),
  pop: () => { tone(660, 0.08, "sine", 0.15); tone(990, 0.1, "sine", 0.1, 0.06); },
  oops: () => tone(220, 0.22, "square", 0.06),
  clack: () => { tone(140, 0.06, "square", 0.08); tone(110, 0.06, "square", 0.08, 0.12); },
  win: () => [72, 76, 79, 84].forEach((m, i) => piano(m, i * 0.12, 0.5)),
  ticket: () => { tone(1320, 0.08, "sine", 0.12); tone(1760, 0.12, "sine", 0.1, 0.08); }
};

/* ---------- voice: recorded clips (voice/KEY_ja.mp3, voice/KEY_en.mp3) ---------- */
// window.VOICE_READY lists the clips that exist. Until a clip exists, the text is shown only,
// unless a grown-up turns on the device voice as a stand-in.
const AU = new Audio(); AU.preload = "auto";
let vq = [], lastSay = null, talking = false;
// The device voice stands in for any line that has no recording yet; grown-ups can turn it off.
const robotOn = () => S.robot !== false;
const hasClip = (k) => !!(window.VOICE_READY && window.VOICE_READY[S.lang] && window.VOICE_READY[S.lang][k]);
function playNext() {
  const btn = $("#replay");
  const k = vq.shift();
  if (!k) { talking = false; btn && btn.classList.remove("talking"); return; }
  talking = true; btn && btn.classList.add("talking");
  if (hasClip(k)) {
    AU.src = `voice/${k}_${S.lang}.mp3`;
    const p = AU.play(); if (p && p.catch) p.catch(() => playNext());
  } else if (robotOn() && window.speechSynthesis && k.startsWith("txt:")) {
    const u = new SpeechSynthesisUtterance(k.slice(4)); u.lang = S.lang === "ja" ? "ja-JP" : "en-US"; u.rate = 0.95;
    u.onend = u.onerror = () => playNext(); speechSynthesis.speak(u);
  } else playNext();
}
AU.onended = AU.onerror = () => playNext();
function stopVoice() { vq = []; try { AU.pause(); } catch (e) {} try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} talking = false; const b = $("#replay"); b && b.classList.remove("talking"); }
// say(keys, text): show text in the bubble and play the clip(s). A new line replaces the old one.
function say(keys, html, opts = {}) {
  const ks = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
  const p = $("#bubble"); if (p) p.innerHTML = html || "";
  lastSay = { ks, html };
  if (!opts.queue) stopVoice();
  if (!S.voice) return;
  const list = ks.map((k) => (hasClip(k) ? k : "txt:" + strip(html)));
  vq.push(...[...new Set(list)]);
  if (!talking) playNext();
}
function sayNum(n) { const k = "num_" + n; if (S.voice && hasClip(k)) { stopVoice(); vq.push(k); playNext(); } }
const voiceLine = (k) => (window.VOICE_TEXT && window.VOICE_TEXT[k] ? window.VOICE_TEXT[k][S.lang === "ja" ? 0 : 1] : "");

/* ---------- screen scaffolding ---------- */
let G = null;          // the round in progress
let token = 0;         // bumps on every navigation; stale handlers check it
const stage = () => $("#stage");
function setWhere(text) { $("#where").textContent = text; }
function updateTickets() { $("#tkN").textContent = S.tickets; }
function confetti() {
  const cs = ["#f08a24", "#2e9e5b", "#1d6fd6", "#2bb3d9", "#7cb733", "#f5b700", "#e5484d"];
  for (let i = 0; i < 26; i++) {
    const c = el("div", { class: "confetti", style: `left:${Math.random() * 100}vw;background:${pick(cs)};animation-delay:${Math.random() * 0.4}s` });
    document.body.append(c); setTimeout(() => c.remove(), 2300);
  }
}
function aha(kind, text) {
  if (S.seen["aha_" + kind]) return;
  S.seen["aha_" + kind] = 1; S.aha.unshift({ kind, en: text[0], ja: text[1], at: Date.now() }); S.aha = S.aha.slice(0, 60); save();
}

/* ---------- difficulty and fresh problems ---------- */
// Each generator returns an object with a `key`. We avoid the last 25 keys for this mode.
function freshProblem(m, gen, d) {
  const recent = (S.recent[m] = S.recent[m] || []);
  let p = null;
  for (let i = 0; i < 40; i++) { p = gen(d); if (!recent.includes(p.key)) break; }
  recent.push(p.key); if (recent.length > 25) recent.shift();
  return p;
}

/* ---------- number pad + answer boxes ---------- */
// boxes: [{el, ans}] in the order they are filled. onCheck(ok, wrongCount).
function numberPad(boxes, onCheck, opts = {}) {
  let cur = 0;
  const sel = (i) => { cur = clamp(i, 0, boxes.length - 1); boxes.forEach((b, j) => b.el.classList.toggle("sel", j === cur)); };
  boxes.forEach((b, i) => { b.val = ""; b.el.textContent = ""; b.el.onclick = () => { sfx.tap(); sel(i); }; });
  sel(0);
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
  const pad = el("div", { class: "pad" });
  const type = (n) => {
    const b = boxes[cur]; if (!b) return; sfx.tap();
    const max = String(b.ans).length;
    if (b.val.length >= max) b.val = "";
    b.val += n; b.el.textContent = b.val; b.el.classList.remove("ok", "no");
    if (b.val.length >= max && cur < boxes.length - 1) sel(cur + 1);
  };
  keys.forEach((n) => pad.append(el("button", { class: "key", onclick: () => type(String(n)) }, String(n))));
  pad.append(el("button", { class: "key del", "aria-label": "Delete", onclick: () => { sfx.tap(); const b = boxes[cur]; if (b.val) { b.val = b.val.slice(0, -1); b.el.textContent = b.val; } else if (cur > 0) sel(cur - 1); } }, "⌫"));
  const okKey = el("button", { class: "key ok", style: "grid-column: span 4", "aria-label": "Check", onclick: () => {
    let wrong = 0;
    boxes.forEach((b) => { const good = b.val !== "" && +b.val === +b.ans; b.el.classList.toggle("ok", good); if (!good) { wrong++; b.el.classList.remove("no"); void b.el.offsetWidth; b.el.classList.add("no"); } });
    if (wrong) { const first = boxes.findIndex((b) => !b.el.classList.contains("ok")); boxes.forEach((b) => { if (!b.el.classList.contains("ok")) { b.val = ""; b.el.textContent = ""; } }); sel(first); sfx.oops(); }
    else { pad.remove(); boxes.forEach((b) => (b.el.onclick = null, b.el.classList.remove("sel"))); }
    onCheck(!wrong, wrong);
  } }, "✓");
  pad.append(okKey);
  return pad;
}
const box = (ans) => { const e = el("div", { class: "box", "data-ans": String(ans) }); return { el: e, ans }; };
// Equation from a list: strings, numbers, or {b: answer} for a box, {f:[top,bottom]} for a fraction.
function equation(parts, boxes) {
  const eq = el("div", { class: "eq" });
  const piece = (x) => {
    if (x && typeof x === "object" && "b" in x) { const b = box(x.b); boxes && boxes.push(b); return b.el; }
    if (x && typeof x === "object" && "f" in x) return el("span", { class: "frac" }, piece(x.f[0]), el("span", { class: "bar" }), piece(x.f[1]));
    if (x && typeof x === "object" && "w" in x) return el("span", { class: "word", html: x.w });
    const s = String(x);
    return el("span", { class: /^[+−×÷=:]$/.test(s) ? "op" : null }, s);
  };
  parts.forEach((x) => eq.append(piece(x)));
  return eq;
}
const eqText = (parts) => parts.map((x) => (x && typeof x === "object" ? ("f" in x ? `${x.f[0]}/${x.f[1]}` : "w" in x ? strip(x.w) : x.b) : x)).join(" ");

/* ---------- the round ---------- */
// Every mode builds: a scene, controls, then the conductor's shorthand (builder), then the win panel.
// Nothing moves on by itself: only a tap goes to the next step.
function startRound(m) {
  const my = ++token; stopVoice();
  const d = dOf(m), st = stat(m); st.plays++;
  G = { m, line: MODE_LINE[m], d, my, misses: 0, hints: 0, t0: Date.now(), done: false };
  save();
  setWhere(`${lineName(G.line)} · ${modeName(m)}`);
  const head = el("div", { class: "card", style: `border-top:8px solid var(--${G.line})` },
    el("div", { class: "row", style: "justify-content:space-between;flex-wrap:nowrap" },
      el("h2", { class: "title" }, modeName(m)),
      el("span", { class: "sub" }, T("level", d))));
  const scene = el("div", { class: "card scene", id: "scene" });
  const controls = el("div", { class: "controls", id: "controls" });
  const build = el("div", { id: "build" });
  const winBox = el("div", { id: "winBox" });
  stage().replaceChildren(head, scene, controls, build, winBox);
  window.scrollTo(0, 0);
  MODES[m].play(G);
}
const live = (g) => g && g === G && g.my === token && !g.done;
function miss(g, key, html) { if (!live(g)) return; g.misses++; stat(g.m).misses++; sfx.oops(); say(key, html); save(); }
function hint(g, key, html) { if (!live(g)) return; g.hints++; stat(g.m).hints++; say(key, html); save(); }
// Show the conductor's shorthand builder. parts as in equation(); onDone after a correct answer.
function shorthand(g, { parts, voice, html, help, layout, boxes: given, onDone }) {
  if (!live(g)) return;
  $("#controls").replaceChildren();
  const boxes = given || [];
  const shown = layout || equation(parts, boxes);
  const wrap = el("div", { class: "card builder" }, el("div", { class: "shorthand" }, T("shorthandTitle")), shown);
  if (help) wrap.append(el("p", { class: "hint", html: help }));
  const pad = numberPad(boxes, (ok) => {
    if (!live(g)) return;
    if (ok) onDone();
    else miss(g, "try_again", T("checkBoxes"));
  });
  wrap.append(pad);
  $("#build").replaceChildren(wrap);
  say(voice || "shorthand", html || T("shorthandSay"));
  setTimeout(() => wrap.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
}
// The round is won: show the answer to look at, the a-HA, and wait for a tap.
function win(g, { parts, why, voice, ahaKind }) {
  if (!live(g)) return;
  g.done = true;
  const m = g.m, st = stat(m), clean = g.misses === 0;
  st.wins++; st.ms += Date.now() - g.t0; S.wins[m] = (S.wins[m] || 0) + 1;
  const before = MODE_ORDER.filter(isOpen);
  S.tickets++;
  // three clean wins in a row move the level up
  S.streak[m] = clean ? (S.streak[m] || 0) + 1 : 0;
  let levelUp = false;
  if (S.streak[m] >= 3) { S.d[m] = dOf(m) + 1; S.streak[m] = 0; levelUp = true; }
  st.best = Math.max(st.best || 1, dOf(m));
  // rewards: first win on a line = its train card; every third win = a station stamp
  const L = g.line; let gotCard = false, gotStamp = null;
  if (!S.cards.includes(L)) { S.cards.push(L); gotCard = true; }
  else if (S.wins[m] % 3 === 0) {
    const have = (S.stamps[L] = S.stamps[L] || []);
    const i = STAMPS[L].findIndex((_, j) => !have.includes(j));
    if (i >= 0) { have.push(i); gotStamp = STAMPS[L][i][S.lang === "ja" ? 1 : 0]; }
  }
  const opened = MODE_ORDER.filter(isOpen).filter((x) => !before.includes(x));
  if (ahaKind) aha(ahaKind, [`${eqText(parts)} · ${strip(why[0])}`, `${eqText(parts)} · ${strip(why[1])}`]);
  save(); updateTickets();
  sfx.win(); confetti();
  $("#controls").replaceChildren(); $("#build").replaceChildren();
  let choice = 0; // -1 easier, 0 just right, +1 harder
  const seg = el("div", { class: "seg", role: "group" });
  [["easier", -1], ["justRight", 0], ["harder", 1]].forEach(([k, v]) => seg.append(el("button", { "aria-pressed": String(v === 0), onclick: (e) => {
    sfx.tap(); choice = v; $$("button", seg).forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
    say(k === "justRight" ? "justright" : k, T(k + "Say"));
  } }, T(k))));
  const gots = el("div", { class: "row" },
    el("span", { class: "got" }, el("span", { class: "tk" }), T("plusTicket")),
    gotCard ? el("span", { class: "got" }, "🚃 ", T("newCard", lineName(L))) : null,
    gotStamp ? el("span", { class: "got" }, "🔖 ", T("newStamp", gotStamp)) : null,
    levelUp ? el("span", { class: "got" }, "⬆ ", T("levelUp", dOf(m))) : null);
  const openedNote = opened.length ? el("div", { class: "card", style: "background:#fff8dc;border-color:var(--gold)" }, "🎉 ", T("opened", opened.map(modeName).join(", "))) : null;
  const writeBtn = el("button", { class: "btn alt", onclick: () => { sfx.tap(); writePad(g, parts); writeBtn.disabled = true; } }, "✍️ ", T("writeIt"));
  const next = () => {
    sfx.tap(); stopVoice();
    if (choice) { S.d[m] = Math.max(1, dOf(m) + choice); S.streak[m] = 0; save(); }
    if (S.limit && !restShown && Date.now() - sessionStart > S.limit * 60000) { restVeil(m); return; }
    startRound(m);
  };
  const card = el("div", { class: "card win" },
    el("h2", null, T("winTitle")),
    el("div", { class: "shorthand" }, T("shorthandTitle")),
    equation(parts),
    el("p", { class: "why", html: tx(why[0], why[1]) }),
    gots, writeBtn, el("div", { id: "writeHere", style: "width:100%;display:flex;justify-content:center" }),
    el("div", { class: "sub" }, T("howNext")), seg,
    el("div", { class: "row", style: "width:100%" },
      el("button", { class: "btn alt", onclick: () => { sfx.tap(); stopVoice(); home(); } }, T("toMap")),
      el("button", { class: "btn go big", onclick: next }, T("nextTrain"), " ▶")));
  $("#winBox").replaceChildren(card);
  if (openedNote) $("#winBox").append(openedNote);
  const keys = [voice || "right"]; if (levelUp) keys.push("levelup"); if (opened.length) keys.push("unlocked");
  say(keys, tx(why[0], why[1]));
  setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
}
const sessionStart = Date.now();
let restShown = false;
function restVeil(m) {
  restShown = true;
  const v = el("div", { class: "veil" }, el("div", { class: "card" }, art("loop_lead"), el("h2", null, T("restTitle")), el("p", null, T("rest")),
    el("button", { class: "btn go big", onclick: () => { v.remove(); home(); } }, T("restOk")),
    el("button", { class: "btn alt small", onclick: () => { v.remove(); startRound(m); } }, T("oneMore"))));
  document.body.append(v); say("rest", T("rest"));
}

/* ---------- finger writing ---------- */
function writePad(g, parts) {
  const holder = $("#writeHere"); if (!holder) return;
  const guide = eqText(parts).replace(/\s+/g, " ");
  const cv = el("canvas"); const w = el("div", { class: "writer" }, el("div", { class: "guide" }, guide), cv);
  const done = el("button", { class: "btn go", disabled: true }, T("writeDone"));
  const clear = el("button", { class: "btn alt small" }, T("writeClear"));
  holder.replaceChildren(el("div", { style: "width:100%;display:flex;flex-direction:column;gap:8px;align-items:center" }, el("p", { class: "sub" }, T("writeHint")), w, el("div", { class: "row" }, clear, done)));
  say("write_intro", T("writeHint"));
  let ctx, moves = 0, drawing = false, last = null;
  const size = () => { const r = cv.getBoundingClientRect(), k = window.devicePixelRatio || 1; cv.width = r.width * k; cv.height = r.height * k; ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = "#1d6fd6"; };
  requestAnimationFrame(size);
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => { drawing = true; last = pt(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (!drawing || !ctx) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p; if (++moves >= 15) done.disabled = false; });
  const up = () => (drawing = false); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  clear.onclick = () => { sfx.tap(); if (ctx) ctx.clearRect(0, 0, cv.width, cv.height); moves = 0; done.disabled = true; };
  done.onclick = () => { sfx.ticket(); S.tickets++; S.seen.wrote = (S.seen.wrote || 0) + 1; save(); updateTickets(); done.disabled = true; clear.disabled = true; done.textContent = T("writeThanks"); say("write_ok", T("writeOk")); };
}

/* ---------- save code ---------- */
const enc = (o) => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach((x) => (s += String.fromCharCode(x))); return "NR3-" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const dec = (c) => { c = c.trim().replace(/\s+/g, "").replace(/^NR3-/, "").replace(/-/g, "+").replace(/_/g, "/"); const s = atob(c); return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (ch) => ch.charCodeAt(0)))); };
