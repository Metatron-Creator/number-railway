// Number Railway v0.3 — the eleven train jobs. Each has a generator with no top level,
// a hands-on scene first, and the conductor's shorthand (the written math) after.
"use strict";
const MODES = {};
const PLACES = ["o", "t", "h", "th"];
const PV = (n) => ({ th: Math.floor(n / 1000) % 10, h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10 });
const digits = (n) => String(n).length;

/* ---------- place-value bins: people (1), cars (10), trains (100), depots (1000) ---------- */
const DEPOT = '<svg viewBox="0 0 30 30" class="it-d"><path d="M2 14 15 4l13 10v14H2z" fill="#f5b700" stroke="#b88600" stroke-width="1.5"/><rect x="8" y="16" width="14" height="12" fill="#1d2b4f"/><text x="15" y="13" font-size="7" text-anchor="middle" font-weight="800" fill="#1d2b4f">1000</text></svg>';
function pvItem(place, line, i) {
  if (place === "o") return art("pass" + (i % 3), "it-p");
  if (place === "t") return art(line + "_mid", "it-c");
  if (place === "h") return art(line + "_lead", "it-t");
  return el("span", { html: DEPOT });
}
// counts: {th,h,t,o}; shows only places from `top` down. Returns the element and a redraw.
function pvBins(counts, line, top) {
  const order = ["th", "h", "t", "o"].slice(["th", "h", "t", "o"].indexOf(top));
  const wrap = el("div", { class: "pv", style: `--n:${order.length}` });
  const draw = (pop) => {
    wrap.replaceChildren(...order.map((p) => {
      const n = counts[p] || 0, items = el("div", { class: "items" });
      for (let i = 0; i < Math.min(n, 60); i++) { const it = pvItem(p, line, i); if (pop === p && i >= n - (pop === "o" ? 10 : 1)) it.classList.add("pop"); items.append(it); }
      if (n > 60) items.append(el("b", null, `+${n - 60}`));
      return el("div", { class: "bin " + p, "data-p": p }, el("h4", null, el("span", null, T("place")[p]), el("b", null, String(n))), items);
    }));
  };
  draw();
  return { el: wrap, draw, order };
}
const topPlace = (n) => (n >= 1000 ? "th" : n >= 100 ? "h" : "t");
const valueOf = (c) => (c.th || 0) * 1000 + (c.h || 0) * 100 + (c.t || 0) * 10 + (c.o || 0);
// Grouping buttons: ten of one kind become one of the next.
function groupButtons(counts, bins, onChange) {
  const up = { o: "t", t: "h", h: "th" };
  const holder = el("div", { class: "controls" });
  const redraw = () => {
    holder.replaceChildren();
    for (const p of ["o", "t", "h"]) {
      if (!bins.order.includes(up[p])) continue;
      if ((counts[p] || 0) >= 10) holder.append(el("button", { class: "btn", onclick: () => {
        counts[p] -= 10; counts[up[p]] = (counts[up[p]] || 0) + 1; sfx.clack(); bins.draw(up[p]); redraw(); onChange && onChange(p);
      } }, T("groupBtn")[p]));
    }
  };
  redraw();
  return { el: holder, redraw };
}
const needsGrouping = (c, top) => ["o", "t", "h"].some((p) => (c[p] || 0) >= 10 && ["th", "h", "t", "o"].indexOf(top) < ["th", "h", "t", "o"].indexOf(p));

/* ---------- column sum layout (carry for +, borrow for −) ---------- */
function columnLayout(A, B, op) {
  const R = op === "+" ? A + B : A - B;
  const n = Math.max(digits(A), digits(B), digits(R));
  const dg = (x, i) => Math.floor(x / Math.pow(10, i)) % 10;
  const grid = el("div", { class: "colsum", style: `grid-template-columns:repeat(${n + 1}, auto)` });
  const cells = { head: [], mark: [], top: [], bot: [], res: [] };
  const boxes = [];
  // which columns carry / borrow
  const carryIn = Array(n + 1).fill(0), borrow = Array(n + 1).fill(0), eff = [];
  if (op === "+") { for (let i = 0; i < n; i++) { const s = dg(A, i) + dg(B, i) + carryIn[i]; carryIn[i + 1] = s >= 10 ? 1 : 0; } }
  else { for (let i = 0; i < n; i++) { let t = dg(A, i) - (i ? borrow[i - 1] : 0); if (t < dg(B, i)) { borrow[i] = 1; t += 10; } eff[i] = t; } }
  // rows: head, mark, top, bottom, rule, result. Column 0 holds the sign.
  const mk = (cls, txt) => el("div", { class: cls || null }, txt == null ? "" : String(txt));
  grid.append(mk("colhead"));
  for (let i = n - 1; i >= 0; i--) grid.append(mk("colhead", T("placeShort")[PLACES[i]] || ""));
  grid.append(mk("mark"));
  const markBox = [];
  for (let i = n - 1; i >= 0; i--) {
    const c = mk("mark");
    if (op === "+" && carryIn[i] && i < n) { const b = box(1); c.append(b.el); markBox[i] = b; }
    if (op === "−") { const changed = borrow[i] || (i && borrow[i - 1]); if (changed && i < digits(A)) { const b = box(eff[i]); c.append(b.el); markBox[i] = b; } }
    grid.append(c);
  }
  const topCells = [];
  grid.append(mk(""));
  for (let i = n - 1; i >= 0; i--) { const c = mk(markBox[i] && op === "−" ? "strike" : "", i < digits(A) ? dg(A, i) : ""); topCells[i] = c; grid.append(c); }
  grid.append(mk("", op));
  for (let i = n - 1; i >= 0; i--) grid.append(mk("", i < digits(B) ? dg(B, i) : ""));
  grid.append(el("div", { class: "rule" }));
  grid.append(mk(""));
  const resBox = [];
  for (let i = n - 1; i >= 0; i--) { const c = mk(""); if (i < digits(R)) { const b = box(dg(R, i)); c.append(b.el); resBox[i] = b; } grid.append(c); }
  // fill order: right to left, marks first for that column (borrow) or after the result (carry)
  for (let i = 0; i < n; i++) {
    if (op === "−" && markBox[i]) boxes.push(markBox[i]);
    if (resBox[i]) boxes.push(resBox[i]);
    if (op === "+" && markBox[i + 1]) boxes.push(markBox[i + 1]);
  }
  return { el: grid, boxes, R, carries: carryIn.filter(Boolean).length, borrows: borrow.filter(Boolean).length };
}

/* =====================================================================
   1. OSAKA LOOP LINE — Fill the cars (place value)
   ===================================================================== */
const boardRange = (d) => [[11, 19], [20, 49], [50, 99], [100, 199], [100, 999], [1000, 4999]][d - 1] || [1000, 9999];
MODES.board = {
  gen(d) { const [a, b] = boardRange(d); const n = rnd(a, b); const type = d >= 4 && Math.random() < 0.5 ? "build" : "count"; return { n, type, key: type + n }; },
  play(g) {
    const p = freshProblem("board", this.gen, g.d); Object.assign(g, p);
    const top = topPlace(g.n), pv = PV(g.n);
    if (g.type === "count") {
      // everything starts one place down, so he does the grouping himself
      const c = { th: 0, h: 0, t: 0, o: 0 };
      if (g.n < 100) c.o = g.n; else if (g.n < 1000) { c.t = Math.floor(g.n / 10); c.o = pv.o; } else { c.h = Math.floor(g.n / 100); c.t = pv.t; c.o = pv.o; }
      const bins = pvBins(c, "loop", top);
      $("#scene").replaceChildren(bins.el);
      const gb = groupButtons(c, bins, () => { if (!needsGrouping(c, top)) done(); });
      $("#controls").replaceChildren(gb.el);
      say("board_intro", tx(`${g.n} people are waiting on the Loop Line. Each car takes 10. Fill the cars!`, `${g.n}にんが まっているよ。1りょうに 10にん のれるよ。くるまに のせよう！`));
      const done = () => this.write(g);
    } else {
      const c = { th: 0, h: 0, t: 0, o: 0 };
      const bins = pvBins(c, "loop", top);
      $("#scene").replaceChildren(el("div", { class: "row" }, el("div", { class: "eq" }, String(g.n))), bins.el);
      const ctl = el("div", { class: "controls" });
      const add = (pl, k) => el("button", { class: "btn alt small", onclick: () => { c[pl] = Math.max(0, (c[pl] || 0) + k); if (c[pl] > 9) { c[pl] = 9; } sfx.tap(); bins.draw(k > 0 ? pl : null); } }, (k > 0 ? "+" : "−") + " " + T("place")[pl]);
      bins.order.forEach((pl) => { ctl.append(add(pl, 1)); });
      bins.order.forEach((pl) => { ctl.append(add(pl, -1)); });
      ctl.append(el("button", { class: "btn go", onclick: () => {
        const v = valueOf(c);
        if (v === g.n) this.write(g);
        else if (v < g.n) miss(g, "board_more", tx(`That's ${v}. We need ${g.n}. Who else should board?`, `いまは ${v}にん。${g.n}にんに したいね。`));
        else miss(g, "board_less", tx(`That's ${v}, more than ${g.n}. Take some off.`, `${v}にんで おおすぎるよ。へらそう。`));
      } }, T("depart")));
      $("#controls").replaceChildren(ctl);
      say("board_build", tx(`Board exactly ${g.n} passengers. Use full trains, cars and single people.`, `ちょうど ${g.n}にん のせよう。れっしゃ、くるま、ひとりずつ を つかってね。`));
    }
  },
  write(g) {
    const pv = PV(g.n), top = topPlace(g.n);
    const parts = [];
    const order = ["th", "h", "t", "o"].slice(["th", "h", "t", "o"].indexOf(top));
    order.forEach((p, i) => { const val = pv[p] * { th: 1000, h: 100, t: 10, o: 1 }[p]; if (i) parts.push("+"); parts.push({ b: val }); });
    parts.push("=", { b: g.n });
    const say_ = tx(`Write the conductor's shorthand: how many in each place, then the whole number.`, `しゃしょうさんの メモを かこう。それぞれの くらいの かずと、ぜんぶの かず。`);
    shorthand(g, { parts, voice: "board_write", html: say_, help: tx("Cars count by tens, trains by hundreds.", "くるまは 10ずつ、れっしゃは 100ずつ。"), onDone: () => {
      const t = pv.t, o = pv.o;
      win(g, { parts: parts.map((x) => (x.b != null ? x.b : x)), voice: "board_win", ahaKind: "place" + top,
        why: [`${g.n < 100 ? `${t} full cars and ${o} more people make ${g.n}.` : `${g.n} is ${order.map((p) => pv[p] + " " + T("placeWordEn")[p]).join(", ")}.`} Each digit tells how many of one kind, and where it sits tells which kind.`,
              `${g.n < 100 ? `まんいんの くるま ${t}りょうと ${o}にんで ${g.n}にん。` : ""}すうじの ばしょが「なんの かず」かを おしえてくれるよ。<ruby>十<rt>じゅう</rt></ruby>のくらいは くるま、<ruby>一<rt>いち</rt></ruby>のくらいは ひとり。`] });
    } });
  }
};

