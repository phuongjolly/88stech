// The Pinyin tools. The page works as text without this file; the dictionary (~390 KB) loads on first use.
import { Dict, mark, numbersToMarks, marksToNumbers } from "./zh-core.js";

const $ = (s, r = document) => r.querySelector(s);
const root = $("[data-tool]");
const T = JSON.parse($("#tool-strings").textContent);
const base = new URL("../", import.meta.url);
const tool = root.dataset.tool;
let used = false;
const use = () => { if (!used) { used = true; window.track?.("pinyin_tool_use", { tool, language: document.documentElement.lang }); } };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

/* ---------- shared ---------- */
let loading;
function dictionary() {
  return loading ||= (async () => {
    const get = async (f) => { const r = await fetch(new URL(`data/${f}?v=${T.v}`, base)); if (!r.ok) throw new Error(r.status); return r.json(); };
    const [d, g] = await Promise.all([get("dict.json"), get(`gloss.${T.gloss}.json`)]);
    const dict = new Dict(d); dict.setGloss(g); return dict;
  })().catch((e) => { loading = null; throw e; });
}
async function copy(text, btn) {
  if (!text) return;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
  }
  const old = btn.textContent; btn.textContent = T.copied; setTimeout(() => (btn.textContent = old), 1400);
}
// Reads Chinese aloud with a Mandarin voice on the device (online voices would send the text away), or syllable clips.
// One audio element for everything: iPhones only let an element that a tap has started play the next clip by itself.
let player, halt;
const playClips = async (list, onClip) => {
  halt?.();
  player ||= new Audio();
  let stopped = false;
  for (const [i, s] of list.entries()) {
    const done = new Promise((r) => { player.onended = player.onerror = () => r(); halt = () => { stopped = true; player.pause(); r(); }; });
    onClip?.(i);
    player.src = new URL(`audio/${s}.mp3`, base);
    try { await player.play(); } catch { break; }
    await done; if (stopped) break;
  }
  onClip?.(-1);
};
function speak(text, clips) {
  if (!text) return;
  const v = window.speechSynthesis?.getVoices().find((x) => x.localService && /^(zh|cmn)/i.test(x.lang) && !/HK|yue/i.test(x.lang));
  if (!v) return playClips(clips());
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "zh-CN"; u.voice = v; u.rate = 0.85; speechSynthesis.speak(u);
}
window.speechSynthesis?.getVoices();
const clipsOf = (dict, text) => dict.segment(text).flatMap(({ entry: e }) => (e ? e.syl.map((s, i) => s + (e.t[i] === "5" ? "1" : e.t[i])) : []));

/** Chinese text as words with Pinyin above and the meaning below. */
function reading(dict, text, box, style = "marks") {
  box.replaceChildren();
  for (const { text: t, entry: e } of dict.segment(text)) {
    if (!e) { for (const [i, part] of t.split("\n").entries()) { if (i) box.append(el("br")); if (part.trim()) box.append(el("span", "punct", part)); } continue; }
    const w = el("span", "word");
    w.append(el("span", "py", pin(dict, e, style)), el("span", "hz", t), el("span", "mean", dict.meaning(e)));
    $(".hz", w).lang = "zh-Hans"; if (T.gloss !== document.documentElement.lang) $(".mean", w).lang = T.gloss;
    if (e.l) w.append(el("span", "hsk", `HSK ${e.l === 7 ? "7–9" : e.l}`));
    box.append(w);
  }
}
const pin = (dict, e, style) => style === "marks" ? dict.pinyin(e).replace(/ (?=[aeoāáǎàēéěèōóǒò])/g, "'").replace(/ /g, "")
  : e.syl.map((s, i) => s.replace("v", "ü") + (style === "nums" ? e.t[i] : "")).join(" ");
