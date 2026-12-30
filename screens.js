// Number Railway v0.3 — route map, Train Book, For grown-ups, start-up.
"use strict";

/* ---------- route map ---------- */
function home() {
  ++token; G = null; stopVoice();
  setWhere("Number Railway");
  const nextM = MODE_ORDER.find((m) => !isOpen(m));
  const hello = el("div", { class: "card hello" },
    el("div", { style: "flex:1" },
      el("h2", { class: "title" }, S.tickets ? T("homeHelloBack") : T("homeHello")),
      el("p", { class: "sub" }, nextM ? T("nextUnlock", ticketsFor(nextM) - S.tickets, modeName(nextM)) : T("allOpen"))));
  const grid = el("div", { class: "lines" });
  for (const L of LINES) {
    const card = el("div", { class: "card lcard", style: `--c:var(--${L.id})` },
      el("div", { class: "band" }), el("div", { class: "pic" }, art(L.id + "_lead")), el("h3", null, lineName(L.id)));
    const modes = el("div", { class: "modes" });
    for (const m of L.modes) {
      const open = isOpen(m), fresh = open && !S.stats[m] && UNLOCK[m] > 0;
      modes.append(el("button", { class: "mbtn" + (open ? "" : " locked") + (fresh ? " new" : ""), onclick: () => {
        sfx.tap();
        if (!open) { say("locked", T("lockedSay", ticketsFor(m), modeName(m))); return; }
        startRound(m);
      } }, el("span", null, modeName(m), el("br"), el("small", { style: "color:var(--soft);font-weight:600" }, T("topics")[m])),
        el("span", { class: "lv" }, open ? T("level", dOf(m)) : T("locked", ticketsFor(m)))));
    }
    card.append(modes); grid.append(card);
  }
  const extras = el("div", { class: "extras" },
    el("button", { class: "card mbtn", style: "min-height:64px;font-size:17px", onclick: () => { sfx.tap(); trainBook(); } }, "📘 ", T("book")));
  stage().replaceChildren(hello, grid, extras, grownUps());
  say(S.tickets ? "welcome_back" : "hello", S.tickets ? T("homeHelloBack") : T("homeHello"));
  updateTickets();
}

/* ---------- Train Book ---------- */
function trainBook() {
  ++token; G = null; stopVoice();
  setWhere(T("book"));
  const book = el("div", { class: "book" });
  for (const L of LINES) {
    const have = S.cards.includes(L.id);
    book.append(el("button", { class: "card tcard" + (have ? "" : " lock"), style: `--c:var(--${L.id})`, onclick: () => { sfx.tap(); if (have) trainCard(L.id); else say("book_locked", T("cardLocked")); } },
      el("div", { class: "band" }), art(L.id + "_lead"), el("b", null, lineName(L.id)), el("small", null, have ? `🔖 ${(S.stamps[L.id] || []).length}/${STAMPS[L.id].length}` : T("cardLocked"))));
  }
  const ahaList = el("ol", { class: "ahalist" }, ...S.aha.map((a) => el("li", null, (S.lang === "ja" ? a.ja : a.en) || a.text || "")));
  stage().replaceChildren(
    el("div", { class: "card" }, el("h2", { class: "title" }, "📘 ", T("book")), el("p", { class: "sub" }, T("bookSub"))),
    book,
    el("div", { class: "card" }, el("h3", { style: "margin:0 0 8px" }, "💡 ", T("ahaTitle")), S.aha.length ? ahaList : el("p", { class: "sub" }, T("ahaEmpty"))));
  say("book", T("bookSub"));
}
// One train: count its cars one by one. Every car is shown whole (fixes the hidden-cars bug).
function trainCard(id) {
  ++token; stopVoice();
  const L = LINE[id];
  setWhere(lineName(id));
  const grid = el("div", { class: "countcars" });
  let shown = 0;
  const cars = Array.from({ length: L.cars }, (_, i) => {
    const img = art(i === 0 || i === L.cars - 1 ? id + "_lead" : id + "_mid");
    if (i === L.cars - 1) img.style.transform = "scaleX(-1)";
    const c = el("div", { class: "car" }, img, el("b", null, String(i + 1)));
    grid.append(c); return c;
  });
  const total = el("div", { class: "eq" }, "0");
  const add = el("button", { class: "btn big", onclick: () => {
    if (shown >= L.cars) return;
    cars[shown].classList.add("on", "pop"); shown++; total.textContent = String(shown); sfx.clack(); sayNum(shown);
    if (shown === L.cars) { add.disabled = true; setTimeout(() => say("count_done", T("countDone", L.cars, lineName(id)), { queue: true }), 50); }
  } }, "🚃 ", T("addCar"));
  const stamps = el("div", { class: "stamps" }, ...STAMPS[id].map((s, i) => { const got = (S.stamps[id] || []).includes(i); return el("div", { class: "stamp" + (got ? "" : " no"), style: `--c:var(--${id})` }, got ? s[S.lang === "ja" ? 1 : 0] : "?"); }));
  stage().replaceChildren(
    el("div", { class: "card", style: `border-top:8px solid var(--${id})` }, el("h2", { class: "title" }, lineName(id)), el("p", { class: "sub" }, T("facts")[id])),
    el("div", { class: "card" }, el("h3", { style: "margin:0 0 8px" }, T("countCars")), grid, el("div", { class: "row", style: "margin-top:12px" }, total, add)),
    el("div", { class: "card" }, el("h3", { style: "margin:0 0 8px" }, T("stampsTitle")), stamps),
    el("button", { class: "btn alt", onclick: () => { sfx.tap(); trainBook(); } }, "← ", T("book")));
  say("count_cars", T("countCars"));
}