/* =====================================================================
   2. SPECIAL RAPID — Couple two trains (adding, carrying)
   ===================================================================== */
function addPair(d) {
  const r = (a, b) => rnd(a, b);
  for (let k = 0; k < 200; k++) {
    let A, B;
    if (d === 1) { A = r(11, 89); B = r(1, 8); if (A % 10 + B >= 10) continue; }
    else if (d === 2) { A = r(11, 89); B = r(2, 9); if (A % 10 + B < 10) continue; }
    else if (d === 3) { A = r(11, 79); B = r(11, 19 + 10 * r(0, 6)); if (A % 10 + B % 10 >= 10 || A + B > 99) continue; }
    else if (d === 4) { A = r(15, 79); B = r(15, 69); if (A % 10 + B % 10 < 10 || A + B > 99) continue; }
    else if (d === 5) { A = r(101, 899); B = r(12, 98); if (A % 10 + B % 10 < 10 && Math.random() < 0.6) continue; }
    else if (d === 6) { A = r(120, 799); B = r(110, 899 - A > 110 ? 899 - (A % 100) : 199); if (A + B > 999) continue; }
    else { A = r(1000, 6999); B = r(d >= 8 ? 1000 : 100, 2999); }
    return { A, B };
  }
  return { A: 23, B: 5 };
}
MODES.couple = {
  gen(d) { const { A, B } = addPair(d); return { A, B, key: `${A}+${B}` }; },
  play(g) {
    Object.assign(g, freshProblem("couple", this.gen, g.d));
    const S2 = g.A + g.B, top = topPlace(Math.max(S2, 10));
    const a = PV(g.A), b = PV(g.B);
    const binA = pvBins(a, "special", top), binB = pvBins(b, "special", top);
    const lab = (t, n) => el("div", { class: "sub", style: "margin:4px 0" }, `${t}: ${n}`);
    $("#scene").replaceChildren(lab(tx("Train A", "れっしゃA"), g.A), binA.el, lab(tx("Train B", "れっしゃB"), g.B), binB.el);
    $("#controls").replaceChildren(el("button", { class: "btn big", onclick: () => this.join(g) }, "🔗 ", T("coupleBtn")));
    say("couple_intro", tx(`Two Special Rapid trains: ${g.A} people and ${g.B} people. Couple them into one long train!`, `しんかいそくが 2つ。${g.A}にんと ${g.B}にん。れんけつして 1つの ながい でんしゃに しよう！`));
  },
  join(g) {
    if (!live(g)) return;
    const S2 = g.A + g.B, top = topPlace(Math.max(S2, 10)), a = PV(g.A), b = PV(g.B);
    const c = { th: a.th + b.th, h: a.h + b.h, t: a.t + b.t, o: a.o + b.o };
    const bins = pvBins(c, "special", top);
    sfx.clack();
    $("#scene").replaceChildren(el("div", { class: "sub" }, tx("One coupled train", "れんけつした でんしゃ")), bins.el);
    const after = () => {
      if (needsGrouping(c, top)) { say("couple_carry", tx("Too many in one place! Ten of them make one of the next kind. Tap the button.", "10より おおいね！ 10こで つぎの なかまに なるよ。ボタンを おしてね。")); return; }
      const lay = columnLayout(g.A, g.B, "+");
      shorthand(g, { layout: lay.el, boxes: lay.boxes, voice: lay.carries ? "couple_write_carry" : "couple_write",
        html: lay.carries ? tx("Now the shorthand. Start with the ones. The little 1 on top is the new car you made.", "メモを かこう。いちのくらいから。うえの ちいさい 1は、あたらしく できた くるまだよ。") : tx("Now the shorthand. Start with the ones, then the tens.", "メモを かこう。いちのくらいから、つぎに じゅうのくらい。"),
        onDone: () => win(g, { parts: [g.A, "+", g.B, "=", S2], voice: lay.carries ? "couple_win_carry" : "couple_win", ahaKind: lay.carries ? "carry" : "add",
          why: lay.carries ? [`${g.A} + ${g.B} = ${S2}. When ten people gathered, they filled a new car, so we wrote a small 1 in the next column. That's carrying!`, `${g.A} + ${g.B} = ${S2}。10にん あつまったら あたらしい くるまに なったね。だから となりに ちいさい 1を かいたよ。これが「くりあがり」！`]
            : [`${g.A} + ${g.B} = ${S2}. Ones go with ones, cars go with cars.`, `${g.A} + ${g.B} = ${S2}。ひとりは ひとりと、くるまは くるまと あわせるよ。`] }) });
    };
    const gb = groupButtons(c, bins, () => after());
    $("#controls").replaceChildren(gb.el);
    after();
  }
};

/* =====================================================================
   3. HANWA LINE — Split at Hineno (subtracting, borrowing)
   ===================================================================== */
function subPair(d) {
  const r = (a, b) => rnd(a, b);
  for (let k = 0; k < 200; k++) {
    let A, B;
    if (d === 1) { A = r(15, 99); B = r(1, 9); if (A % 10 < B) continue; }
    else if (d === 2) { A = r(20, 99); B = r(2, 9); if (A % 10 >= B) continue; }
    else if (d === 3) { A = r(30, 99); B = r(11, A - 10); if (A % 10 < B % 10) continue; }
    else if (d === 4) { A = r(30, 99); B = r(11, A - 5); if (A % 10 >= B % 10) continue; }
    else if (d === 5) { A = r(120, 999); B = r(12, 99); }
    else if (d === 6) { A = r(200, 999); B = r(101, A - 20); if (Math.random() < 0.7 && A % 10 >= B % 10) continue; }
    else { A = r(1000, 9999); B = r(d >= 8 ? 1000 : 100, A - 50); }
    if (B > 0 && B < A) return { A, B };
  }
  return { A: 32, B: 7 };
}
MODES.split = {
  gen(d) { const { A, B } = subPair(d); return { A, B, key: `${A}-${B}` }; },
  play(g) {
    Object.assign(g, freshProblem("split", this.gen, g.d));
    const top = topPlace(g.A), c = PV(g.A);
    let left = g.B; // still to send to the airport
    const bins = pvBins(c, "hanwa", top);
    const counter = el("div", { class: "eq" });
    const showLeft = () => { counter.replaceChildren(el("span", { class: "word" }, tx("To Kansai Airport:", "かんさいくうこうへ:")), el("span", null, String(left))); };
    showLeft();
    $("#scene").replaceChildren(el("div", { class: "sub" }, tx(`Hanwa train with ${g.A} people`, `${g.A}にん のった はんわせん`)), bins.el, counter);
    const val = { o: 1, t: 10, h: 100, th: 1000 }, down = { t: "o", h: "t", th: "h" };
    const redraw = () => {
      const ctl = el("div", { class: "controls" });
      bins.order.forEach((p) => {
        ctl.append(el("button", { class: "btn small", disabled: !(c[p] > 0), onclick: () => {
          if (val[p] > left) { miss(g, "split_too_many", tx(`That's ${val[p]}, but only ${left} more are going. Try a smaller group.`, `${val[p]}にんは おおすぎるよ。あと ${left}にんだけ。`)); return; }
          c[p]--; left -= val[p]; sfx.pop(); bins.draw(); showLeft(); redraw(); if (left === 0) this.write(g);
        } }, "✈ " + T("sendOff")[p]));
      });
      bins.order.forEach((p) => {
        if (p !== "o" && c[p] > 0) ctl.append(el("button", { class: "btn alt small", onclick: () => {
          c[p]--; c[down[p]] = (c[down[p]] || 0) + 10; sfx.clack(); bins.draw(down[p]); redraw();
          aha("borrow", [`Opening a car gives 10 single people. That's borrowing.`, `くるまを ひらくと ひとりが 10にん。これが「くりさがり」。`]);
          say("split_open", tx("You opened it into ten! Now there are enough.", "ひらいて 10に したね！ これで たりるよ。"));
        } }, "📦 ", T("openBtn")[p]));
      });
      $("#controls").replaceChildren(ctl);
    };
    redraw();
    say("split_intro", tx(`At Hineno the train splits. ${g.B} people go to Kansai Airport. Send them off!`, `ひねので でんしゃが わかれるよ。${g.B}にんが かんさいくうこうへ。おくりだそう！`));
  },
  write(g) {
    if (!live(g)) return;
    const lay = columnLayout(g.A, g.B, "−"), R = g.A - g.B;
    shorthand(g, { layout: lay.el, boxes: lay.boxes, voice: lay.borrows ? "split_write_borrow" : "split_write",
      html: lay.borrows ? tx("The shorthand. When the top number is too small, open one from the next column: cross it out and write the new numbers.", "メモを かこう。うえが たりない ときは、となりから 1つ ひらいて、あたらしい かずを かくよ。") : tx("The shorthand. Ones first, then tens.", "メモを かこう。いちのくらいから。"),
      onDone: () => win(g, { parts: [g.A, "−", g.B, "=", R], voice: lay.borrows ? "split_win_borrow" : "split_win", ahaKind: lay.borrows ? "borrow" : "sub",
        why: lay.borrows ? [`${g.A} − ${g.B} = ${R}. You opened a car to get more single people. On paper we cross out and write the new number. That's borrowing.`, `${g.A} − ${g.B} = ${R}。くるまを ひらいて ひとりを ふやしたね。かみでは けして あたらしい かずを かくよ。これが「くりさがり」。`]
          : [`${g.A} − ${g.B} = ${R}. ${R} people stay on to Wakayama.`, `${g.A} − ${g.B} = ${R}。${R}にんは わかやまへ。`] }) });
  }
};

