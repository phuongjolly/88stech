// Checks the built site: node scripts/check-site.mjs _site
// Links, language alternates, canonicals, sitemap, structured data, titles and leftover Markdown.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, posix } from "node:path";

const root = process.argv[2] ?? "_site", base = "https://88stechnologies.com";
const files = readdirSync(root, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".html") && !f.startsWith("meow-sort-playtest/")); // the game only loads inside a frame
const urlOf = (f) => `${base}/${f.replace(/(^|\/)index\.html$/, "$1")}`;
const fileOf = (u) => { const p = decodeURI(u.replace(base, "").replace(/[?#].*$/, "")); return p.endsWith("/") || p === "" ? `${p}index.html` : p; };
const bad = [], fail = (f, m) => bad.push(`${f}: ${m}`);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]?.replaceAll("&amp;", "&");
const pages = new Map(), titles = new Map(), descs = new Map();

for (const f of files) {
  const html = readFileSync(join(root, f), "utf8"), head = html.slice(0, html.indexOf("</head>"));
  const body = html.slice(html.indexOf("<body")).replace(/<(script|style)[\s\S]*?<\/\1>/g, "");
  const tags = (n) => [...html.matchAll(new RegExp(`<${n}\\s[^>]*>`, "g"))].map((m) => m[0]);
  const noindex = /name="robots" content="[^"]*noindex/.test(head) || /http-equiv="refresh"/.test(head);
  const links = tags("link"), canonical = links.filter((l) => attr(l, "rel") === "canonical").map((l) => attr(l, "href"));
  const alts = links.filter((l) => attr(l, "hreflang")).map((l) => [attr(l, "hreflang"), attr(l, "href")]);
  pages.set(f, { noindex, alts, lang: attr(html.match(/<html[^>]*>/)[0], "lang") });

  for (const t of [...tags("a"), ...links, ...tags("img"), ...tags("script"), ...tags("source"), ...tags("audio")]) {
    const refs = [attr(t, "href"), attr(t, "src"), ...(attr(t, "srcset") ?? "").split(",").map((s) => s.trim().split(" ")[0])];
    for (const r of refs) {
      if (!r || /^(mailto:|tel:|data:|#)/.test(r) || (/^(https?:)?\/\//.test(r) && !r.startsWith(base))) continue;
      const path = fileOf(r.startsWith(base) ? r : r.startsWith("/") ? r : `/${posix.join(posix.dirname(f), r.replace(/[?#].*$/, "") || posix.basename(f))}${r.replace(/[?#].*$/, "").endsWith("/") || r === "./" ? "/" : ""}`.replace("//", "/"));
      if (!existsSync(join(root, path))) fail(f, `broken link ${r}`);
    }
  }
  for (const m of html.matchAll(/data-say="([^"]+)"/g)) for (const s of m[1].split(" ")) if (!existsSync(join(root, "learn/audio", `${s}.mp3`))) fail(f, `no recording for ${s}`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { fail(f, `JSON-LD ${e.message}`); } }
  if (noindex) continue;

  if (canonical.length !== 1 || canonical[0] !== urlOf(f)) fail(f, `canonical ${canonical}`);
  if ((body.match(/<h1[\s>]/g) ?? []).length !== 1) fail(f, "needs exactly one h1");
  for (const t of tags("img")) if (attr(t, "alt") === undefined || !attr(t, "width") || !attr(t, "height")) fail(f, `image without alt or size: ${attr(t, "src")}`);
  const text = body.replace(/<[^>]+>/g, " ");
  if (/\*\*|\[\[|\]\(|\{[a-z]+[1-5]\}|undefined|\bNaN\b/.test(text)) fail(f, `leftover markup: ${text.match(/.{0,20}(\*\*|\[\[|\]\(|\{[a-z]+[1-5]\}|undefined|\bNaN\b).{0,20}/)?.[0]}`);
  const title = head.match(/<title>([^<]*)/)?.[1], desc = head.match(/name="description" content="([^"]*)/)?.[1];
  if (!title || !desc) fail(f, "no title or description");
  for (const [map, v, n] of [[titles, title, "title"], [descs, desc, "description"]]) { const k = `${pages.get(f).lang} ${v}`; if (map.has(k)) fail(f, `same ${n} as ${map.get(k)}`); else map.set(k, f); }
}
// every language version must list the same alternates, itself included
for (const [f, p] of pages) {
  if (p.noindex) continue;
  if (!p.alts.some(([, u]) => u === urlOf(f))) fail(f, "hreflang does not list the page itself");
  if (!p.alts.some(([l]) => l === "x-default")) fail(f, "no x-default");
  const mine = p.alts.map((a) => a.join(" ")).sort().join();
  for (const [l, u] of p.alts) {
    const q = pages.get(fileOf(u).replace(/^\//, ""));
    if (!q) { fail(f, `hreflang to missing ${u}`); continue; }
    if (q.alts.map((a) => a.join(" ")).sort().join() !== mine) fail(f, `hreflang differs from ${u}`);
    if (l !== "x-default" && q.lang !== l) fail(f, `hreflang ${l} but ${u} has lang=${q.lang}`);
  }
}
const map = readFileSync(join(root, "sitemap.xml"), "utf8"), locs = new Set([...map.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]));
for (const [f, p] of pages) if (p.noindex === locs.has(urlOf(f))) fail(f, p.noindex ? "noindex page in the sitemap" : "missing from the sitemap");
for (const u of locs) if (!existsSync(join(root, fileOf(u)))) fail("sitemap.xml", `lists missing ${u}`);

console.log(`${files.length} pages, ${locs.size} in the sitemap, ${bad.length} problems`);
if (bad.length) { console.log(bad.slice(0, 40).join("\n")); process.exit(1); }