/* ---------- For grown-ups ---------- */
function grownUps() {
  const body = el("div", { class: "gbody" });
  // progress
  const played = MODE_ORDER.filter((m) => S.stats[m] && S.stats[m].plays);
  const tbl = el("table", null, el("tr", null, ...[T("mode"), T("rounds"), T("wins"), T("lv"), T("missesPer"), T("left")].map((h) => el("th", null, h))));
  let ms = 0;
  for (const m of MODE_ORDER) {
    const s = S.stats[m]; if (!s || !s.plays) continue; ms += s.ms || 0;
    const quits = Math.max(0, s.plays - s.wins - (G && G.m === m && !G.done ? 1 : 0));
    tbl.append(el("tr", null, el("td", null, modeName(m)), el("td", null, s.plays), el("td", null, s.wins), el("td", null, dOf(m)), el("td", null, s.wins ? (s.misses / s.wins).toFixed(1) : "–"), el("td", null, quits)));
  }
  body.append(el("h4", { style: "margin:0" }, T("progress")));
  if (played.length) {
    const byPlays = played.slice().sort((a, b) => S.stats[b].plays - S.stats[a].plays);
    body.append(tbl, el("p", { style: "margin:0" }, T("mostLeast", modeName(byPlays[0]), modeName(byPlays[byPlays.length - 1]))), el("p", { style: "margin:0" }, T("timePlayed", Math.round(ms / 60000))));
  } else body.append(el("p", { style: "margin:0" }, T("noPlay")));
  // version 0.2 summary
  body.append(el("h4", { style: "margin:0" }, T("legacyTitle")));
  if (S.legacy) {
    const names = { board: "board", track: "track", couple: "couple", split: "split", doors: "doors", melody: "melody", hops: "stops" };
    const rows = Object.entries(names).map(([o, n]) => T("legacyRow", modeName(n), S.legacy.plays[o] || 0, S.legacy.lv[o] || 1));
    body.append(el("ul", { style: "margin:0;padding-left:18px" }, ...rows.map((r) => el("li", null, r))),
      el("p", { style: "margin:0" }, T("legacyMore", S.legacy.cards.length, Object.values(S.legacy.stamps).reduce((a, b) => a + b, 0), S.legacy.aha)),
      el("p", { class: "sub", style: "margin:0" }, T("legacyNote")));
  } else body.append(el("p", { style: "margin:0" }, T("legacyNone")));
  // save code
  const out = el("textarea", { class: "hide", readonly: true }), inp = el("textarea", { placeholder: "NR3-…" }), msg = el("p", { class: "sub", style: "margin:0" });
  const copy = el("button", { class: "btn alt small hide", onclick: () => { out.select(); try { navigator.clipboard.writeText(out.value).then(() => (msg.textContent = T("codeCopied")), () => (msg.textContent = T("codeSelect"))); } catch (e) { msg.textContent = T("codeSelect"); } } }, T("codeCopy"));
  body.append(el("h4", { style: "margin:0" }, T("codeTitle")), el("p", { style: "margin:0" }, T("codeHint")),
    el("div", { class: "row", style: "justify-content:flex-start" }, el("button", { class: "btn small", onclick: () => { const { recent, ...keep } = S; out.value = enc(keep); out.classList.remove("hide"); copy.classList.remove("hide"); msg.textContent = ""; } }, T("codeShow")), copy),
    out, inp,
    el("div", { class: "row", style: "justify-content:flex-start" }, el("button", { class: "btn alt small", onclick: () => {
      try { const o = dec(inp.value); if (!o || typeof o !== "object" || o.tickets === undefined) throw 0; S = normalize(o); save(); setLang(S.lang); home(); setTimeout(() => say(null, T("codeOk", S.tickets)), 50); }
      catch (e) { msg.textContent = T("codeBad"); }
    } }, T("codeLoad"))), msg);
  // settings
  const lim = el("select", { onchange: (e) => { S.limit = +e.target.value; save(); } }, ...[0, 10, 15, 20, 30].map((v) => el("option", { value: v, selected: S.limit === v }, v ? `${v} ${T("sMinutes")}` : T("sOff"))));
  const chk = (label, val, on) => el("label", null, el("input", { type: "checkbox", checked: val, onchange: (e) => on(e.target.checked) }), label);
  const reset = el("button", { class: "btn alt small", onclick: () => {
    if (reset.dataset.sure) { try { localStorage.removeItem(KEY); localStorage.removeItem(OLD_KEY); } catch (e) {} S = fresh(); save(); setLang("en"); home(); }
    else { reset.dataset.sure = "1"; reset.textContent = T("resetSure"); }
  } }, T("reset"));
  body.append(el("h4", { style: "margin:0" }, T("settings")),
    el("div", { class: "opt" }, chk(T("sVoice"), S.voice, (v) => { S.voice = v; save(); $("#voiceBtn").setAttribute("aria-pressed", String(v)); })),
    el("div", { class: "opt" }, chk(T("sRobot"), S.robot !== false, (v) => { S.robot = v; save(); })),
    el("div", { class: "opt" }, el("label", null, T("sLimit"), lim)),
    el("div", { class: "opt" }, chk(T("sOpenAll"), S.openAll, (v) => { S.openAll = v; save(); home(); })),
    reset, el("p", { class: "sub", style: "margin:0" }, T("about", VERSION)));
  return el("details", { class: "grown" }, el("summary", null, "👪 ", T("grown")), body);
}