/* =====================================================================
   4. SHINKANSEN — Departure melody (patterns)
   ===================================================================== */
const KEYS = [60, 62, 64, 65, 67, 69, 71, 72];
const KCOL = ["#e5484d", "#f08a24", "#f5b700", "#2e9e5b", "#2bb3d9", "#1d6fd6", "#8e5bd8", "#e5489a"];
MODES.melody = {
  gen(d) {
    const kinds = d <= 1 ? ["echo"] : d <= 3 ? ["echo", "next"] : ["next", "next", "echo"];
    const type = pick(kinds);
    if (type === "echo") { const len = Math.min(8, 2 + Math.ceil(d / 1.5)); const seq = Array.from({ length: len }, () => rnd(1, d < 3 ? 5 : 8)); return { type, seq, key: "e" + seq.join("") }; }
    const pats = [["AB", (a, b) => [a, b, a, b, a, b]], ["ABC", (a, b, c) => [a, b, c, a, b, c]], ["AAB", (a, b) => [a, a, b, a, a, b]], ["ABB", (a, b) => [a, b, b, a, b, b]]];
    let seq, rule = null;
    if (d >= 4 && Math.random() < 0.6) { const st = pick(d >= 6 ? [1, 2, 3, -1, -2, -3] : [1, 2, -1]); const len = Math.min(5, 1 + Math.floor(7 / Math.abs(st))); const span = Math.abs(st) * (len - 1); const s0 = st > 0 ? rnd(1, 8 - span) : rnd(1 + span, 8); seq = Array.from({ length: len }, (_, i) => s0 + st * i); rule = st; }
    else { const [, f] = pick(pats.slice(0, d <= 2 ? 1 : 4)); const vals = shuffle([1, 2, 3, 4, 5, 6, 7, 8]); seq = f(vals[0], vals[1], vals[2]); }
    const cut = rule != null ? seq.length - 1 : rnd(4, seq.length - 1);
    return { type, seq: seq.slice(0, cut + 1), rule, key: "n" + seq.slice(0, cut + 1).join("") };
  },
  keyboard(g, onKey) {
    const kb = el("div", { class: "kb", style: "--n:8" });
    KEYS.forEach((m, i) => kb.append(el("button", { class: "pkey", style: `--c:${KCOL[i]}`, "data-i": i + 1, onclick: (e) => { piano(m); const k = e.currentTarget; k.classList.add("lit"); setTimeout(() => k.classList.remove("lit"), 250); onKey(i + 1); } }, String(i + 1))));
    return kb;
  },
  playSeq(seq) { seq.forEach((n, i) => { piano(KEYS[n - 1], i * 0.42); setTimeout(() => { const k = $(`.pkey[data-i="${n}"]`); if (k) { k.classList.add("lit"); setTimeout(() => k.classList.remove("lit"), 300); } }, i * 420); }); },
  play(g) {
    Object.assign(g, freshProblem("melody", this.gen, g.d));
    const seqView = el("div", { class: "seq" });
    if (g.type === "echo") {
      let got = [];
      const show = () => seqView.replaceChildren(...g.seq.map((n, i) => el("span", { class: i < got.length ? null : "q", style: i < got.length ? `--c:${KCOL[n - 1]}` : null }, i < got.length ? String(n) : "?")));
      show();
      const kb = this.keyboard(g, (n) => {
        if (!live(g) || got.length >= g.seq.length) return;
        if (n !== g.seq[got.length]) { got = []; show(); miss(g, "melody_again", tx("Close! Listen once more and start again.", "おしい！ もういちど きいて はじめから。")); return; }
        got.push(n); show();
        if (got.length === g.seq.length) this.write(g);
      });
      $("#scene").replaceChildren(seqView, kb);
      $("#controls").replaceChildren(el("button", { class: "btn", onclick: () => this.playSeq(g.seq) }, "🔔 ", T("listen")));
      say("melody_intro", tx("The departure melody! Listen, then play it back on the keys.", "はっしゃメロディだよ！ きいてから、けんばんで ひいてみよう。"));
    } else {
      const shown = g.seq.slice(0, -1);
      seqView.replaceChildren(...shown.map((n) => el("span", { style: `--c:${KCOL[n - 1]}` }, String(n))), el("span", { class: "q" }, "?"));
      const kb = this.keyboard(g, (n) => {
        if (!live(g) || g.answered) return;
        if (n !== g.seq[g.seq.length - 1]) { miss(g, "melody_next_hint", tx("Hmm, look at how the numbers change each time.", "かずが どう かわっているか みてね。")); return; }
        g.answered = true; seqView.lastChild.className = ""; seqView.lastChild.style.cssText = `--c:${KCOL[n - 1]}`; seqView.lastChild.textContent = n; this.write(g);
      });
      $("#scene").replaceChildren(seqView, kb);
      $("#controls").replaceChildren(el("button", { class: "btn", onclick: () => this.playSeq(shown) }, "🔔 ", T("listen")));
      say("melody_next", tx("This melody follows a pattern. Which key comes next?", "この メロディには きまりが あるよ。つぎは どの けん？"));
    }
  },
  write(g) {
    if (!live(g)) return;
    if (g.type === "echo" || g.rule == null) {
      const parts = g.seq.map((n) => ({ b: n }));
      shorthand(g, { parts, voice: "melody_write", html: tx("Musicians write melodies down as numbers. Write this one!", "おんがくも かずで かけるよ。この メロディを かいてみよう！"),
        onDone: () => win(g, { parts: g.seq, voice: "melody_win", ahaKind: "melody", why: [`You wrote the melody as numbers. Now anyone can play it, even without hearing it first.`, `メロディを かずで かいたね。きいたことが なくても、だれでも ひけるよ。`] }) });
    } else {
      const st = g.rule, a = g.seq[g.seq.length - 2], b = g.seq[g.seq.length - 1];
      const parts = [a, st > 0 ? "+" : "−", { b: Math.abs(st) }, "=", { b }];
      shorthand(g, { parts, voice: "melody_write_rule", html: tx("What is the rule? Write how much it changes each step.", "きまりは なに？ 1かいで いくつ かわるかな。"),
        onDone: () => win(g, { parts: [a, st > 0 ? "+" : "−", Math.abs(st), "=", b], voice: "melody_win_rule", ahaKind: "pattern", why: [`The melody steps ${st > 0 ? "up" : "down"} by ${Math.abs(st)} each time. A pattern is a rule you can keep using.`, `メロディは ${Math.abs(st)}ずつ ${st > 0 ? "あがる" : "さがる"}よ。きまりが わかると つぎも わかるね。`] }) });
    }
  }
};

/* =====================================================================
   5. SHINKANSEN — Express stops (skip counting)
   ===================================================================== */