const pinText = (dict, text, style) => dict.segment(text).map(({ text: t, entry: e }) => (e ? ` ${pin(dict, e, style)}` : t.replace(/[，。？！、；：“”（）]/g, (c) => ({ "，": ",", "。": ".", "？": "?", "！": "!", "、": ",", "；": ";", "：": ":", "“": ' "', "”": '"', "（": " (", "）": ")" }[c])))).join("").replace(/([("]) /g, "$1").replace(/^ +/gm, "").replace(/ {2,}/g, " ");

/* ---------- 1. type Chinese ---------- */
const kinds = {
  keyboard() {
    const out = $("#out"), py = $("#py"), list = $("#cands"), read = $("#reading"), status = $("#status");
    let cands = [], active = 0, trad = $("#trad").checked, all = false, timer;
    out.lang = trad ? "zh-Hant" : "zh-Hans";
    const show = (w) => (trad && dict ? dict.convert(w, "trad") : w);
    let dict;
    const warm = () => dictionary().then((d) => { dict = d; if (status.dataset.wait) { status.textContent = ""; delete status.dataset.wait; update(); } }, () => { status.textContent = T.offline; });
    for (const ev of ["focus", "pointerenter"]) py.addEventListener(ev, warm, { once: true });

    const insert = (w) => {
      const a = out.selectionStart ?? out.value.length, b = out.selectionEnd ?? a;
      out.setRangeText(show(w), a, b, "end"); refresh();
    };
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { if (dict) reading(dict, out.value, read); }, 120); };
    const commit = (i) => {
      const c = cands[i]; if (!c) return;
      insert(c.w); py.value = py.value.slice(c.end).replace(/^[' ]+/, ""); use(); update(); py.focus();
    };
    function update() {
      active = 0; all = false;
      if (py.value && !dict) { status.textContent = T.loading; status.dataset.wait = 1; warm(); return; }
      cands = dict ? dict.candidates(py.value) : [];
      status.textContent = py.value && !cands.length ? T.noMatch : "";
      draw();
    }
    function draw() {
      const n = all ? cands.length : 9;
      list.replaceChildren(...cands.slice(0, n).map((c, i) => {
        const li = el("li"), b = el("button", i === active ? "cand on" : "cand");
        b.type = "button"; b.dataset.i = i;
        const parts = c.parts || [c.entry];
        const hz = el("span", "hz", show(c.w)); hz.lang = trad ? "zh-Hant" : "zh-Hans";
        b.append(hz, el("span", "py", parts.map((e) => dict.pinyin(e).replace(/ /g, "")).join(" ")));
        if (c.entry) b.append(el("span", "mean", dict.meaning(c.entry)));
        if (i < 9) b.append(el("span", "n", i + 1));
        li.append(b); return li;
      }));
      if (cands.length > n) { const li = el("li"), b = el("button", "cand more", "⋯"); b.type = "button"; b.setAttribute("aria-label", T.more); b.dataset.more = 1; li.append(b); list.append(li); }
    }
    list.addEventListener("mousedown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.more) { all = true; draw(); } else commit(+b.dataset.i); });

    const PUNCT = { ",": "，", ".": "。", "?": "？", "!": "！", ":": "：", ";": "；", "(": "（", ")": "）" };
    py.addEventListener("input", (e) => {
      if (e.isComposing) return;
      // Phones send no key events, so read what was typed from the value.
      const m = py.value.match(/^(.*?)([ 1-9,.?!:;()]|\p{Script=Han}+)$/u);
      if (m) {
        const [, letters, last] = m; py.value = letters;
        if (/\p{Script=Han}/u.test(last)) { insert(last); return update(); }
        if (letters && !dict) { py.value = letters; return update(); }
        if (/[1-9]/.test(last)) { if (letters) commit(+last - 1); else insert(last); return; }
        if (last === " ") {
          if (letters) commit(active);
          else if (!/[，。？！：；（）]$/.test(out.value.slice(0, out.selectionStart))) insert(" "); // Chinese punctuation takes no space after it
          return;
        }
        while (py.value && cands.length) commit(0);
        insert(PUNCT[last]); return;
      }
      update();
    });
    py.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (e.key === "Enter") { e.preventDefault(); if (py.value) { insert(py.value); py.value = ""; update(); } else insert("\n"); }
      else if (e.key === "Escape") { py.value = ""; update(); }
      else if (e.key === "Backspace" && !py.value && out.value) { e.preventDefault(); const p = out.selectionStart; if (p > 0) { out.setRangeText("", p - 1, p, "end"); refresh(); } }
      else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && py.value && py.selectionStart === py.value.length && cands.length) {
        e.preventDefault(); active = Math.max(0, Math.min(8, cands.length - 1, active + (e.key === "ArrowRight" ? 1 : -1))); draw();
      }
    });
    out.addEventListener("input", () => { warm().then(refresh); });
    $("#copy").onclick = (e) => { copy(out.value, e.currentTarget); use(); };
    $("#speak").onclick = async () => { const d = await dictionary(); speak(out.value, () => clipsOf(d, out.value)); };
    $("#clear").onclick = () => { out.value = ""; py.value = ""; update(); refresh(); py.focus(); };
    $("#trad").onchange = async (e) => { trad = e.target.checked; dict = await dictionary(); out.value = dict.convert(out.value, trad ? "trad" : "simp"); out.lang = trad ? "zh-Hant" : "zh-Hans"; draw(); refresh(); };
  },

  /* ---------- 2. Chinese to Pinyin ---------- */
  converter() {
    const src = $("#src"), read = $("#reading"), res = $("#result"), status = $("#status");
    const style = () => $("input[name=style]:checked").value;
    let timer;
    const run = async () => {
      status.textContent = T.loading;
      let d; try { d = await dictionary(); } catch { status.textContent = T.offline; return; }
      status.textContent = "";
      res.value = pinText(d, src.value, style()); reading(d, src.value, read, style()); use();
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };
    src.addEventListener("input", later);
    src.addEventListener("focus", () => dictionary().catch(() => {}), { once: true });
    for (const r of root.querySelectorAll("input[name=style]")) r.onchange = run;
    $("#copy").onclick = (e) => { copy(res.value, e.currentTarget); use(); };
    $("#speak").onclick = async () => { const d = await dictionary(); speak(src.value, () => clipsOf(d, src.value)); };
    $("#clear").onclick = () => { src.value = ""; res.value = ""; read.replaceChildren(); src.focus(); };
  },

  /* ---------- 3. tone marks ---------- */
  marks() {
    const src = $("#src"), res = $("#result");
    const run = () => { res.value = numbersToMarks(src.value); };
    src.addEventListener("input", () => { run(); use(); });
    $("#copy").onclick = (e) => { copy(res.value, e.currentTarget); use(); };
    $("#tonums").onclick = () => { src.value = marksToNumbers(src.value); run(); src.focus(); };
    $("#clear").onclick = () => { src.value = ""; run(); src.focus(); };
    $("#vowels").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      src.setRangeText(b.textContent, src.selectionStart, src.selectionEnd, "end"); run(); src.focus(); use();
    });
  },

  /* ---------- 4. Pinyin chart ---------- */
  chart() {
    const chars = JSON.parse($("#chart-data").textContent), hzLang = /Hant/.test(document.documentElement.lang) ? "zh-Hant" : "zh-Hans";
    const key = (syl) => syl.replace("ü", "v"), samples = (syl) => (chars[key(syl)] || "").split(",");
    const toneButtons = (syl) => [1, 2, 3, 4].map((t) => {
      const x = el("button", "tone"), hz = el("span", "hz", samples(syl)[t - 1] || "–");
      x.type = "button"; x.dataset.say = key(syl) + t; hz.lang = hzLang;
      x.append(el("span", "py", mark(key(syl), t)), hz); return x;
    });
    const say = (syl) => { playClips([`${key(syl)}1`]); use(); };

    // Which syllables start or end with a letter: read off the full table.
    const table = $(".chart table"), heads = [...table.tHead.rows[0].cells].map((c) => c.textContent);
    const syllables = [...table.tBodies[0].rows].flatMap((r) => [...r.cells].slice(1).map((c, i) => ({ i: heads[i + 1], f: r.cells[0].textContent, s: c.textContent })).filter((x) => x.s));
    const family = (part, k) => syllables.filter((x) => part === "initials" ? (/^[yw]$/.test(k) ? x.i === "–" && x.s[0] === k : x.i === k) : x.f === k).map((x) => x.s).concat(part === "finals" && k === "i" ? family(part, "-i") : []);

    // A tap on a letter reads it and opens its syllables: under the row on a phone, at the side on a wide screen.
    for (const grid of document.querySelectorAll(".recite")) {
      const tiles = [...grid.querySelectorAll(".pt")], box = el("div", "pbox"), four = el("div", "ptones"), list = el("div", "chips2");
      box.append(four, list);
      const pick = (syl) => { four.replaceChildren(...toneButtons(syl)); for (const c of list.children) c.classList.toggle("on", c.textContent === syl); };
      const open = (tile) => {
        for (const x of tiles) { x.classList.toggle("on", x === tile); x.setAttribute("aria-expanded", x === tile); }
        list.replaceChildren(...family(grid.dataset.part, tile.dataset.k).map((s) => { const c = el("button", "", s); c.type = "button"; return c; }));
        pick(tile.dataset.s);
        let end = tile; while (end.nextElementSibling?.matches(".pt:not(.g)")) end = end.nextElementSibling;
        if (end.nextElementSibling !== box) end.after(box);
      };
      grid.addEventListener("click", (e) => {
        const tile = e.target.closest(".pt"), chip = e.target.closest(".chips2 button");
        if (tile) {
          if (tile.classList.contains("on") && !matchMedia("(min-width:800px)").matches) { box.remove(); tile.classList.remove("on"); tile.setAttribute("aria-expanded", "false"); } else open(tile);
          say(tile.dataset.s);
        } else if (chip) { pick(chip.textContent); say(chip.textContent); }
      });
      if (matchMedia("(min-width:800px)").matches) open(tiles[0]);
      const all = $(`[data-all="${grid.dataset.part}"]`);
      all.onclick = () => {
        if (all.classList.contains("busy")) return halt();
        all.classList.add("busy"); all.textContent = T.stop; use();
        playClips(tiles.map((x) => `${x.dataset.s}1`), (i) => {
          tiles.forEach((x, j) => x.classList.toggle("now", j === i));
          if (i < 0) { all.classList.remove("busy"); all.textContent = T.playAll; }
        });
      };
    }
    root.addEventListener("click", (e) => { if (e.target.closest("[data-say]")) { halt?.(); use(); } });
    const zhuyin = $("#zhuyin"), showZhuyin = () => root.classList.toggle("zy", zhuyin.checked);
    zhuyin.onchange = showZhuyin; showZhuyin();

    $(".chart").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      $(".chart .on")?.classList.remove("on"); b.classList.add("on");
      $("#panel").replaceChildren(...toneButtons(b.textContent)); say(b.textContent);
    });

    // Tone quiz
    const all = [...new Set(syllables.map((x) => key(x.s)))].filter((s) => samples(s).filter(Boolean).length === 4);
    const play = $("#quiz-play"), opts = $("#quiz-opts"), msg = $("#quiz-msg");
    let q, right = 0, total = 0, answered = true;
    play.onclick = () => {
      if (answered) {
        q = { s: all[Math.floor(Math.random() * all.length)], t: 1 + Math.floor(Math.random() * 4) }; answered = false; msg.textContent = "";
        opts.replaceChildren(...[1, 2, 3, 4].map((t) => { const b = el("button", "tone", mark(q.s, t)); b.type = "button"; b.dataset.t = t; return b; }));
        play.textContent = T.quizAgain;
      }
      playClips([q.s + q.t]); use();
    };
    opts.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || answered) return;
      answered = true; total++; const ok = +b.dataset.t === q.t; if (ok) right++;
      opts.children[q.t - 1].classList.add("good"); if (!ok) b.classList.add("bad");
      msg.textContent = `${ok ? T.quizRight : T.quizWrong} ${right}/${total}`; play.textContent = T.quizNext;
    });
  },
};
kinds[tool]();
