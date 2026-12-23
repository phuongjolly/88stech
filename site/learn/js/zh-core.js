// Pinyin input, tone marks and Chinese-to-Pinyin, without a server.
// Pure functions only, so scripts/test-zh.mjs can run them in Node.

const S = "a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nv nve o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo";
export const SYLLABLES = new Set(S.split(" "));
const ALIAS = { lue: "lve", nue: "nve" };
const isSyl = (x) => SYLLABLES.has(x) || x in ALIAS;
const canon = (x) => ALIAS[x] || x;

/* ---------- tone marks ---------- */
const MARKS = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", ü: "ǖǘǚǜ" };

/** mark("lv", 4) → "lǜ". Tone 5 or 0 is the neutral tone and gets no mark. */
export function mark(syl, tone) {
  const s = syl.replace(/u:|v/g, "ü").replace(/U:|V/g, "Ü");
  if (!(tone >= 1 && tone <= 4)) return s;
  const low = s.toLowerCase();
  let i = low.search(/[ae]/);
  if (i < 0) i = low.indexOf("ou");
  if (i < 0) for (let j = low.length - 1; j >= 0; j--) if (MARKS[low[j]]) { i = j; break; }
  if (i < 0) return s;
  const m = MARKS[low[i]][tone - 1];
  return s.slice(0, i) + (s[i] === low[i] ? m : m.toUpperCase()) + s.slice(i + 1);
}

/** "ni3 hao3, Bei3jing1" → "nǐ hǎo, Běijīng" */
export function numbersToMarks(text) {
  return text.replace(/((?:[a-zü]|u:)+)([0-5])/gi, (all, letters, tone) => {
    const s = letters.replace(/u:|ü/g, "v").replace(/U:|Ü/g, "V");
    for (let k = 0; k < s.length; k++) if (isSyl(s.slice(k).toLowerCase())) return s.slice(0, k).replace(/v/g, "ü").replace(/V/g, "Ü") + mark(s.slice(k), +tone);
    return /[aeiou]/i.test(s) && s.length < 7 ? mark(s, +tone) : all;
  });
}