MODES.stops = {
  gen(d) {
    let k, s, back = false;
    if (d === 1) { k = 2; s = 0; } else if (d === 2) { k = pick([5, 10]); s = 0; } else if (d === 3) { k = pick([3, 4]); s = 0; }
    else if (d === 4) { k = rnd(2, 5); s = rnd(1, 9); } else if (d === 5) { k = rnd(6, 9); s = rnd(0, 9); }
    else if (d === 6) { k = rnd(2, 9); s = rnd(40, 90); back = true; } else if (d === 7) { k = pick([25, 50, 100]); s = k * rnd(0, 6); }
    else { k = rnd(11, 19 + d); s = rnd(0, 50); back = Math.random() < 0.4; if (back) s += k * 6; }
    const seq = Array.from({ length: 5 }, (_, i) => s + (back ? -k : k) * i);
    return { k, s, back, seq, key: `${s}${back ? "-" : "+"}${k}` };
  },
  play(g) {
    Object.assign(g, freshProblem("stops", this.gen, g.d));
    const known = g.seq.slice(0, 4), ans = g.seq[4], step = g.back ? -g.k : g.k;
    // a station line drawn as an SVG; small steps show every station, big steps show choices
    const small = g.k <= 5 && !g.back && g.seq[4] <= 40;
    if (small) {
      const lo = g.seq[0], hi = ans + g.k + 1, n = hi - lo + 1, W = 360, x = (v) => 16 + ((v - lo) / (n - 1)) * (W - 32);
      let s = `<line x1="16" y1="60" x2="${W - 16}" y2="60" stroke="#1d3f8f" stroke-width="6" stroke-linecap="round"/>`;
      for (let v = lo; v <= hi; v++) {
        const stop = known.includes(v);
        s += `<g data-v="${v}" style="cursor:pointer"><rect x="${x(v) - 11}" y="30" width="22" height="60" fill="transparent"/><circle cx="${x(v)}" cy="60" r="${stop ? 9 : 6}" fill="${stop ? "#f5b700" : "#fff"}" stroke="#1d3f8f" stroke-width="3"/><text x="${x(v)}" y="${stop ? 32 : 86}" font-size="${n > 26 ? 9 : 12}" text-anchor="middle" font-weight="800" fill="#1d2b4f">${v}</text></g>`;
      }
      $("#scene").replaceChildren(el("div", { html: `<svg viewBox="0 0 ${W} 100">${s}</svg>` }));
      $$("#scene [data-v]").forEach((e) => (e.onclick = () => {
        const v = +e.dataset.v; if (!live(g) || g.answered) return;
        if (v === ans) { g.answered = true; e.querySelector("circle").setAttribute("fill", "#2e9e5b"); sfx.pop(); this.write(g); }
        else miss(g, "stops_hint", tx(`It stops every ${g.k} stations. Count ${g.k} from ${known[3]}.`, `${g.k}えきごとに とまるよ。${known[3]}から ${g.k} かぞえてね。`));
      }));
    } else {
      $("#scene").replaceChildren(el("div", { class: "seq", style: "--c:#1d3f8f" }, ...known.map((v) => el("span", { style: "--c:#1d3f8f;width:auto;padding:0 10px;border-radius:10px" }, String(v))), el("span", { class: "q", style: "width:auto;padding:0 10px;border-radius:10px" }, "?")));
      const opts = shuffle([ans, ans + (g.back ? -1 : 1), ans + step, ans - (g.back ? -1 : 1)].filter((v, i, a) => v >= 0 && a.indexOf(v) === i)).slice(0, 3);
      if (!opts.includes(ans)) opts[0] = ans;
      $("#controls").replaceChildren(...shuffle(opts).map((v) => el("button", { class: "btn alt big", onclick: () => {
        if (!live(g) || g.answered) return;
        if (v === ans) { g.answered = true; sfx.pop(); this.write(g); } else miss(g, "stops_hint", tx(`Look at how far each stop is from the last one.`, `となりの えきと いくつ ちがうか みてね。`));
      } }, String(v))));
    }
    say("stops_intro", tx(`This Nozomi only stops at some stations: ${known.join(", ")}... Where does it stop next?`, `この のぞみは とまる えきが きまっているよ。${known.join("、")}… つぎは どこ？`));
  },
  write(g) {
    if (!live(g)) return;
    const a = g.seq[3], b = g.seq[4];
    const parts = [a, g.back ? "−" : "+", { b: g.k }, "=", { b }];
    shorthand(g, { parts, voice: "stops_write", html: tx("Shorthand: how big is each jump?", "メモ: 1かいの ジャンプは いくつ？"),
      onDone: () => win(g, { parts: [a, g.back ? "−" : "+", g.k, "=", b], voice: "stops_win", ahaKind: "skip",
        why: [`It jumps ${g.k} every time${g.back ? ", going back" : ""}. Counting in jumps is the start of times tables.`, `いつも ${g.k}ずつ ${g.back ? "もどる" : "すすむ"}よ。とびとびに かぞえるのは かけざんの はじまり。`] }) });
  }
};

/* =====================================================================
   6. YAMATOJI LINE — Lay the track (number line, length)
   ===================================================================== */
MODES.track = {
  gen(d) {
    if (d <= 2) { const n = d === 1 ? rnd(12, 35) : rnd(30, 79); return { a: 0, b: n, pieces: [10, 1], unit: "", key: "0-" + n }; }
    if (d <= 4) { const a = rnd(10, 50), b = a + rnd(d === 3 ? 6 : 15, d === 3 ? 30 : 49); return { a, b, pieces: [10, 1], unit: "", key: a + "-" + b }; }
    if (d <= 6) { const a = d === 5 ? 0 : rnd(100, 400), b = a + rnd(120, 560); return { a, b, pieces: [100, 10, 1], unit: "m", key: a + "-" + b }; }
    const b = rnd(105, 290 + d * 20); return { a: 0, b, pieces: [100, 10, 1], unit: "cm", key: "cm" + b };
  },
  play(g) {
    Object.assign(g, freshProblem("track", this.gen, g.d));
    const laid = []; const sum = () => g.a + laid.reduce((x, y) => x + y, 0);
    const lo = g.a, hi = g.b, W = 360;
    const draw = () => {
      const span = Math.max(hi - lo, 1), X = (v) => 20 + ((v - lo) / span) * (W - 60);
      let s = `<rect x="0" y="0" width="${W}" height="120" fill="#eaf6ee" rx="10"/>`;
      s += `<line x1="20" y1="80" x2="${W - 40}" y2="80" stroke="#c9d6c9" stroke-width="10" stroke-dasharray="2 6"/>`;
      let pos = lo; laid.forEach((p, i) => { const x1 = X(pos), x2 = X(Math.min(pos + p, hi + span)); s += `<rect x="${x1}" y="74" width="${Math.max(2, x2 - x1 - 1)}" height="12" rx="3" fill="${p >= 100 ? "#1d6fd6" : p >= 10 ? "#2e9e5b" : "#f08a24"}"/>`; pos += p; });
      s += `<g transform="translate(${X(hi)} 0)"><rect x="-6" y="18" width="62" height="30" rx="6" fill="#fff" stroke="#2e9e5b" stroke-width="3"/><text x="25" y="38" font-size="13" text-anchor="middle" font-weight="800" fill="#1d2b4f">${hi}${g.unit}</text><line x1="0" y1="48" x2="0" y2="92" stroke="#2e9e5b" stroke-width="3"/></g>`;
      s += `<text x="20" y="108" font-size="13" font-weight="800" fill="#1d2b4f">${lo}${g.unit}</text>`;
      const cur = sum(); s += `<text x="${Math.min(W - 70, X(Math.min(cur, hi)))}" y="66" font-size="14" text-anchor="middle" font-weight="800" fill="#1556a8">▼ ${cur}${g.unit}</text>`;
      $("#scene").replaceChildren(el("div", { html: `<svg viewBox="0 0 ${W} 120">${s}</svg>` }), el("div", { class: "row" }, art("yamatoji_lead", "it-t")));
    };
    const ctl = el("div", { class: "controls" });
    const name = (p) => (g.unit === "cm" ? (p === 100 ? "1 m" : p + " cm") : p + (g.unit || ""));
    g.pieces.forEach((p) => ctl.append(el("button", { class: "btn", style: `background:${p >= 100 ? "#1d6fd6" : p >= 10 ? "#2e9e5b" : "#f08a24"}`, onclick: () => {
      if (!live(g)) return; laid.push(p); sfx.clack(); draw();
      const s2 = sum();
      if (s2 === g.b) this.write(g, laid);
      else if (s2 > g.b) { miss(g, "track_over", tx(`Oops, ${s2}${g.unit} goes past the station. Take a piece back.`, `${s2}${g.unit}で えきを こえちゃった。1こ もどそう。`)); }
    } }, "+ ", name(p))));
    ctl.append(el("button", { class: "btn alt", onclick: () => { if (!live(g)) return; laid.pop(); sfx.tap(); draw(); } }, "↩ ", T("undo")));
    $("#controls").replaceChildren(ctl);
    draw();
    if (g.unit === "cm") say("track_cm", tx(`Plarail-size track! Build exactly ${g.b} cm. A big piece is 1 metre, that's 100 cm.`, `ちょうど ${g.b}cm つくろう。おおきい レールは 1m、つまり 100cm だよ。`));
    else if (g.a) say("track_gap", tx(`The track already reaches ${g.a}${g.unit}. The station is at ${g.b}${g.unit}. Fill the gap exactly!`, `レールは ${g.a}${g.unit}まで できているよ。えきは ${g.b}${g.unit}。ちょうど つなごう！`));
    else say("track_intro", tx(`Lay track to the station at ${g.b}${g.unit}. Use long and short pieces. Land exactly on it!`, `${g.b}${g.unit}の えきまで レールを しこう。ながいのと みじかいの。ぴったり とまってね！`));
  },
  write(g, laid) {
    if (!live(g)) return;
    const gap = g.b - g.a;
    const cnt = {}; laid.forEach((p) => (cnt[p] = (cnt[p] || 0) + 1));
    if (g.unit === "cm") {
      const m = Math.floor(g.b / 100), cm = g.b % 100;
      const parts = [{ b: m }, { w: "m" }, { b: cm }, { w: "cm" }, "=", { b: g.b }, { w: "cm" }];
      shorthand(g, { parts, voice: "track_write_cm", html: tx("Shorthand: metres and centimetres. 1 m is 100 cm.", "メモ: m と cm。1m は 100cm。"),
        onDone: () => win(g, { parts: [m, { w: "m" }, cm, { w: "cm" }, "=", g.b, { w: "cm" }], voice: "track_win_cm", ahaKind: "metre", why: [`${m} m ${cm} cm is ${g.b} cm, because every metre is 100 cm.`, `${m}m ${cm}cm は ${g.b}cm。1m が 100cm だからね。`] }) });
      return;
    }
    if (!g.a) {
      const parts = []; g.pieces.forEach((p) => { if (cnt[p]) { if (parts.length) parts.push("+"); parts.push({ b: cnt[p] * p }); } });
      parts.push("=", { b: g.b });
      shorthand(g, { parts, voice: "track_write", html: tx("Shorthand: how far did each kind of piece go?", "メモ: それぞれの レールで どれだけ すすんだ？"),
        onDone: () => win(g, { parts: parts.map((x) => (x.b != null ? x.b : x)), voice: "track_win", ahaKind: "numline", why: [`The long pieces made the tens and the short ones made the ones: ${g.b}${g.unit}.`, `ながい レールが じゅうのくらい、みじかいのが いちのくらい。あわせて ${g.b}${g.unit}。`] }) });
    } else {
      const parts = [g.b, "−", g.a, "=", { b: gap }];
      shorthand(g, { parts, voice: "track_write_gap", html: tx("Shorthand: the gap is the far number take away the near number.", "メモ: あいだの ながさは、とおい かず ひく ちかい かず。"),
        onDone: () => win(g, { parts: [g.b, "−", g.a, "=", gap], voice: "track_win_gap", ahaKind: "gap", why: [`You added ${gap}${g.unit} of track. Finding a gap is the same as taking away: ${g.b} − ${g.a} = ${gap}.`, `${gap}${g.unit} たしたね。あいだを みつけるのは ひきざんと おなじ: ${g.b} − ${g.a} = ${gap}。`] }) });
    }
  }
};

