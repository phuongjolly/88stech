// Renders the guides and tools in every language, plus the hub page that lists them.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pages } from "./pages.mjs";
import { md, parse, pinyinFont } from "./md.mjs";
import { mark, SYLLABLES, Dict, numbersToMarks } from "./js/zh-core.js";
import { strings, keyboards } from "./i18n.mjs";

const here = (p) => new URL(p, import.meta.url);
const read = (p) => fs.readFileSync(here(p), "utf8");
const css = read("./learn.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").trim();
const dictText = JSON.parse(read("./data/dict.json"));
const version = crypto.createHash("sha1").update(dictText).digest("hex").slice(0, 8);

export const learnPages = ["learn/index.html", ...pages.map((p) => p.path)];
export const updatedOf = (page) => pages.find((p) => p.path === page)?.updated ?? pages.map((p) => p.updated).sort().pop();

/* ---------- Pinyin chart data ---------- */
const INITIALS = ["", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s"];
const FINALS = "a o e -i er ai ei ao ou an en ang eng ong i ia iao ie iu ian in iang ing iong u ua uo uai ui uan un uang ueng ü üe üan ün".split(" ");
const ZERO = { "-i": "", ong: "", i: "yi", ia: "ya", iao: "yao", ie: "ye", iu: "you", ian: "yan", in: "yin", iang: "yang", ing: "ying", iong: "yong", u: "wu", ua: "wa", uo: "wo", uai: "wai", ui: "wei", uan: "wan", un: "wen", uang: "wang", ueng: "weng", ü: "yu", üe: "yue", üan: "yuan", ün: "yun" };
const dict = new Dict(dictText);
// Example characters follow the page: Traditional for Taiwan, Simplified elsewhere.
const han = (L, s) => (L === "tw" ? dict.convert(s, "trad") : s), zhTag = (L) => (L === "tw" ? "zh-Hant" : "zh-Hans");
const chars = {}; // syllable → [most common character for tones 1–4]
for (const e of [...dict.entries].filter((x) => x.w.length === 1 && x.c < 135).sort((a, b) => a.c - b.c)) {
  if (dict.words.get(e.w) !== e || e.t === "5") continue;
  (chars[e.syl[0]] ||= ["", "", "", ""])[+e.t - 1] ||= e.w;
}
function syllable(i, f) {
  if (!i) return ZERO[f] ?? f;
  if (f === "-i") return /^(zh|ch|sh|r|z|c|s)$/.test(i) ? `${i}i` : "";
  if (f === "i" && /^(zh|ch|sh|r|z|c|s)$/.test(i)) return "";
  if (/^[jqx]$/.test(i)) return /^u/.test(f) ? "" : i + f.replace("ü", "u");
  return i + f;
}
const chartRows = FINALS.map((f) => [f, INITIALS.map((i) => { const s = syllable(i, f), k = s.replace("ü", "v"); return s && SYLLABLES.has(k) && chars[k] ? s : ""; })]);
const chartHtml = (t) => `<div class="tablewrap chart" tabindex="0" role="region" aria-label="${t.chartLabel}"><table><thead><tr><td></td>${INITIALS.map((i) => `<th scope="col">${i || "–"}</th>`).join("")}</tr></thead><tbody>${chartRows.map(([f, r]) => `<tr><th scope="row">${f}</th>${r.map((s) => (s ? `<td><button type="button">${s}</button></td>` : "<td></td>")).join("")}</tr>`).join("")}</tbody></table></div>`;

// The same syllables the way they are taught and recited: bo po mo fo, de te ne le… One line per group;
// each entry is the letter, the syllable that is read aloud for it, and its Zhuyin symbol.
const RECITE = {
  initials: [4, "b bo ㄅ,p po ㄆ,m mo ㄇ,f fo ㄈ|d de ㄉ,t te ㄊ,n ne ㄋ,l le ㄌ|g ge ㄍ,k ke ㄎ,h he ㄏ|j ji ㄐ,q qi ㄑ,x xi ㄒ|zh zhi ㄓ,ch chi ㄔ,sh shi ㄕ,r ri ㄖ|z zi ㄗ,c ci ㄘ,s si ㄙ|y yi ㄧ,w wu ㄨ"],
  finals: [6, "a a ㄚ,o bo ㄛ,e e ㄜ,i yi ㄧ,u wu ㄨ,ü yu ㄩ|ai ai ㄞ,ei ei ㄟ,ui wei ㄨㄟ,ao ao ㄠ,ou ou ㄡ,iu you ㄧㄡ|ie ye ㄧㄝ,üe yue ㄩㄝ,er er ㄦ|an an ㄢ,en en ㄣ,in yin ㄧㄣ,un wen ㄨㄣ,ün yun ㄩㄣ|ang ang ㄤ,eng feng ㄥ,ing ying ㄧㄥ,ong tong ㄨㄥ|ia ya ㄧㄚ,iao yao ㄧㄠ,ian yan ㄧㄢ,iang yang ㄧㄤ,iong yong ㄩㄥ|ua wa ㄨㄚ,uo wo ㄨㄛ,uai wai ㄨㄞ,uan wan ㄨㄢ,uang wang ㄨㄤ,üan yuan ㄩㄢ"],
};
const reciteHtml = (part, t, L) => {
  const [columns, rows] = RECITE[part];
  return `<div class="phead"><h2 id="${part}">${t[part]}</h2><button type="button" class="tbtn" data-all="${part}">▶ ${t.playAll}</button>${part === "initials" ? `<label class="check"><input type="checkbox" id="zhuyin"${L === "tw" ? " checked" : ""}> ㄅㄆㄇㄈ</label>` : ""}</div>
<div class="recite" data-part="${part}" style="--n:${columns}">${rows.split("|").map((row) => row.split(",").map((x, i) => { const [k, s, zy] = x.split(" "); return `<button type="button" class="pt${i ? "" : " g"}" data-k="${k}" data-s="${s}"><b>${k}</b><small>${mark(s, 1)}</small><i lang="zh-Hant">${zy}</i></button>`; }).join("")).join("")}</div>`;
};

/* ---------- pieces shared by the guides ---------- */
const VOWELS = ["a", "e", "i", "o", "u", "ü"];
const toneSvg = [1, 2, 3, 4].map((t) => {
  const d = { 1: "M8 12H56", 2: "M8 40C28 36 44 24 56 10", 3: "M8 26C18 50 34 54 40 44C46 34 50 26 56 18", 4: "M8 8C24 18 42 34 56 48" }[t];
  return `<svg viewBox="0 0 64 56" aria-hidden="true"><path d="${d}"/></svg>`;
});

// The licence of the dictionary data asks for this credit; see data/README.md.
const CREDIT = `<p class="src credit"><a href="https://cc-cedict.org" rel="noopener">CC-CEDICT</a> · <a href="https://github.com/ph0ngp/CVDICT" rel="noopener">CVDICT</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a></p>`;

export function buildLearn({ LANGS, ui, apps, imgs, OUT, shell, storeBtns, urlOf, hl, dirOf, esc, SITE, DEFAULT, company }) {
  for (const d of ["data", "audio"]) fs.cpSync(here(`./${d}`), path.join(OUT, "learn", d), { recursive: true, filter: (f) => !f.endsWith(".md") });
  fs.cpSync(here("./js"), path.join(OUT, "learn", "js"), { recursive: true });
  fs.cpSync(here("./og"), path.join(OUT, "img", "learn"), { recursive: true });

  const text = {};
  for (const [L] of LANGS) {
    text[L] = {};
    for (const p of pages) { const f = `./content/${L}/${p.key}.md`; text[L][p.key] = parse(f, read(f)); }
    for (const k in strings.en) if (strings[L]?.[k] == null) throw new Error(`content/${L}/strings.json: "${k}" is missing`);
  }

  for (const [L] of LANGS) {
    const t = strings[L], tx = (o) => esc(o[L] ?? o.en);
    const up = L === DEFAULT ? "../" : "../../", home = "../";
    const appOf = (s) => apps.find((a) => a.slug === s);
    const link = (to) => {
      const [kind, key] = to.split(":");
      if (kind === "app" && appOf(key)) return `${home}${key}.html`;
      const p = pages.find((x) => x.key === key);
      if (kind !== "key" || !p) throw new Error(`${L}: unknown link "${to}"`);
      return `${home}${p.path}`;
    };
    const card = (k) => { const p = pages.find((x) => x.key === k); return `<a class="lcard" href="${home}${p.path}" style="--c:${appOf(p.app).color};--soft:${appOf(p.app).soft}"><span class="art" lang="${zhTag(L)}" aria-hidden="true">${esc(han(L, p.art[1]))}</span><b>${pinyinFont(esc(text[L][k].title))}</b><small>${esc(text[L][k].card)}</small></a>`; };
    const cta = (slug, key) => {
      const a = appOf(slug), im = imgs[slug];
      return `<aside class="appcta" style="--c:${a.color};--soft:${a.soft};--deep:${a.deep}"><a class="who" href="${home}${slug}.html"><img src="${up}img/${slug}/${im.iconSm}" alt="" width="64" height="64" loading="lazy" decoding="async"><span><b>${tx(a.name)}</b><small>${tx(a.tagline)}</small></span></a>${storeBtns(L, a, { place: key })}<p class="plat">${tx(ui.free)} · ${tx(a.platforms)}</p></aside>`;
    };
    // Drawn screens: * marks the row to tap, + a switch that is on.
    const screen = (title, rows) => `<div class="screen"><p>${esc(title)}</p><ul>${rows.map((r) => `<li${r[0] === "*" ? ` class="hit${r.endsWith("+") ? " sw" : ""}"` : r ? "" : ' class="blank"'}>${esc(r.replace(/^\*|\+$/g, ""))}</li>`).join("")}</ul></div>`;
    const block = (key) => (name, arg) => {
      if (name === "cta") return cta(arg, key);
      if (name === "tool") { const p = pages.find((x) => x.key === arg); return `<a class="toolcta" href="${home}${p.path}"><span class="art" lang="${zhTag(L)}" aria-hidden="true">${esc(han(L, p.art[1]))}</span><span><b>${pinyinFont(esc(text[L][arg].title))}</b><small>${esc(text[L][arg].card)}</small></span></a>`; }
      if (name === "screens") return `<div class="screens" role="img" aria-label="${esc(`Zhong › ${keyboards[L]} › Zhong ✓ · 🌐 › Zhong · nihao › 你好`)}">${[
        ["Zhong", ["", `*${keyboards[L]}`, ""]], [keyboards[L], ["*Zhong+", "", ""]], ["🌐", ["English", "*Zhong", ""]], ["nihao", ["*你好", "你", "拟好"]],
      ].map(([a, b]) => screen(a, b)).join("")}</div>`;
      // A store screenshot of Zhong, cropped to the keyboard: [[shot:2|What it shows]]
      if (name === "shot") { const [n, caption] = arg.split("|"); return `<figure class="shot"><img src="${up}img/zhong/${imgs.zhong.shots[n - 1]}" alt="" width="540" height="400" loading="lazy" decoding="async"><figcaption>${md(caption, { link, block: null, cjkPage: /^(zh|tw|ja)$/.test(L) }).html.replace(/^<p>|<\/p>$/g, "")}</figcaption></figure>`; }
      if (name === "tones") return `<div class="tones">${[1, 2, 3, 4].map((n) => `<button type="button" class="tonecard" data-say="ma${n}">${toneSvg[n - 1]}<b>${mark("ma", n)}</b><span class="hz" lang="${zhTag(L)}">${han(L, "妈麻马骂")[n - 1]}</span><small>${esc(t[`tone${n}`])}</small></button>`).join("")}</div>`;
      if (name === "marks") return `<div class="tablewrap" tabindex="0"><table class="marks"><thead><tr><td></td>${[1, 2, 3, 4].map((n) => `<th scope="col">${esc(t.toneN.replace("{n}", n))}</th>`).join("")}</tr></thead><tbody>${VOWELS.map((v) => `<tr><th scope="row">${v}</th>${[1, 2, 3, 4].map((n) => { const m = mark(v, n); return `<td><b>${m}</b> <code>${m.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}</code></td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
      if (name === "hsk") return `<div class="tablewrap" tabindex="0"><table><thead><tr><th scope="col">HSK 3.0</th><th scope="col">${esc(t.words)}</th><th scope="col">${esc(t.newWords)}</th><th scope="col">${esc(t.words)} (HSK 2.0)</th></tr></thead><tbody>${[["1", 300, 300, 150], ["2", 500, 200, 300], ["3", 1000, 500, 600], ["4", 2000, 1000, 1200], ["5", 3600, 1600, 2500], ["6", 5400, 1800, 5000], ["7–9", 11000, 5600, "–"]].map((r) => `<tr><th scope="row">HSK&nbsp;${r[0]}</th>${r.slice(1).map((c) => `<td>${typeof c === "number" ? c.toLocaleString(hl(L)) : c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      throw new Error(`unknown block [[${name}]]`);
    };

    const btn = (id, label) => `<button type="button" id="${id}" class="tbtn">${esc(label)}</button>`;
    const styles = `<fieldset class="seg"><legend class="vh">${esc(t.format)}</legend>${[["marks", "nǐ hǎo"], ["nums", "ni3 hao3"], ["none", "ni hao"]].map(([v, s], i) => `<label><input type="radio" name="style" value="${v}"${i ? "" : " checked"}><span>${s}</span></label>`).join("")}</fieldset>`;
    const word = (py, hz, mean) => `<span class="word"><span class="py">${py}</span><span class="hz" lang="${zhTag(L)}">${hz}</span><span class="mean"${L === "vi" || L === "en" ? "" : ' lang="en"'}>${mean}</span></span>`;
    const vi = L === "vi", xue = han(L, "学");
    const widget = {
      "chinese-keyboard": () => `<section class="tool" data-tool="keyboard"><label class="vh" for="out">${esc(t.outLabel)}</label><textarea id="out" rows="3" lang="${zhTag(L)}" placeholder="${esc(t.outPh)}"></textarea>
<div class="ime"><label for="py">${esc(t.pyLabel)}</label><input id="py" type="text" placeholder="nihao" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="enter" aria-describedby="hint"></div>
<p id="hint" class="hint">${esc(t.imeHint)}</p><p id="status" class="status" role="status"></p><ul id="cands" class="cands"></ul>
<div class="tbar">${btn("copy", t.copy)}${btn("speak", t.listen)}${btn("clear", t.clear)}<label class="check"><input type="checkbox" id="trad"${L === "tw" ? " checked" : ""}> ${esc(t.trad)}</label></div><div id="reading" class="reading" aria-live="off"></div></section>`,
      "chinese-to-pinyin": () => `<section class="tool" data-tool="converter"><label for="src">${esc(t.srcLabel)}</label><textarea id="src" rows="3" lang="${zhTag(L)}">你好，我想${xue}中文。</textarea>${styles}
<p id="status" class="status" role="status"></p><label for="result">Pinyin</label><textarea id="result" rows="2" readonly>nǐhǎo, wǒ xiǎng xué zhōngwén.</textarea>
<div class="tbar">${btn("copy", t.copyPinyin)}${btn("speak", t.listen)}${btn("clear", t.clear)}</div><div id="reading" class="reading">${word("nǐhǎo", "你好", vi ? "xin chào" : "hello")}<span class="punct">，</span>${word("wǒ", "我", vi ? "tôi" : "I; me")}${word("xiǎng", "想", vi ? "muốn; nghĩ; nhớ" : "want; think; miss")}${word("xué", xue, vi ? "học" : "to learn")}${word("zhōngwén", "中文", vi ? "tiếng Trung" : "Chinese language")}<span class="punct">。</span></div></section>`,
      "pinyin-tone-marks": () => `<section class="tool" data-tool="marks"><label for="src">${esc(t.numLabel)}</label><textarea id="src" rows="3" autocapitalize="none" autocorrect="off" spellcheck="false">ni3 hao3! wo3 xue2 zhong1wen2.</textarea>
<div id="vowels" class="vowels">${VOWELS.map((v) => `<span>${[1, 2, 3, 4].map((n) => `<button type="button">${mark(v, n)}</button>`).join("")}</span>`).join("")}<span><button type="button">ü</button></span></div>
<label for="result">${esc(t.markLabel)}</label><textarea id="result" rows="3" readonly>${numbersToMarks("ni3 hao3! wo3 xue2 zhong1wen2.")}</textarea><div class="tbar">${btn("copy", t.copyPinyin)}${btn("tonums", "nǐ → ni3")}${btn("clear", t.clear)}</div></section>`,
      "pinyin-chart": () => `<section class="tool" data-tool="chart"><p class="hint">${esc(t.chartHint)}</p>
${reciteHtml("initials", t, L)}
${reciteHtml("finals", t, L)}
<details class="full"><summary>${esc(t.fullTable)}</summary><div id="panel" class="ptones"></div>${chartHtml(t)}</details><script type="application/json" id="chart-data">${JSON.stringify(Object.fromEntries(Object.entries(chars).map(([k, v]) => [k, han(L, v.join(","))])))}</script>
<div class="quiz"><h2 id="tone-quiz">${esc(t.quizTitle)}</h2><p>${esc(t.quizAsk)}</p><button type="button" id="quiz-play" class="tbtn big">▶ ${esc(t.quizPlay)}</button><div id="quiz-opts" class="panel"></div><p id="quiz-msg" role="status"></p></div></section>`,
    };
    const toolStrings = { v: version, gloss: vi ? "vi" : "en", copied: t.copied, loading: t.loading, offline: t.offline, noMatch: t.noMatch, more: t.more, playAll: `▶ ${t.playAll}`, stop: `■ ${t.stop}`, quizAgain: `▶ ${t.quizReplay}`, quizNext: `▶ ${t.quizNext}`, quizRight: `✓ ${t.quizRight}`, quizWrong: `✗ ${t.quizWrong}` };

    const org = { "@type": "Organization", "@id": `${SITE}/#org`, name: company.name, url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/img/learn/logo.png`, width: 512, height: 512 } };
    const crumbs = (last) => ({ "@type": "BreadcrumbList", itemListElement: [["88's Technologies", urlOf(L, "index.html")], [t.hub, urlOf(L, "learn/index.html")], ...(last ? [last] : [])].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });
    const date = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(hl(L), { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
    const store = (a) => (a.ios && !a.tvOnly ? `<meta name="apple-itunes-app" content="app-id=${a.ios.match(/id(\d+)/)[1]}">\n` : "");
    // Android has no Smart App Banner, so a small bar stands in for it there.
    const zhong = appOf("zhong");
    const bar = (key) => `<div class="abar" hidden data-abar><img src="${up}img/zhong/${imgs.zhong.iconSm}" alt="" width="40" height="40" loading="lazy"><span><b>${tx(zhong.short)}</b><small>${tx(ui.free)} · Google Play</small></span><a class="store" href="${zhong.android}&amp;referrer=utm_source%3D88stechnologies%26utm_medium%3Dbar%26utm_campaign%3D${key}" data-place="bar" rel="noopener">${esc(t.get)}</a><button type="button" aria-label="${esc(t.close)}">×</button></div>`;
    const say = `<script>(function(d){var p;d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-say]');if(b){if(p)p.pause();p=new Audio('${up}learn/audio/'+b.dataset.say+'.mp3');p.play().catch(function(){})}});var a=d.querySelector('[data-abar]');if(a&&/Android/i.test(navigator.userAgent)&&!sessionStorage.getItem('abar')){a.hidden=false;a.querySelector('button').onclick=function(){a.hidden=true;sessionStorage.setItem('abar','1')}}})(document)</script>`;

    for (const p of pages) {
      const c = text[L][p.key], a = appOf(p.app), tool = p.kind === "tool", url = urlOf(L, p.path);
      const { html, toc } = md(c.body, { link, block: block(p.key), cjkPage: /^(zh|tw|ja)$/.test(L) });
      const img = `${SITE}/img/learn/${p.key}.jpg`;
      const main = tool
        ? { "@type": "WebApplication", name: c.title, description: c.desc, url, image: img, inLanguage: hl(L), applicationCategory: "EducationalApplication", operatingSystem: "Any", browserRequirements: "JavaScript", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: org, datePublished: p.published, dateModified: p.updated }
        : { "@type": "Article", headline: c.title, description: c.desc, mainEntityOfPage: url, image: [img], inLanguage: hl(L), datePublished: p.published, dateModified: p.updated, author: org, publisher: org };
      const { head, nav, foot } = shell(L, {
        page: p.path, up, home, title: c.seo, desc: c.desc, ogImg: img, ogType: tool ? "website" : "article", css, current: "learn",
        ld: { "@context": "https://schema.org", "@graph": [main, crumbs([c.title, url])] }, meta: store(a), tail: `${bar(p.key)}\n${say}${tool ? `\n<script type="application/json" id="tool-strings">${JSON.stringify(toolStrings)}</script>\n<script type="module" src="${up}learn/js/tools.js?v=${version}"></script>` : ""}`,
      });
      const tocHtml = toc.length > 3 ? `<nav class="toc" aria-label="${esc(t.toc)}"><b>${esc(t.toc)}</b><ol>${toc.map(([id, s]) => `<li><a href="#${id}">${esc(s)}</a></li>`).join("")}</ol></nav>` : "";
      const page = `${head}${nav}
<main class="learn" style="--c:${a.color};--soft:${a.soft};--deep:${a.deep}">
<header class="lhead"><div class="lwrap"><nav class="crumbs" aria-label="${esc(t.crumbs)}"><a href="${home}">88's</a> › <a href="${home}learn/">${esc(t.hub)}</a></nav>
<h1>${pinyinFont(esc(c.title))}</h1><p class="lead">${md(c.lead, { link, block: block(p.key), cjkPage: /^(zh|tw|ja)$/.test(L) }).html.replace(/^<p>|<\/p>$/g, "")}</p>${tool ? "" : `<p class="by">${esc(t.by)} · ${esc(t.updated)} <time datetime="${p.updated}">${date(p.updated)}</time></p>`}</div></header>
${tool ? `<div class="lwrap wide">${widget[p.key]()}${/^chinese/.test(p.key) ? CREDIT : ""}</div>` : ""}
<article class="lwrap prose">${tool ? "" : tocHtml}
${html}
${p.sources ? `<p class="src">${esc(t.sources)}: ${p.sources.map((s) => `<a href="${s}" rel="noopener">${new URL(s).hostname.replace("www.", "")}</a>`).join(", ")}</p>` : ""}
</article>
<section class="lwrap wide related"><h2>${esc(t.related)}</h2><div class="lgrid">${p.related.map(card).join("")}</div></section></main>${foot}`;
      const file = path.join(OUT, dirOf(L), p.path);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, page);
    }

    // hub
    const url = urlOf(L, "learn/index.html"), hubImg = `${SITE}/img/learn/chinese-keyboard.jpg`;
    const { head, nav, foot } = shell(L, {
      page: "learn/index.html", up, home, title: t.hubSeo, desc: t.hubDesc, ogImg: hubImg, ogType: "website", css, current: "learn", meta: store(zhong), tail: `${bar("hub")}\n${say}`,
      ld: { "@context": "https://schema.org", "@graph": [{ "@type": "CollectionPage", name: t.hubTitle, description: t.hubDesc, url, inLanguage: hl(L), publisher: org }, { "@type": "ItemList", itemListElement: pages.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: urlOf(L, p.path), name: text[L][p.key].title })) }, crumbs()] },
    });
    const list = (kind) => `<div class="lgrid">${pages.filter((p) => p.kind === kind).map((p) => card(p.key)).join("")}</div>`;
    fs.mkdirSync(path.join(OUT, dirOf(L), "learn"), { recursive: true });
    fs.writeFileSync(path.join(OUT, dirOf(L), "learn/index.html"), `${head}${nav}
<main class="learn" style="--c:${zhong.color};--soft:${zhong.soft};--deep:${zhong.deep}"><header class="lhead"><div class="lwrap wide"><nav class="crumbs" aria-label="${esc(t.crumbs)}"><a href="${home}">88's</a> › ${esc(t.hub)}</nav><h1>${esc(t.hubTitle)}</h1><p class="lead">${esc(t.hubLead)}</p></div></header>
<section class="lwrap wide hub"><h2>${esc(t.toolsH)}</h2>${list("tool")}<h2>${esc(t.guidesH)}</h2>${list("guide")}${cta("zhong", "hub")}${cta("momo-hsk", "hub")}</section></main>${foot}`);
  }

  // Tools and guides to feature on the home and app pages.
  const cards = (L, keys, home = "") => `<div class="lgrid">${keys.map((k) => { const p = pages.find((x) => x.key === k), a = apps.find((x) => x.slug === p.app); return `<a class="lcard" href="${home}${p.path}" style="--c:${a.color};--soft:${a.soft}"><span class="art" lang="${zhTag(L)}" aria-hidden="true">${esc(han(L, p.art[1]))}</span><b>${pinyinFont(esc(text[L][k].title))}</b><small>${esc(text[L][k].card)}</small></a>`; }).join("")}</div>`;
  return { cards, count: LANGS.length * (pages.length + 1) };
}
