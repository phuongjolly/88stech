// Builds the static 88's Technologies app site.
// usage: node build.mjs <imgDir> <outDir>
// English lives at the root, every other language in /<lang>/.
import fs from "node:fs";
import path from "node:path";
import { playtestCopy } from "./playtest-copy.mjs";
import { apps as baseApps, company, otherProducts } from "./data.mjs";
import { LANGS as L1, ui as ui1, appText as at1 } from "./i18n.mjs";
import { LANGS2, ui2, appText2 } from "./i18n2.mjs";
import { LANGS3, ui3, appText3 } from "./i18n3.mjs";
import { seo, zhongMeanings, APPS_UPDATED } from "./seo.mjs";
import { buildLearn, learnPages, updatedOf } from "./learn/render.mjs";
import { strings, FOOTER } from "./learn/i18n.mjs";
const LANGS = [...L1, ...LANGS2, ...LANGS3];
const ui = Object.fromEntries(Object.keys(ui1).map((k) => [k, { ...ui1[k], ...(ui2[k] || {}), ...(ui3[k] || {}) }]));
const appText = Object.fromEntries(Object.keys(at1).map((s) => {
  const a = at1[s], b = appText2[s] || {}, c = appText3[s] || {};
  const o = {};
  for (const k of ["name", "short", "kind", "tagline", "badge"]) if (a[k] || b[k] || c[k]) o[k] = { ...(a[k] || {}), ...(b[k] || {}), ...(c[k] || {}) };
  o.features = a.features.map((f, i) => ({ ...f, ...((b.features || [])[i] || {}), ...((c.features || [])[i] || {}) }));
  return [s, o];
}));

const IMG = process.argv[2];
const OUT = process.argv[3];
const SITE = "https://88stechnologies.com";
const DEFAULT = "en";
fs.mkdirSync(OUT, { recursive: true });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// merge extra languages into app data
const apps = baseApps.filter((a) => !a.hidden).map((a) => {
  const x = appText[a.slug] || {};
  const m = { ...a };
  for (const k of ["name", "short", "kind", "tagline", "badge"]) if (a[k] || x[k]) m[k] = { ...(a[k] || {}), ...(x[k] || {}) };
  m.features = a.features.map((f, i) => ({ ...f, ...((x.features || [])[i] || {}) }));
  if (a.slug === "zhong") m.features[1] = Object.fromEntries(Object.entries(m.features[1]).map(([l, [h, p]]) => [l, [h, zhongMeanings[l] ?? p]]));
  if (a.slug === "live-quiz-88") m.features = m.features.filter((feature) => !["Word Sprint", "Word Builder"].includes(feature.en[0]));
  return m;
});
const platforms = {
  "iPhone, iPad, Android, Apple TV": { zh: "iPhone、iPad、Android、Apple TV", tw: "iPhone、iPad、Android、Apple TV", ja: "iPhone・iPad・Android・Apple TV" },
  "iPhone, iPad, Android": { zh: "iPhone、iPad、Android", tw: "iPhone、iPad、Android", ja: "iPhone・iPad・Android" },
  "iPhone, iPad": { zh: "iPhone、iPad", tw: "iPhone、iPad", ja: "iPhone・iPad" },
  "Android, Apple TV": { zh: "Android、Apple TV", tw: "Android、Apple TV", ja: "Android・Apple TV" },
};
for (const a of apps) a.platforms = { ...a.platforms, ...(platforms[a.platforms.en] || {}) };