/* =====================================================================
   7. YAMANOTE LINE — Count the doors (multiplication)
   ===================================================================== */
function carSvg(n, k, lit, line = "#7cb733") {
  const per = Math.min(n, 6), rows = Math.ceil(n / per), CW = 58, CH = 40, W = per * (CW + 4) + 8, H = rows * (CH + 26) + 4;
  let s = "";
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / per), c = i % per, x = 6 + c * (CW + 4), y = 4 + r * (CH + 26);
    s += `<g data-car="${i}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${CW}" height="${CH}" rx="7" fill="${lit[i] ? "#f2fbe6" : "#e9eef5"}" stroke="#8a9ab3" stroke-width="2"/><rect x="${x}" y="${y + 6}" width="${CW}" height="5" fill="${line}"/>`;
    for (let j = 0; j < k; j++) { const dx = x + ((j + 0.5) * CW) / k - 4; s += `<rect x="${dx}" y="${y + 14}" width="8" height="22" rx="2" fill="${lit[i] ? "#2e9e5b" : "#b7c3d6"}"/>`; }
    if (lit[i]) s += `<text x="${x + CW / 2}" y="${y + CH + 18}" font-size="14" text-anchor="middle" font-weight="800" fill="#1d2b4f">${lit[i]}</text>`;
    s += "</g>";
  }
  return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
}
MODES.doors = {
  gen(d) {
    let c, k, type = "count";
    if (d === 1) { c = rnd(2, 3); k = rnd(2, 4); } else if (d === 2) { c = rnd(2, 5); k = rnd(2, 5); }
    else if (d === 3) { k = rnd(2, 5); c = rnd(3, 9); } else if (d === 4) { k = rnd(6, 9); c = rnd(2, 9); }
    else if (d === 5) { k = rnd(2, 9); c = rnd(2, 9); type = "missing"; }
    else { k = rnd(2, d >= 7 ? 9 : 5); c = rnd(11, d >= 7 ? 16 : 13); type = "big"; }
    return { c, k, type, key: `${type}${c}x${k}` };
  },
  play(g) {
    Object.assign(g, freshProblem("doors", this.gen, g.d));
    g.lit = Array(g.c).fill(0); g.count = 0;
    if (g.type === "missing") {
      g.shown = 1; g.lit = [];
      const total = g.c * g.k;
      const draw = () => { $("#scene").replaceChildren(el("div", { html: carSvg(g.shown, g.k, Array.from({ length: g.shown }, (_, i) => (i + 1) * g.k)) })); };
      draw();
      $("#controls").replaceChildren(
        el("button", { class: "btn", onclick: () => { if (!live(g) || g.shown >= 16) return; g.shown++; sfx.clack(); draw(); } }, "+ ", T("aCar")),
        el("button", { class: "btn alt", onclick: () => { if (!live(g) || g.shown <= 1) return; g.shown--; sfx.tap(); draw(); } }, "− ", T("aCar")),
        el("button", { class: "btn go", onclick: () => {
          if (!live(g)) return; const doors = g.shown * g.k;
          if (doors === total) this.write(g); else miss(g, doors < total ? "doors_more" : "doors_less", tx(`That's ${doors} doors. We need ${total}.`, `いまは ドアが ${doors}こ。${total}こに しよう。`));
        } }, T("depart")));
      say("doors_missing", tx(`The platform has ${total} door marks. Each car has ${g.k} doors. How many cars fit the marks?`, `ホームに ドアの しるしが ${total}こ。1りょうに ドアは ${g.k}こ。なんりょう いるかな？`));
      return;
    }
    const draw = () => {
      $("#scene").replaceChildren(el("div", { html: carSvg(g.c, g.k, g.lit) }));
      $$("#scene [data-car]").forEach((e) => (e.onclick = () => {
        const i = +e.dataset.car; if (!live(g) || g.lit[i]) return;
        if (g.type !== "big" && i !== g.lit.filter(Boolean).length) { hint(g, "doors_order", tx("Count the cars in order, from the front.", "まえから じゅんばんに かぞえよう。")); return; }
        g.count += g.k; g.lit[i] = g.count; sfx.pop(); if (g.type !== "big") sayNum(g.count); draw();
        if (g.lit.every(Boolean)) this.write(g);
      }));
    };
    draw();
    if (g.type === "big") {
      $("#controls").replaceChildren(el("button", { class: "btn", onclick: () => { if (!live(g)) return; g.lit = g.lit.map((v, i) => (i < 10 ? (i + 1) * g.k : v)); g.count = 10 * g.k; sfx.clack(); draw(); g.tenDone = true; } }, T("tenCars")));
      say("doors_big", tx(`A long Yamanote train: ${g.c} cars, ${g.k} doors each. Tap "10 cars at once", then count the rest.`, `${g.c}りょうの やまのてせん。1りょうに ドア ${g.k}こ。「10りょう まとめて」を おして、のこりを かぞえよう。`));
    } else say("doors_intro", tx(`Every Yamanote car has ${g.k} doors. Tap each car to count the doors.`, `やまのてせんは 1りょうに ドアが ${g.k}こ。くるまを タップして かぞえよう。`));
  },
  write(g) {
    if (!live(g)) return;
    const t = g.c * g.k, ja = S.lang === "ja";
    // Japanese schools write (amount in one group) × (number of groups); English usually groups first.
    if (g.type === "big") {
      const parts = [{ b: 10 * g.k }, "+", { b: (g.c - 10) * g.k }, "=", { b: t }];
      shorthand(g, { parts, voice: "doors_write_big", html: tx("Shorthand: doors on the first 10 cars, plus doors on the rest.", "メモ: さいしょの 10りょうの ドアと、のこりの ドア。"),
        onDone: () => win(g, { parts: ja ? [g.k, "×", g.c, "=", t] : [g.c, "×", g.k, "=", t], voice: "doors_win_big", ahaKind: "times_big",
          why: [`${g.c} × ${g.k}: 10 cars give ${10 * g.k} doors, ${g.c - 10} more cars give ${(g.c - 10) * g.k}. Splitting into tens makes big times easy.`, `${g.k} × ${g.c}: 10りょうで ${10 * g.k}こ、のこり ${g.c - 10}りょうで ${(g.c - 10) * g.k}こ。10の まとまりに わけると かんたん。`] }) });
      return;
    }
    const parts = ja ? [{ b: g.k }, "×", { b: g.c }, "=", { b: t }] : [{ b: g.c }, "×", { b: g.k }, "=", { b: t }];
    const help = ja ? "1りょうの ドアの かず × なんりょう = ぜんぶ" : "cars × doors on each car = all the doors";
    shorthand(g, { parts, help, voice: g.type === "missing" ? "doors_write_missing" : "doors_write", html: tx("The conductor's shorthand for counting the same amount again and again is ×.", "おなじ かずを なんかいも たす ときの メモが「×」だよ。"),
      onDone: () => win(g, { parts: parts.map((x) => (x.b != null ? x.b : x)), voice: "doors_win", ahaKind: "times",
        why: [`${g.c} cars with ${g.k} doors each: ${Array(g.c).fill(g.k).join(" + ")} = ${t}. "×" is the quick way to write it.`, `${g.k}こずつ ${g.c}りょう: ${Array(g.c).fill(g.k).join(" + ")} = ${t}。それを みじかく かくのが「×」。`] }) });
  }
};