/* ---------- language, voice, start-up ---------- */
function setLang(l) {
  S.lang = l === "ja" ? "ja" : "en"; save();
  document.documentElement.lang = S.lang; document.body.className = "l-" + S.lang;
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === S.lang)));
}
function rerender() {
  // redraw whatever is on screen in the new language (the For grown-ups panel included)
  if (G && !G.done) { startRound(G.m); return; }
  if ($("#stage .countcars")) return trainBook();
  if ($("#stage .book")) return trainBook();
  home();
}
function boot() {
  load();
  setLang(S.lang);
  $("#voiceBtn").setAttribute("aria-pressed", String(S.voice));
  $$("[data-lang]").forEach((b) => (b.onclick = () => { sfx.tap(); setLang(b.dataset.lang); rerender(); }));
  $("#voiceBtn").onclick = () => { S.voice = !S.voice; save(); $("#voiceBtn").setAttribute("aria-pressed", String(S.voice)); if (S.voice && lastSay) say(lastSay.ks, lastSay.html); else stopVoice(); };
  $("#replay").onclick = () => { if (lastSay) { const v = S.voice; S.voice = true; say(lastSay.ks, lastSay.html); S.voice = v; } };
  $("#homeBtn").onclick = () => { sfx.tap(); if (G && !G.done) { stat(G.m).quits++; save(); } home(); };
  // sound can only start after the first touch on iPhone and iPad
  const unlock = () => { ac(); window.removeEventListener("pointerdown", unlock, true); };
  window.addEventListener("pointerdown", unlock, true);
  home();
  try { if ("serviceWorker" in navigator && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register("sw.js"); } catch (e) {}
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}
boot();