// copy images once to /img
const imgs = {};
for (const a of apps) {
  const src = path.join(IMG, a.slug), dst = path.join(OUT, "img", a.slug);
  fs.mkdirSync(dst, { recursive: true });
  const files = fs.existsSync(src) ? fs.readdirSync(src).sort() : [];
  for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  imgs[a.slug] = {
    icon: files.find((f) => f === "icon.webp") || files.find((f) => f.startsWith("icon.")),
    iconSm: files.find((f) => f === "icon-sm.webp") || files.find((f) => f === "icon.webp") || files.find((f) => f.startsWith("icon.")),
    iconOg: files.find((f) => f === "icon.jpg") || files.find((f) => f.startsWith("icon.")),
    shots: files.filter((f) => /^s\d+\.webp$/.test(f)),
    shotsSm: files.filter((f) => /^s\d+-sm\.webp$/.test(f)),
    shotsOg: files.filter((f) => /^s\d+\.jpg$/.test(f)),
    wide: files.filter((f) => /^w\d+\.webp$/.test(f)),
  };
}
const css = fs.readFileSync(new URL("./style.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").trim();
fs.copyFileSync(new URL("./style.css", import.meta.url), path.join(OUT, "style.css"));

const playtestSource = new URL("./meow-sort-playtest/", import.meta.url);
fs.cpSync(playtestSource, path.join(OUT, "meow-sort-playtest"), { recursive: true });
fs.copyFileSync(new URL("./playtest.js", import.meta.url), path.join(OUT, "playtest.js"));

fs.writeFileSync(path.join(OUT, "meow-sort-playtest", "copy.js"), `window.meowSortCopy = ${JSON.stringify(playtestCopy)};\n`);

const dirOf = (l) => (l === DEFAULT ? "" : `${l}/`);
const urlOf = (l, page) => `${SITE}/${dirOf(l)}${page.replace(/(^|\/)index\.html$/, "$1")}`;
// Links go to the canonical address: a folder, not its index.html.
const clean = (href) => href.replace(/(^|\/)index\.html$/, "$1") || "./";
const hl = (l) => ({ zh: "zh-Hans", tw: "zh-Hant" }[l] || l);

const storeBtns = (L, a, { big, place } = {}) => {
  const u = (k) => esc(ui[k][L] ?? ui[k].en);
  // Google Play reports installs per page from this; the App Store has no equivalent without a provider token.
  const ref = place ? `&amp;referrer=utm_source%3D88stechnologies%26utm_medium%3Dguide%26utm_campaign%3D${place}` : "";
  const b = [];
  if (a.ios) b.push(`<a class="store${big ? " big" : ""}" href="${a.ios}" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.9-.8-3.1-.8C6.8 7.2 5.3 8.1 4.5 9.6c-1.7 2.9-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.1.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.300-2.6 1.3-2.7 0 0-2.7-1-2.7-4zM14.1 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.6 2.8-1.4z"/></svg><span><small>${a.tvOnly ? u("onTV") : u("dlOn")}</small>App Store</span></a>`);
  if (a.android) b.push(`<a class="store${big ? " big" : ""}" href="${a.android}${ref}" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2.8v18.4c0 .4.4.6.7.4L16 12 4.7 2.4c-.3-.2-.7 0-.7.4z" opacity=".9"/><path d="M16 12l3.6-2.1c.8-.5.8-1.3 0-1.8L6.5 1.2 16 12zM16 12l-9.5 10.8 13.1-6.9c.8-.5.8-1.3 0-1.8L16 12z" opacity=".6"/></svg><span><small>${u("getOn")}</small>Google Play</span></a>`);
  return `<div class="stores">${b.join("")}</div>`;
};

// Everything around <main>: used by the app pages here and by the guides in learn/render.mjs.
// `up` leads to the site root, `home` to the current language's root.
function shell(L, { page, up, home, title, desc, ogImg, ogType = "website", ld, meta = "", css: extraCss = "", current, tail = "" }) {
  const tx = (o) => esc(o[L] ?? o.en);
  const u = (k) => tx(ui[k]);
  const alts = LANGS.map(([l]) => `<link rel="alternate" hreflang="${hl(l)}" href="${urlOf(l, page)}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${urlOf(DEFAULT, page)}">`;
  const langMenu = `<details class="lang"><summary aria-label="Language">${esc(LANGS.find(([l]) => l === L)[1])}</summary><ul>${LANGS.map(([l, n]) => `<li><a href="${clean(up + dirOf(l) + page)}" hreflang="${hl(l)}" lang="${hl(l)}" data-setlang="${l}"${l === L ? ' aria-current="true"' : ""}>${esc(n)}</a></li>`).join("")}</ul></details>`;

  const fontsUrl = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@400;600;700;800&display=swap";
  const head = `<!doctype html>
<html lang="${hl(L)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${urlOf(L, page)}">
${alts}
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="88's Technologies">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${urlOf(L, page)}">
<meta property="og:image" content="${ogImg}">
<meta property="og:locale" content="${{ vi: "vi_VN", en: "en_US", zh: "zh_CN", tw: "zh_TW", ja: "ja_JP", ko: "ko_KR", es: "es_ES", th: "th_TH", id: "id_ID", fr: "fr_FR", de: "de_DE", pt: "pt_BR", ru: "ru_RU", tr: "tr_TR", it: "it_IT", ms: "ms_MY", fil: "fil_PH" }[L]}">
<meta name="twitter:card" content="summary_large_image">
${meta}<link rel="icon" href="${up}favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontsUrl}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${fontsUrl}"></noscript>
<style>${css}${extraCss}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
${L === DEFAULT && page === "index.html" ? `<script>try{var s=localStorage.getItem('lang'),nl=(navigator.language||'').toLowerCase(),n=/^zh-(tw|hk|mo|hant)/.test(nl)?'tw':nl.slice(0,2),ok=${JSON.stringify(LANGS.map(([l]) => l))};var t=s||(ok.indexOf(n)>=0?n:'en');if(t!=='en'&&!/bot|crawl|spider/i.test(navigator.userAgent))location.replace(t+'/')}catch(e){}</script>\n` : ""}</head>
<body>`;

  const nav = `<header class="top"><div class="wrap topin">
<a class="logo" href="${home || "./"}"><span class="mark">88</span><span>88's Technologies</span></a>
<nav class="navlinks">${apps.map((a) => `<a href="${home}${a.slug}.html"${current === a.slug ? ' aria-current="page"' : ""}>${tx(a.short)}</a>`).join("")}<a href="${home}learn/"${current === "learn" ? ' aria-current="true"' : ""}>${esc(strings[L].hub)}</a></nav>
${langMenu}
</div></header>`;

  const foot = `<footer class="foot"><div class="wrap footin">
<div><a class="logo" href="${home || "./"}"><span class="mark">88</span><span>88's Technologies</span></a><p>${u("about")}</p></div>
<div><h3>${u("apps")}</h3><ul>${apps.map((a) => `<li><a href="${home}${a.slug}.html">${tx(a.short)}</a></li>`).join("")}</ul></div>
<div><h3>${esc(strings[L].hub)}</h3><ul>${FOOTER.map((k, i) => `<li><a href="${home}${learnPages.find((p) => p.endsWith(`/${k}.html`))}">${esc(strings[L].footer[i])}</a></li>`).join("")}</ul></div>
<div><h3>${u("contact")}</h3><ul><li><a href="mailto:${company.email}">${company.email}</a></li></ul></div>
</div><div class="wrap copy">© 2026 ${esc(company.name)}</div></footer>
<script>document.querySelectorAll('[data-setlang]').forEach(a=>a.addEventListener('click',()=>{try{localStorage.setItem('lang',a.dataset.setlang)}catch(e){}}));
window.track=function(n,p){window.gtag?gtag('event',n,p):(window.meowDemoQueue=window.meowDemoQueue||[]).push([n,p])};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="apps.apple.com"],a[href*="play.google.com"]');if(a)track('store_click',{store:/apple/.test(a.href)?'app_store':'google_play',app_id:(a.href.match(/id=?([\\w.]+)/)||[])[1],placement:a.dataset.place||'page',page_path:location.pathname,transport_type:'beacon'})});
(function(w,d){var loaded=false;function go(){if(loaded)return;loaded=true;w.dataLayer=w.dataLayer||[];function gtag(){w.dataLayer.push(arguments)}w.gtag=gtag;gtag('js',new Date());gtag('config','G-TB140GED1R');for(var event of w.meowDemoQueue||[])gtag('event',event[0],event[1]);w.meowDemoQueue=[];w.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});['https://www.googletagmanager.com/gtm.js?id=GTM-K93V6LJG','https://www.googletagmanager.com/gtag/js?id=G-TB140GED1R'].forEach(function(u){var s=d.createElement('script');s.async=true;s.src=u;d.head.appendChild(s)})}['pointerdown','keydown','scroll','touchstart'].forEach(function(e){w.addEventListener(e,go,{once:true,passive:true})});w.addEventListener('load',function(){setTimeout(go,4500)},{once:true})})(window,document);</script>
${tail}</body></html>`;
  return { head, nav, foot };
}

const LEARN_ON = {
  home: ["chinese-keyboard", "chinese-keyboard-iphone", "chinese-keyboard-android", "chinese-to-pinyin", "pinyin-chart", "how-to-learn-chinese"],
  zhong: ["chinese-keyboard-iphone", "chinese-keyboard-android", "how-to-type-chinese", "chinese-keyboard"],
  "momo-hsk": ["how-to-learn-chinese", "hsk-levels", "what-is-pinyin", "pinyin-chart"],
};
const learnCardCss = fs.readFileSync(new URL("./learn/learn.css", import.meta.url), "utf8").split("\n").filter((l) => /^\.(lgrid|lcard)/.test(l)).join("");

function render(L, page, app) {
  const up = L === DEFAULT ? "" : "../";
  const tx = (o) => esc(o[L] ?? o.en);
  const u = (k) => tx(ui[k]);
  const img = (a, f) => `${up}img/${a.slug}/${f}`;
  const abs = (a, f) => `${SITE}/img/${a.slug}/${f}`;
  const nm = (a) => a.name[L] ?? a.name.en;

  const playtest = playtestCopy[L] ?? playtestCopy.en;
  const hasPlaytest = !app || app.slug === "meow-sort";
  const meowApp = apps.find((item) => item.slug === "meow-sort");
  const meowIcon = img(meowApp, imgs[meowApp.slug].iconSm);
  const playButton = (floating = false) => `<button type="button" class="chip playtest-button${floating ? " playtest-floating" : ""}" data-playtest-open="${floating ? "home" : "app_button"}" style="--c:${meowApp.color}">
    <img src="${meowIcon}" width="32" height="32" alt="" decoding="async">
    <span class="playtest-button-copy"><span>${esc(playtest.try)}</span><small>${esc(playtest.noDownload)}</small></span><span class="playtest-play-mark" aria-hidden="true"></span>
  </button>`;
  const playtestDialogs = hasPlaytest ? `
<dialog class="playtest-modal" data-playtest-modal data-game-src="${up}meow-sort-playtest/index.html?embedded&amp;lang=${L}" aria-label="${esc(playtest.try)}">
  <div class="playtest-phone">
    <button type="button" class="playtest-close" data-playtest-close aria-label="${esc(playtest.close)}" autofocus>×</button>
    <div class="playtest-screen" data-playtest-screen></div>
  </div>
</dialog>
<script src="${up}playtest.js" defer></script>` : "";
  const [title, desc] = seo[app ? app.slug : "home"]?.[L] ?? [`${nm(app)} · 88's Technologies`, app.tagline[L] ?? app.tagline.en];
  const homeOg = apps.find((a) => a.slug === "meow-sort");
  const ogImg = app ? abs(app, imgs[app.slug].iconOg) : abs(homeOg, imgs[homeOg.slug].shotsOg[0]);
  const org = { "@type": "Organization", "@id": `${SITE}/#org`, name: company.name, url: SITE, email: company.email, logo: `${SITE}/img/learn/logo.png`, sameAs: company.sameAs };
  const appLd = (a) => ({
    "@type": "MobileApplication", name: nm(a), alternateName: a.name.en, description: a.tagline[L] ?? a.tagline.en,
    operatingSystem: [a.ios && (a.tvOnly ? "tvOS" : "iOS"), a.android && "Android"].filter(Boolean).join(", "),
    applicationCategory: /game/i.test(a.kind.en) ? "GameApplication" : /keyboard/i.test(a.kind.en) ? "UtilitiesApplication" : "EducationalApplication",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    image: abs(a, imgs[a.slug].iconOg), screenshot: imgs[a.slug].shotsOg.map((f) => abs(a, f)),
    url: urlOf(L, `${a.slug}.html`), sameAs: [a.ios, a.android].filter(Boolean), inLanguage: hl(L),
    publisher: { "@type": "Organization", name: company.name, url: SITE },
  });
  const ld = app
    ? { "@context": "https://schema.org", "@graph": [appLd(app), { "@type": "BreadcrumbList", itemListElement: [["88's Technologies", "index.html"], [nm(app), page]].map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: urlOf(L, p) })) }] }
    : { "@context": "https://schema.org", "@graph": [org, { "@type": "WebSite", name: "88's Technologies", url: urlOf(L, "index.html"), inLanguage: hl(L) }, { "@type": "ItemList", itemListElement: apps.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: urlOf(L, `${a.slug}.html`), name: nm(a) })) }] };
  const learnKeys = LEARN_ON[app ? app.slug : "home"];
  const learnBand = learnKeys ? `<h2>${esc(strings[L].hub)}</h2>${learn.cards(L, learnKeys)}` : "";
  const { head, nav, foot } = shell(L, {
    page, up, home: "", title, desc, ogImg, ld, current: app?.slug, tail: playtestDialogs, css: learnKeys ? learnCardCss : "",
    meta: app?.ios && !app.tvOnly ? `<meta name="apple-itunes-app" content="app-id=${app.ios.match(/id(\d+)/)[1]}">\n` : "",
  });

  const SHOT_FEATURE = { zhong: [0, 1, 0, 2, 3] }; // which feature each screenshot shows
  const shotAlt = (a, i) => { const f = a.features[SHOT_FEATURE[a.slug]?.[i]]; return esc(f ? `${nm(a)}: ${(f[L] ?? f.en)[0]}` : `${nm(a)} – screenshot ${i + 1}`); };
  const badgeHtml = (a) => a.badge ? `<span class="badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 15.4 6.8 18.2l1-5.9-4.3-4.1 5.9-.9z"/></svg>${tx(a.badge)}</span>` : "";
  const shotW = (sm) => (sm ? 240 : 540);
  const shotH = (a, sm) => (a.slug === "zhong" ? (sm ? 427 : 960) : (sm ? 521 : 1174));

  if (!app) {
    // The centre phone (third) sits on top: Meow Sort there, with Zhong and Live Quiz 88 either side.
    const fanApps = ["momo-hsk", "zhong", "meow-sort", "live-quiz-88", "momo-block"].map((s) => apps.find((a) => a.slug === s)).concat(apps).filter((a, i, all) => a && all.indexOf(a) === i && imgs[a.slug].shotsSm[0]);
    const fan = fanApps.map((a, i) => `<a class="fanphone" href="${a.slug}.html" style="--d:${i - (fanApps.length - 1) / 2};--c:${a.color}"><img src="${img(a, imgs[a.slug].shotsSm[0])}" alt="${shotAlt(a, 0)}" width="${shotW(true)}" height="${shotH(a, true)}"${i === 0 || i === fanApps.length - 1 ? ' fetchpriority="high"' : ""}></a>`).join("");
    const card = (a) => {
      const im = imgs[a.slug];
      return `<article class="card" style="--ar:${a.ar || "9/19.5"};--c:${a.color};--soft:${a.soft};--deep:${a.deep}">
${badgeHtml(a)}
<a class="cardhead" href="${a.slug}.html">${im.icon ? `<img class="icon" src="${img(a, im.icon)}" alt="${esc(nm(a) + " icon")}" width="84" height="84" loading="lazy" decoding="async">` : ""}
<div><h3>${tx(a.name)}</h3><p class="kind">${tx(a.kind)} · ${tx(a.platforms)}</p></div></a>
<p class="tag">${tx(a.tagline)}</p>
<a class="strip" href="${a.slug}.html">${im.shotsSm.slice(0, 3).map((f, i) => `<img src="${img(a, f)}" alt="${shotAlt(a, i)}" width="${shotW(true)}" height="${shotH(a, true)}" loading="lazy" decoding="async">`).join("")}</a>
<div class="cardfoot">${storeBtns(L, a)}<a class="more" href="${a.slug}.html">${u("details")} →</a></div></article>`;
    };
    const fresh = ["meow-sort", "live-quiz-88", "zhong"].map((s) => apps.find((a) => a.slug === s)).filter(Boolean);
    const rest = apps.filter((a) => !fresh.includes(a));
    const extCard = (p) => `<article class="card" style="--c:${p.color};--soft:${p.soft};--deep:${p.deep}">
<a class="cardhead" href="${p.url}" target="_blank" rel="noopener"><span class="icon kmark" aria-hidden="true">${esc(p.iconText)}</span>
<div><h3>${tx(p.name)}</h3><p class="kind">${tx(p.kind)}</p></div></a>
<p class="tag">${tx(p.tagline)}</p>
<div class="cardfoot"><a class="store" href="${p.url}" target="_blank" rel="noopener"><span><small>Mac &amp; Windows</small>getkeyin.app</span></a><a class="more" href="${p.url}" target="_blank" rel="noopener">${u("details")} →</a></div></article>`;
    return `${head}${nav}<main>
<section class="hero band"><div class="wrap heroin"><div class="herotext">
<h1>${u("heroTitle")}</h1><p class="lead">${u("heroLead")}</p>
<div class="chips">${apps.map((a) => `<a class="chip" href="${a.slug}.html" style="--c:${a.color}">${imgs[a.slug].iconSm ? `<img src="${img(a, imgs[a.slug].iconSm)}" alt="" width="32" height="32" decoding="async">` : ""}${tx(a.short)}</a>`).join("")}</div>
</div><div class="fan">${fan}</div></div></section>
<section class="band"><div class="wrap">
<h2>${u("newRel")}</h2><div class="grid">${fresh.map(card).join("")}</div>
<h2>${u("more")}</h2><div class="grid">${rest.map(card).join("")}${otherProducts.map(extCard).join("")}</div>
${learnBand}
</div></section>${playButton(true)}</main>${foot}`;
  }

  const a = app, im = imgs[a.slug];
  return `${head}${nav}
<main style="--ar:${a.ar || "9/19.5"};--c:${a.color};--soft:${a.soft};--deep:${a.deep}">
<section class="apphero band"><div class="wrap">
<a class="back" href="./">← ${u("allApps")}</a>
<div class="apphead">${im.icon ? `<img class="icon xl" src="${img(a, im.icon)}" alt="${esc(nm(a) + " icon")}" width="128" height="128" fetchpriority="high">` : ""}
<div>${badgeHtml(a)}<p class="kind">${tx(a.kind)}</p><h1>${tx(a.name)}</h1><p class="lead">${tx(a.tagline)}</p>
${storeBtns(L, a, { big: true })}<p class="plat">${u("free")} · ${tx(a.platforms)}</p>
${hasPlaytest ? `<div class="playtest-inline"><p>${esc(playtest.ask)}</p>${playButton()}</div>` : ""}</div></div></div>
<div class="gallery" tabindex="0" aria-label="Screenshots">${im.shots.map((f, i) => `<img src="${img(a, f)}" alt="${shotAlt(a, i)}" width="540" height="${shotH(a, false)}"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`).join("")}</div>
${im.wide.length ? `<div class="gallery wide" tabindex="0" aria-label="Apple TV">${im.wide.map((f, i) => `<img src="${img(a, f)}" alt="${esc(`${nm(a)} – Apple TV ${i + 1}`)}" width="960" height="540" loading="lazy" decoding="async">`).join("")}</div>` : ""}
</section>
<section class="band"><div class="wrap">
<h2>${u("inside")}</h2>
<div class="feats">${a.features.map((f, i) => { const v = f[L] ?? f.en; return `<div class="feat"><span class="num">${i + 1}</span><h3>${esc(v[0])}</h3><p>${esc(v[1])}</p></div>`; }).join("")}</div>
<div class="cta"><div><h2>${esc((ui.getApp[L] ?? ui.getApp.en).replace("{x}", a.short[L] ?? a.short.en))}</h2><p>${u("freeDl")}</p></div>${storeBtns(L, a, { big: true })}</div>
</div></section>
<section class="band others"><div class="wrap"><h2>${u("more")}</h2>
<div class="otherrow">${apps.filter((o) => o !== a).map((o) => `<a class="other" href="${o.slug}.html" style="--c:${o.color};--soft:${o.soft}">${imgs[o.slug].iconSm ? `<img src="${img(o, imgs[o.slug].iconSm)}" alt="" width="52" height="52" loading="lazy" decoding="async">` : ""}<span><b>${tx(o.short)}</b><small>${tx(o.kind)}</small></span></a>`).join("")}</div>
</div></section>
${learnBand ? `<section class="band"><div class="wrap">${learnBand}</div></section>` : ""}</main>${foot}`;
}

const learn = buildLearn({ LANGS, ui, apps, imgs, OUT, shell, storeBtns, urlOf, hl, dirOf, esc, SITE, DEFAULT, company });
const pages = ["index.html", ...apps.map((a) => `${a.slug}.html`)];
for (const [L] of LANGS) {
  const dir = path.join(OUT, dirOf(L));
  fs.mkdirSync(dir, { recursive: true });
  for (const p of pages) fs.writeFileSync(path.join(dir, p), render(L, p, apps.find((a) => `${a.slug}.html` === p)));
}

// sitemap + robots
const lastmod = (p) => (learnPages.includes(p) ? updatedOf(p) : APPS_UPDATED);
const sm = [...pages, ...learnPages].flatMap((p) => LANGS.map(([L]) => `<url><loc>${urlOf(L, p)}</loc><lastmod>${lastmod(p)}</lastmod>${LANGS.map(([l]) => `<xhtml:link rel="alternate" hreflang="${hl(l)}" href="${urlOf(l, p)}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${urlOf(DEFAULT, p)}"/></url>`));
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sm.join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log("built", pages.length * LANGS.length, "app pages and", learn.count, "guide and tool pages");