/* =====================================================================
   8. YAMANOTE LINE — Fair lines at the doors (division)
   ===================================================================== */
MODES.share = {
  gen(d) {
    let k, q, r = 0;
    if (d === 1) { k = rnd(2, 3); q = rnd(2, 4); } else if (d === 2) { k = rnd(2, 4); q = rnd(2, 6); }
    else if (d === 3) { k = rnd(2, 5); q = rnd(3, 8); } else if (d === 4) { k = rnd(2, 5); q = rnd(2, 6); r = rnd(1, k - 1); }
    else if (d === 5) { k = rnd(3, 9); q = rnd(3, 9); } else if (d === 6) { k = rnd(3, 9); q = rnd(3, 9); r = rnd(1, k - 1); }
    else { k = rnd(2, 6); q = rnd(10, 16); r = Math.random() < 0.5 ? rnd(1, k - 1) : 0; }
    const N = k * q + r; return { k, q, r, N, key: `${N}/${k}` };
  },
  play(g) {
    Object.assign(g, freshProblem("share", this.gen, g.d));
    g.lines = Array(g.k).fill(0); g.wait = g.N;
    const draw = () => {
      const W = 360, colW = (W - 20) / g.k, maxQ = Math.max(...g.lines, 1);
      const ph = Math.min(18, 160 / Math.max(maxQ, 6));
      let s = `<rect x="0" y="0" width="${W}" height="34" rx="6" fill="#7cb733"/>`;
      for (let i = 0; i < g.k; i++) {
        const x = 10 + i * colW + colW / 2;
        s += `<rect x="${x - 14}" y="4" width="28" height="26" rx="3" fill="#fff" stroke="#1d2b4f" stroke-width="2"/><text x="${x}" y="23" font-size="12" text-anchor="middle" font-weight="800">${i + 1}</text>`;
        for (let j = 0; j < g.lines[i]; j++) s += `<circle cx="${x}" cy="${46 + j * ph}" r="${Math.min(7, ph / 2)}" fill="${["#f08a24", "#1d6fd6", "#e5484d", "#2e9e5b"][j % 4]}"/>`;
        s += `<text x="${x}" y="${50 + maxQ * ph + 8}" font-size="14" text-anchor="middle" font-weight="800" fill="#1d2b4f">${g.lines[i]}</text>`;
      }
      const H = 64 + maxQ * ph;
      $("#scene").replaceChildren(el("div", { html: `<svg viewBox="0 0 ${W} ${H}">${s}</svg>` }), el("div", { class: "eq" }, el("span", { class: "word" }, tx("Still waiting:", "まっている ひと:")), String(g.wait)));
    };
    draw();
    const deal = el("button", { class: "btn big", onclick: () => {
      if (!live(g)) return;
      if (g.wait < g.k) { miss(g, "share_left", tx(`Only ${g.wait} left, not enough for every door. They wait for the next train!`, `あと ${g.wait}にん。ぜんぶの ドアには たりないね。つぎの でんしゃを まとう！`)); return this.write(g); }
      g.lines = g.lines.map((x) => x + 1); g.wait -= g.k; sfx.pop(); draw();
      if (g.wait === 0) this.write(g);
    } }, "👥 ", T("oneEach"));
    $("#controls").replaceChildren(deal);
    say("share_intro", tx(`${g.N} people want to ride. Make ${g.k} fair lines, one at each door. Send one person to every door each time.`, `${g.N}にんが のりたいよ。ドア ${g.k}こに おなじ かずずつ ならべよう。1かいに 1にんずつ。`));
  },
  write(g) {
    if (!live(g) || g.writing) return; g.writing = true;
    const parts = [g.N, "÷", g.k, "=", { b: g.q }];
    if (g.r) parts.push({ w: tx("r", "あまり") }, { b: g.r });
    shorthand(g, { parts, voice: g.r ? "share_write_rem" : "share_write", html: tx("Shorthand: ÷ means sharing out fairly. How many in each line?", "メモ: 「÷」は おなじ かずずつ わけること。1れつに なんにん？"),
      onDone: () => win(g, { parts: parts.map((x) => (x.b != null ? x.b : x)), voice: g.r ? "share_win_rem" : "share_win", ahaKind: g.r ? "remainder" : "divide",
        why: g.r ? [`${g.N} ÷ ${g.k} = ${g.q}, with ${g.r} left over for the next train. Check: ${g.k} × ${g.q} + ${g.r} = ${g.N}.`, `${g.N} ÷ ${g.k} = ${g.q} あまり ${g.r}。たしかめ: ${g.q} × ${g.k} + ${g.r} = ${g.N}。`]
          : [`${g.N} ÷ ${g.k} = ${g.q}. It's times backwards: ${g.k} × ${g.q} = ${g.N}.`, `${g.N} ÷ ${g.k} = ${g.q}。かけざんの ぎゃく: ${g.q} × ${g.k} = ${g.N}。`] }) });
  }
};

/* =====================================================================
   9. YAMATOJI LINE — Departure clock (time)
   ===================================================================== */