const COMBINING = { "\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4 };
/** "nǐhǎo" → "ni3hao3" */
export function marksToNumbers(text) {
  return text.replace(/[\p{Script=Latin}\u0300-\u036f']+/gu, (word) => {
    let plain = ""; const tones = [];
    for (const ch of word.normalize("NFD")) {
      if (COMBINING[ch]) tones[plain.length - 1] = COMBINING[ch];
      else if (ch === "\u0308") plain = plain.slice(0, -1) + (plain.slice(-1) === "U" ? "V" : "v");
      else plain += ch;
    }
    if (!tones.length) return word;
    const cut = splitSyllables(plain.toLowerCase(), tones);
    if (!cut) return word;
    let i = 0;
    return cut.map((n) => {
      const part = plain.slice(i, i + n); const t = tones.slice(i, i + n).find(Boolean); i += n;
      return part.replace(/v/g, "ü").replace(/V/g, "Ü") + (/[a-z]/i.test(part) ? t || 5 : "");
    }).join("");
  });
}
// Lengths of the syllables in a toneless word; each may carry at most one tone mark.
function splitSyllables(s, tones) {
  const memo = new Map();
  const go = (i) => {
    if (i === s.length) return [];
    if (memo.has(i)) return memo.get(i);
    let best = null;
    if (s[i] === "'") { const r = go(i + 1); if (r) best = [1, ...r]; }
    for (let n = Math.min(6, s.length - i); n > 0 && !best; n--) {
      if (!isSyl(s.slice(i, i + n)) || tones.slice(i, i + n).filter(Boolean).length > 1) continue;
      const r = go(i + n); if (r) best = [n, ...r];
    }
    memo.set(i, best); return best;
  };
  return go(0);
}

/* ---------- dictionary ---------- */
const HAN = /\p{Script=Han}/u;

export class Dict {
  /** @param {string} text the contents of data/dict.json */
  constructor(text) {
    this.root = { c: new Map(), e: null };
    this.entries = [];
    this.words = new Map(); // Simplified or Traditional → its most frequent entry
    const trads = [];
    for (const line of text.split("\n")) {
      const cells = line.split("\t");
      const syl = cells[0].split(" ");
      let node = this.root;
      for (const s of syl) {
        let next = node.c.get(s);
        if (!next) node.c.set(s, (next = { c: new Map(), e: null }));
        node = next;
      }
      node.e = [];
      for (let i = 1; i < cells.length; i++) {
        const [w, t, c, l, tr] = cells[i].split(",");
        const e = { w, syl, t, c: +c, l: l ? +l : 0, tr: tr || "", i: this.entries.length };
        this.entries.push(e); node.e.push(e);
        const old = this.words.get(w);
        if (!old || e.c < old.c) this.words.set(w, e);
        trads.push(e);
      }
    }
    this.charTrad = new Map(); this.charSimp = new Map();
    for (const e of trads) if (e.w.length === 1 && e.tr) {
      if (!this.charTrad.has(e.w)) this.charTrad.set(e.w, e.tr);
      const old = this.charSimp.get(e.tr);
      if (!old || e.c < this.words.get(old).c) this.charSimp.set(e.tr, e.w);
    }
    for (const e of trads) {
      const t = this.traditional(e);
      if (t !== e.w) { const old = this.words.get(t); if (!old || (e.c < old.c && old.w !== t)) this.words.set(t, e); }
    }
    this.gloss = null;
  }
  setGloss(text) { this.gloss = text.split("\n"); }
  meaning(e) { return this.gloss ? this.gloss[e.i] || "" : ""; }
  pinyin(e) { return e.syl.map((s, i) => mark(s, +e.t[i])).join(" "); }
  traditional(e) { return e.tr || [...e.w].map((c) => this.charTrad.get(c) || c).join(""); }

  /* ---- typing ---- */
  /** Everything `input` could mean: [{ w, end, entry | parts }], best first. */
  candidates(input, limit = 60) {
    const { s, raw, cuts } = normalise(input);
    if (!s) return [];
    let words = memoise((i) => this.#from(s, cuts, i, false));
    let path = viterbi(s.length, words);
    if (!path) { // not whole syllables: let single initials stand for syllables (nh → 你好)
      words = memoise((i) => this.#from(s, cuts, i, s.length <= 12));
      path = viterbi(s.length, words);
    }
    const out = [], seen = new Set();
    const push = (w, end, x) => { if (!seen.has(w) && out.length < limit) { seen.add(w); out.push({ w, end: raw[end], ...x }); } };
    if (path && path.length > 1) push(path.map((m) => m.e.w).join(""), s.length, { parts: path.map((m) => m.e) });
    for (const m of [...words(0)].sort((a, b) => b.end - a.end || a.cost - b.cost)) push(m.e.w, m.end, { entry: m.e });
    return out;
  }
  // Dictionary words that can start at position i, with where they end.
  #from(s, cuts, i, abbrev) {
    const found = [];
    const walk = (node, j, penalty, depth) => {
      if (node.e) for (const e of node.e.slice(0, depth > 1 ? 12 : 60)) found.push({ e, end: j, cost: e.c + penalty });
      if (j === s.length || depth > 7) return;
      for (let k = j + 1; k <= Math.min(j + 6, s.length); k++) {
        if (k - 1 > j && cuts.has(k - 1)) break;
        const next = node.c.get(canon(s.slice(j, k)));
        if (next) walk(next, k, penalty, depth + 1);
      }
      // the last syllable may be unfinished: nih → 你好
      const rest = s.slice(j);
      if (rest.length < 6 && ![...cuts].some((c) => c > j && c < s.length)) {
        for (const [syl, next] of node.c) if (syl.length > rest.length && syl.startsWith(rest) && next.e) {
          for (const e of next.e.slice(0, 4)) found.push({ e, end: s.length, cost: e.c + penalty + 30, partial: true });
        }
      }
      if (abbrev) {
        const n = /^[zcs]h/.test(s.slice(j, j + 2)) ? 2 : 1;
        const head = s.slice(j, j + n);
        if (!/[aeiouv]/.test(head)) for (const [syl, next] of node.c) if (syl !== head && syl.startsWith(head)) walk(next, j + n, penalty + 22, depth + 1);
      }
    };
    walk(this.root, i, 0, 0);
    return found;
  }

  /* ---- reading ---- */
  /** Splits Chinese text into words: [{ text, entry } | { text }] */
  segment(text) {
    const out = [];
    for (const run of text.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) || []) {
      if (!HAN.test(run)) { out.push({ text: run }); continue; }
      const ch = [...run], n = ch.length, best = [{ cost: 0 }];
      for (let i = 0; i < n; i++) for (let len = 1; len <= Math.min(8, n - i); len++) {
        const w = ch.slice(i, i + len).join(""), e = this.words.get(w);
        if (!e && len > 1) continue;
        const cost = best[i].cost + (e ? e.c : 220) + (len > 1 && this.gloss && !this.gloss[e.i] ? 70 : 0);
        if (!best[i + len] || cost < best[i + len].cost) best[i + len] = { cost, from: i, w, e };
      }
      const parts = [];
      for (let i = n; i > 0; i = best[i].from) parts.unshift(best[i].e ? { text: best[i].w, entry: best[i].e } : { text: best[i].w });
      out.push(...parts);
    }
    return out;
  }
  /** Traditional or Simplified form of a text, word by word. */
  convert(text, to) {
    return this.segment(text).map(({ text: t, entry }) => entry ? (to === "trad" ? this.traditional(entry) : entry.w)
      : [...t].map((c) => (to === "trad" ? this.charTrad : this.charSimp).get(c) || c).join("")).join("");
  }
}

const CYR = "йцукенгшщзфывапролдячсмить", LAT = "qwertyuiopasdfghjklzxcvbnm";
// Lower-case letters only; `raw` maps positions back to the input, `cuts` holds forced syllable breaks.
function normalise(input) {
  let s = ""; const raw = [0], cuts = new Set();
  const t = input.normalize("NFC");
  for (let i = 0; i < t.length; i++) {
    const c = t[i].toLowerCase();
    if (c === "'" || c === "’" || c === " ") { if (s) cuts.add(s.length); raw[s.length] = i + 1; continue; }
    if (/^u.*\u0308/.test(c.normalize("NFD"))) s += "v"; else {
      // á, ı or İ still mean a or i; Cyrillic letters are read as the Latin keys they share.
      const k = CYR.indexOf(c), l = k >= 0 ? LAT[k] : c === "ı" ? "i" : c.normalize("NFD")[0];
      if (/[a-z]/.test(l)) s += l; else continue;
    }
    raw[s.length] = i + 1;
  }
  return { s, raw, cuts };
}
const memoise = (f) => { const m = new Map(); return (i) => { if (!m.has(i)) m.set(i, f(i)); return m.get(i); }; };
// Cheapest way to cover the whole input with words.
function viterbi(n, words) {
  const best = Array(n + 1).fill(null); best[0] = { cost: 0 };
  for (let i = 0; i < n; i++) {
    if (!best[i]) continue;
    for (const m of words(i)) {
      const cost = best[i].cost + m.cost + 4;
      if (!best[m.end] || cost < best[m.end].cost) best[m.end] = { cost, from: i, m };
    }
  }
  if (!best[n]) return null;
  const path = [];
  for (let i = n; i > 0; i = best[i].from) path.unshift(best[i].m);
  return path;
}