const pad2 = (n) => String(n).padStart(2, "0");
function clockSvg(h, m) {
  let s = `<circle cx="100" cy="100" r="92" fill="#fff" stroke="#2e9e5b" stroke-width="8"/>`;
  for (let i = 0; i < 60; i++) { const a = (i / 60) * 2 * Math.PI, r1 = i % 5 ? 82 : 76; s += `<line x1="${100 + 86 * Math.sin(a)}" y1="${100 - 86 * Math.cos(a)}" x2="${100 + r1 * Math.sin(a)}" y2="${100 - r1 * Math.cos(a)}" stroke="#1d2b4f" stroke-width="${i % 5 ? 1.5 : 3}"/>`; }
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * 2 * Math.PI; s += `<text x="${100 + 62 * Math.sin(a)}" y="${106 - 62 * Math.cos(a)}" font-size="17" text-anchor="middle" font-weight="800" fill="#1d2b4f">${i}</text>`; }
  const ha = (((h % 12) + m / 60) / 12) * 360, ma = (m / 60) * 360;
  s += `<line x1="100" y1="100" x2="100" y2="52" stroke="#1d2b4f" stroke-width="9" stroke-linecap="round" transform="rotate(${ha} 100 100)"/>`;
  s += `<line x1="100" y1="100" x2="100" y2="24" stroke="#e5484d" stroke-width="5" stroke-linecap="round" transform="rotate(${ma} 100 100)"/><circle cx="100" cy="100" r="7" fill="#1d2b4f"/>`;
  return `<svg viewBox="0 0 200 200" style="max-width:280px;margin:0 auto">${s}</svg>`;
}
MODES.clock = {
  gen(d) {
    const h = rnd(1, 12);
    if (d === 1) return { type: "set", h, m: 0, key: `s${h}:00` };
    if (d === 2) { const m = pick([0, 30]); return { type: pick(["set", "read"]), h, m, key: `${h}:${m}` + rnd(0, 1) }; }
    if (d === 3) { const m = 5 * rnd(0, 11); return { type: pick(["set", "read"]), h, m, key: `${h}:${m}` }; }
    if (d === 4) { const m = rnd(0, 59); return { type: pick(["set", "read"]), h, m, key: `${h}:${m}` }; }
    if (d <= 6) { const m = 5 * rnd(0, d === 5 ? 6 : 11), ride = 5 * rnd(2, d === 5 ? 5 : 9); return { type: "trip", h, m, ride, key: `t${h}:${m}+${ride}` }; }
    if (d === 7) { const H = rnd(13, 23), m = 5 * rnd(0, 11); return { type: "pm", h: H, m, key: `p${H}:${m}` }; }
    const m = 5 * rnd(0, 11), ride = 5 * rnd(10, 30); return { type: "trip", h, m, ride, key: `T${h}:${m}+${ride}` };
  },
  play(g) {
    Object.assign(g, freshProblem("clock", this.gen, g.d));
    const step = g.d >= 4 && g.type !== "trip" ? 1 : 5;
    if (g.type === "read") {
      $("#scene").replaceChildren(el("div", { html: clockSvg(g.h, g.m) }));
      say("clock_read", tx("What time does this Yamatoji Rapid leave? Read the clock.", "この やまとじかいそくは なんじに でる？ とけいを よんでね。"));
      return this.write(g);
    }
    let H = 12, M = 0;
    const target = g.type === "trip" ? (() => { const t = g.h * 60 + g.m + g.ride; return { h: ((Math.floor(t / 60) - 1) % 12) + 1, m: t % 60 }; })() : { h: g.type === "pm" ? g.h - 12 : g.h, m: g.m };
    g.target = target;
    const board = el("div", { class: "card", style: "background:#1d2b4f;color:#f5b700;text-align:center;font-size:24px;font-weight:800" });
    if (g.type === "trip") board.innerHTML = tx(`Departs ${g.h}:${pad2(g.m)} · to Nara ${g.ride} min`, `${g.h}:${pad2(g.m)} はつ · ならまで ${g.ride}ふん`);
    else board.textContent = `${tx("Departs", "はっしゃ")} ${g.h}:${pad2(g.m)}`;
    const draw = () => $("#scene").replaceChildren(board, el("div", { html: clockSvg(H, M) }), el("div", { class: "eq" }, `${H}:${pad2(M)}`));
    if (g.type === "trip") { H = g.h; M = g.m; }
    draw();
    const mv = (dm) => () => { if (!live(g)) return; let t = (H % 12) * 60 + M + dm; t = ((t % 720) + 720) % 720; H = Math.floor(t / 60) || 12; M = t % 60; sfx.tap(); draw(); };
    const ctl = el("div", { class: "controls" },
      el("button", { class: "btn alt small", onclick: mv(-60) }, T("hourMinus")), el("button", { class: "btn alt small", onclick: mv(60) }, T("hourPlus")),
      el("button", { class: "btn alt small", onclick: mv(-step) }, `− ${step} ${T("min")}`), el("button", { class: "btn alt small", onclick: mv(step) }, `+ ${step} ${T("min")}`),
      el("button", { class: "btn go", onclick: () => {
        if (!live(g)) return;
        if (H === target.h && M === target.m) this.write(g);
        else miss(g, "clock_hint", tx(`The clock says ${H}:${pad2(M)}. The short hand shows the hour, the long hand the minutes.`, `いまは ${H}:${pad2(M)}。みじかい はりが「じ」、ながい はりが「ふん」だよ。`));
      } }, T("setIt")));
    $("#controls").replaceChildren(ctl);
    if (g.type === "trip") say("clock_trip", tx(`The train leaves at ${g.h}:${pad2(g.m)} and takes ${g.ride} minutes to Nara. Move the clock to when it arrives!`, `${g.h}:${pad2(g.m)}に でて、ならまで ${g.ride}ふん。つく じかんに とけいを あわせよう！`));
    else if (g.type === "pm") say("clock_pm", tx(`Timetables use 24-hour time. ${g.h}:${pad2(g.m)} is in the afternoon. Set the clock!`, `じこくひょうは 24じかんで かくよ。${g.h}:${pad2(g.m)}は ごご。とけいを あわせよう！`));
    else say("clock_set", tx(`Set the platform clock to ${g.h}:${pad2(g.m)}, when the train leaves.`, `ホームの とけいを ${g.h}:${pad2(g.m)}に あわせよう。`));
  },
  write(g) {
    if (!live(g)) return;
    const t = g.target || { h: g.h, m: g.m };
    let parts, why, voice = "clock_write";
    if (g.type === "trip") { parts = [`${g.h}:${pad2(g.m)}`, "+", g.ride, { w: T("min") }, "=", { b: t.h }, ":", { b: pad2(t.m) }]; why = [`Leaving at ${g.h}:${pad2(g.m)} and riding ${g.ride} minutes gets you to Nara at ${t.h}:${pad2(t.m)}.${g.m + g.ride >= 60 ? " Past 60 minutes, the hour moves on by one." : ""}`, `${g.h}:${pad2(g.m)}に でて ${g.ride}ふん のると、ならに ${t.h}:${pad2(t.m)}に つくよ。${g.m + g.ride >= 60 ? "60ぷんを こえると「じ」が 1つ すすむ。" : ""}`]; voice = "clock_write_trip"; }
    else if (g.type === "pm") { parts = [`${g.h}:${pad2(g.m)}`, "=", { w: tx("afternoon", "ごご") }, { b: g.h - 12 }, ":", { b: pad2(g.m) }]; why = [`${g.h}:${pad2(g.m)} take away 12 hours is ${g.h - 12}:${pad2(g.m)} in the afternoon.`, `${g.h}から 12を ひくと ごご ${g.h - 12}じ。`]; voice = "clock_write_pm"; }
    else { parts = [{ b: g.h }, ":", { b: pad2(g.m) }]; why = [`The short hand points to ${g.h}, the long hand to ${g.m} minutes: ${g.h}:${pad2(g.m)}.`, `みじかい はりは ${g.h}、ながい はりは ${g.m}ふん: ${g.h}:${pad2(g.m)}。`]; }
    shorthand(g, { parts, voice, html: tx("Write the time like a timetable: hours, then minutes.", "じこくひょうの ように かこう: じ、それから ふん。"),
      onDone: () => win(g, { parts: parts.map((x) => (x && x.b != null ? x.b : x)), voice: "clock_win", ahaKind: "clock" + g.type, why }) });
  }
};

/* =====================================================================
   10. OSAKA LOOP LINE — Ticket machine (yen)
   ===================================================================== */
const COIN = {
  1: ["#d9dde3", "#9aa3ad", 26], 5: ["#e8c25a", "#a88625", 30, true], 10: ["#c7794a", "#8a4c2a", 32], 50: ["#d9dde3", "#9aa3ad", 30, true], 100: ["#d9dde3", "#8a939e", 34], 500: ["#e5c46a", "#a88625", 38]
};
function coinSvg(v) {
  if (v === 1000) return `<svg viewBox="0 0 96 52"><rect x="2" y="2" width="92" height="48" rx="5" fill="#cfe3c8" stroke="#5e8a52" stroke-width="2"/><circle cx="70" cy="26" r="14" fill="#b6d1ac"/><text x="30" y="33" font-size="18" text-anchor="middle" font-weight="800" fill="#2f4f28">1000</text></svg>`;
  const [f, st, r, hole] = COIN[v];
  return `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="${r}" fill="${f}" stroke="${st}" stroke-width="3"/>${hole ? `<circle cx="40" cy="40" r="6" fill="#fff" stroke="${st}"/>` : ""}<text x="40" y="${hole ? 66 : 47}" font-size="${v >= 100 ? 18 : 20}" text-anchor="middle" font-weight="800" fill="#3a2a10">${v}</text></svg>`;
}
const FARES = [140, 170, 190, 200, 230, 270, 310, 370, 410, 470, 580, 690, 760, 860, 990];
MODES.ticket = {
  gen(d) {
    if (d === 1) { const f = pick([120, 140, 150, 170, 190]); return { type: "pay", fare: f, coins: [100, 10], key: "p" + f }; }
    if (d === 2) { const f = pick([140, 160, 170, 190, 230, 260, 280]); return { type: "pay", fare: f, coins: [100, 50, 10], key: "p" + f }; }
    if (d === 3) { const f = pick([140, 170, 190, 230, 270]); const child = Math.ceil(f / 2 / 10) * 10; return { type: "two", fare: f, child, total: f + child, coins: [100, 50, 10], key: "t" + f }; }
    if (d === 4) { const f = pick(FARES.filter((x) => x < 500)); return { type: "change", fare: f, paid: 500, coins: [100, 50, 10], key: "c" + f }; }
    if (d === 5) { const f = pick(FARES); return { type: "change", fare: f, paid: 1000, coins: [500, 100, 50, 10], key: "C" + f }; }
    const n = rnd(2, 4), f = pick(FARES.filter((x) => x * n < 2000)); return { type: "many", fare: f, n, paid: Math.ceil((f * n) / 1000) * 1000, coins: [500, 100, 50, 10], key: `m${n}x${f}` };
  },
  play(g) {
    Object.assign(g, freshProblem("ticket", this.gen, g.d));
    const tray = el("div", { class: "tray" }), put = [];
    const drawTray = () => tray.replaceChildren(...(put.length ? put.map((v, i) => el("button", { class: "coinbtn" + (v === 1000 ? " note" : ""), onclick: () => { put.splice(i, 1); sfx.tap(); drawTray(); }, html: coinSvg(v) })) : [el("span", { class: "sub" }, T("trayEmpty"))]));
    drawTray();
    const pad = el("div", { class: "coins" }, ...g.coins.map((v) => el("button", { class: "coinbtn" + (v === 1000 ? " note" : ""), "aria-label": v + " yen", onclick: () => { if (!live(g) || put.length >= 20) return; put.push(v); sfx.ticket(); drawTray(); }, html: coinSvg(v) })));
    const screenTxt = el("div", { class: "card", style: "background:#1d2b4f;color:#fff;text-align:center;font-size:22px;font-weight:800" });
    let want, prompt, vkey;
    if (g.type === "pay") { want = g.fare; screenTxt.textContent = `${tx("Fare", "うんちん")} ¥${g.fare}`; prompt = tx(`A Loop Line ticket costs ${g.fare} yen. Put in exactly ${g.fare} yen.`, `かんじょうせんの きっぷは ${g.fare}えん。ちょうど いれよう。`); vkey = "ticket_pay"; }
    else if (g.type === "two") { want = g.total; screenTxt.textContent = `${tx("Adult", "おとな")} ¥${g.fare} + ${tx("Child", "こども")} ¥${g.child}`; prompt = tx(`One adult ticket and one child ticket. Child fares are half. Pay for both!`, `おとな 1まいと こども 1まい。こどもは はんぶんの ねだん。2まいぶん はらおう！`); vkey = "ticket_two"; }
    else { want = g.paid - (g.type === "many" ? g.fare * g.n : g.fare); screenTxt.textContent = g.type === "many" ? `${g.n} × ¥${g.fare} · ${tx("paid", "いれた")} ¥${g.paid}` : `¥${g.fare} · ${tx("paid", "いれた")} ¥${g.paid}`; prompt = tx(`Someone paid ${g.paid} yen. You're the machine: give back the right change!`, `${g.paid}えん いれたよ。きみが きっぷうりば。おつりを かえそう！`); vkey = g.type === "many" ? "ticket_many" : "ticket_change"; }
    g.want = want; g.put = put;
    $("#scene").replaceChildren(screenTxt, el("div", { class: "sub", style: "text-align:center" }, g.type === "pay" || g.type === "two" ? T("trayPay") : T("trayChange")), tray, pad);
    $("#controls").replaceChildren(el("button", { class: "btn go big", onclick: () => {
      if (!live(g)) return;
      const sum = put.reduce((a, b) => a + b, 0);
      if (sum === want) this.write(g);
      else miss(g, sum < want ? "ticket_more" : "ticket_less", tx(`That's ${sum} yen. ${sum < want ? "A little more!" : "Too much, take some back."}`, `${sum}えん。${sum < want ? "もうすこし！" : "おおすぎるよ。もどそう。"}`));
    } }, "🎫 ", T("buy")));
    say(vkey, prompt);
  },
  write(g) {
    if (!live(g)) return;
    const coins = g.put.slice().sort((a, b) => b - a);
    let parts, why;
    if (g.type === "pay" || g.type === "two") {
      const groups = []; coins.forEach((c) => { const last = groups[groups.length - 1]; if (last && last.v === c) last.n++; else groups.push({ v: c, n: 1 }); });
      parts = []; groups.forEach((gr, i) => { if (i) parts.push("+"); parts.push({ b: gr.v * gr.n }); }); parts.push("=", { b: g.want });
      why = g.type === "two" ? [`${g.fare} + ${g.child} = ${g.total} yen for two tickets. Coins are place value you can hold: hundreds, fifties, tens.`, `${g.fare} + ${g.child} = ${g.total}えん。おかねは さわれる くらいだよ。100えん、50えん、10えん。`]
        : [`Your coins make ${g.want} yen exactly. 100-yen coins are the hundreds, 10-yen coins the tens!`, `ちょうど ${g.want}えん。100えんが ひゃくのくらい、10えんが じゅうのくらい！`];
    } else {
      const cost = g.type === "many" ? g.fare * g.n : g.fare;
      parts = g.type === "many" ? [g.paid, "−", g.n, "×", g.fare, "=", { b: g.want }] : [g.paid, "−", g.fare, "=", { b: g.want }];
      why = [`${g.paid} − ${cost} = ${g.want} yen of change. Change is a take-away sum in your pocket.`, `${g.paid} − ${cost} = ${g.want}えんの おつり。おつりは ひきざんだね。`];
    }
    shorthand(g, { parts, voice: g.type === "pay" || g.type === "two" ? "ticket_write" : "ticket_write_change", html: tx("The conductor's shorthand for the money.", "おかねの メモを かこう。"),
      onDone: () => win(g, { parts: parts.map((x) => (x.b != null ? x.b : x)), voice: "ticket_win", ahaKind: "yen" + g.type, why }) });
  }
};

/* =====================================================================
   11. SHINKANSEN — Green Cars (fractions)
   ===================================================================== */
MODES.fraction = {
  gen(d) {
    let den, m = 1, n;
    if (d === 1) { den = 2; n = pick([2, 4]); }
    else if (d === 2) { den = pick([3, 4]); n = den; }
    else if (d === 3) { den = rnd(3, 8); m = rnd(1, den - 1); n = den; }
    else if (d === 4) { den = pick([2, 3, 4]); n = den * rnd(2, 4); }
    else if (d === 5) { den = pick([2, 3, 4, 5, 8]); m = rnd(1, den - 1); n = den * rnd(2, Math.floor(16 / den) || 2); }
    else { den = 10; m = rnd(1, 9); n = 10; }
    if (n > 16) n = den * Math.floor(16 / den);
    return { den, m, n, key: `${m}/${den}of${n}` };
  },
  play(g) {
    Object.assign(g, freshProblem("fraction", this.gen, g.d));
    g.paint = Array(g.n).fill(false);
    const per = g.n / g.den, want = g.m * per;
    const draw = () => {
      const cols = Math.min(g.n, 8), CW = 40, gap = 3, grp = 8, rows = Math.ceil(g.n / cols);
      let s = "", W = 0;
      for (let i = 0; i < g.n; i++) {
        const r = Math.floor(i / cols), c = i % cols;
        const groupGap = Math.floor(i / per) - Math.floor((r * cols) / per);
        const xx = 4 + c * (CW + gap) + groupGap * grp, y = 4 + r * 56;
        W = Math.max(W, xx + CW + 6);
        s += `<g data-i="${i}" style="cursor:pointer"><path d="M${xx} ${y + 8}q0-8 8-8h${CW - 16}q8 0 8 8v30h-${CW}z" fill="${g.paint[i] ? "#2e9e5b" : "#fff"}" stroke="#1d3f8f" stroke-width="2.5"/><rect x="${xx + 6}" y="${y + 10}" width="${CW - 12}" height="9" rx="2" fill="${g.paint[i] ? "#bfe8c9" : "#bcd0f0"}"/><rect x="${xx}" y="${y + 26}" width="${CW}" height="4" fill="#1d3f8f"/>${g.paint[i] ? `<text x="${xx + CW / 2}" y="${y + 52}" font-size="11" text-anchor="middle" font-weight="800" fill="#237a46">G</text>` : ""}</g>`;
      }
      $("#scene").replaceChildren(el("div", { html: `<svg viewBox="0 0 ${W} ${rows * 56 + 4}">${s}</svg>` }));
      $$("#scene [data-i]").forEach((e) => (e.onclick = () => { if (!live(g)) return; const i = +e.dataset.i; g.paint[i] = !g.paint[i]; sfx.tap(); draw(); }));
    };
    draw();
    $("#controls").replaceChildren(el("button", { class: "btn go big", onclick: () => {
      if (!live(g)) return;
      const c = g.paint.filter(Boolean).length;
      if (c === want) this.write(g);
      else miss(g, "fraction_hint", per > 1 ? tx(`The train is in ${g.den} equal groups of ${per} cars. ${g.m} group${g.m > 1 ? "s" : ""} should be green.`, `でんしゃは ${per}りょうずつ ${g.den}グループ。${g.m}グループを みどりに しよう。`) : tx(`The train has ${g.den} equal cars. Paint ${g.m} of them.`, `でんしゃは ${g.den}りょう。そのうち ${g.m}りょうを ぬろう。`));
    } }, T("doneBtn")));
    const fr = `${g.m}/${g.den}`;
    say(per > 1 ? "fraction_set" : "fraction_intro", per > 1 ? tx(`This Shinkansen has ${g.n} cars. Make ${fr} of the train Green Cars. Tap cars to paint them.`, `${g.n}りょうの しんかんせん。その ${g.den}ぶんの${g.m}を グリーンしゃに しよう。`)
      : tx(`Make ${fr} of this Shinkansen into Green Cars. Tap to paint.`, `この しんかんせんの ${g.den}ぶんの${g.m}を グリーンしゃに しよう。タップで ぬってね。`));
  },
  write(g) {
    if (!live(g)) return;
    const per = g.n / g.den, ans = g.m * per;
    let parts, why;
    if (g.den === 10) { parts = [{ f: [{ b: g.m }, { b: 10 }] }, "=", "0.", { b: g.m }]; why = [`${g.m} out of 10 cars is ${g.m}/10, also written 0.${g.m}.`, `10りょうの うち ${g.m}りょう は ${g.m}/10、0.${g.m} とも かくよ。`]; }
    else if (per === 1) { parts = [{ f: [{ b: g.m }, { b: g.den }] }]; why = [`The train has ${g.den} equal parts and ${g.m} are green: ${g.m}/${g.den}. The bottom number counts the parts, the top counts the green ones.`, `${g.den}つに おなじに わけた うちの ${g.m}つ: ${g.den}ぶんの${g.m}。したの かずは ぜんぶの かず、うえは みどりの かず。`]; }
    else { parts = [{ f: [g.m, g.den] }, { w: tx("of", "の") }, g.n, "=", { b: ans }]; why = [`${g.n} cars in ${g.den} equal groups is ${per} each. ${g.m} group${g.m > 1 ? "s" : ""}: ${ans} cars.`, `${g.n}りょうを ${g.den}グループに わけると ${per}りょうずつ。${g.m}グループで ${ans}りょう。`]; }
    shorthand(g, { parts, voice: "fraction_write", html: tx("A fraction is the shorthand for part of a whole.", "ぶんすうは「ぜんたいの うちの いくつ」の メモだよ。"),
      onDone: () => win(g, { parts: parts.map((x) => (x && x.b != null ? x.b : x && x.f ? { f: x.f.map((y) => (y && y.b != null ? y.b : y)) } : x)), voice: "fraction_win", ahaKind: "frac" + (per > 1 ? "set" : g.den === 10 ? "tenth" : "part"), why }) });
  }
};
