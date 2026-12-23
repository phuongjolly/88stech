// A small Markdown subset for the guides: headings, paragraphs, lists, tables, > notes, **bold**, *emphasis* (one word), `code`,
// links and [[blocks]]. {ma1} becomes a button that plays the syllable.
// Links: [text](key:page-key), [text](app:zhong), [text](#heading-on-this-page) or a full URL. An unknown key fails the build.
import { mark, SYLLABLES } from "./js/zh-core.js";

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const slugify = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
export const plain = (s) => s.replace(/\{([a-z]+)([1-5])\}/g, (_, a, t) => mark(a, +t)).replace(/\*|`/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

// Baloo 2, the heading font, draws ā badly and lacks ǎ, so Pinyin in titles is set in Nunito.
const TONED = /[^\s<>&]*[āēīōūǎěǐǒǔǖǘǚǜ][^\s<>&]*(?: [āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ](?![\p{L}]))*/gu;
export const pinyinFont = (html) => html.replace(TONED, (m) => `<span class="tm">${m}</span>`);

export function md(src, { link, block, cjkPage }) {
  const han = (s) => cjkPage ? s : s.replace(/\p{Script=Han}+(?:[，。？！、\s]*\p{Script=Han}+)*[。？！]?/gu, (m) => `<span lang="zh-Hans">${m}</span>`);
  const say = (syl, t) => {
    if (!SYLLABLES.has(syl)) throw new Error(`unknown syllable {${syl}${t}}`);
    return `<button type="button" class="say" data-say="${syl}${t}">${mark(syl, +t)}</button>`;
  };
  const inline = (s) => {
    const keep = []; // finished HTML, so later rules leave it alone
    const hold = (h) => `\u0001${keep.push(h) - 1}\u0002`;
    let t = esc(s)
      .replace(/`` (.+?) ``/g, (_, c) => hold(`<kbd>${c}</kbd>`)) // `` ` `` is the backtick key
      .replace(/`([^`]+)`/g, (_, c) => hold(`<kbd>${c}</kbd>`))
      .replace(/\{([a-z]+)([1-5])\}/g, (_, a, n) => hold(say(a, n)))
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, to) => {
        const url = /^(https?:|#)/.test(to) ? to : link(to);
        return hold(`<a href="${url}"${/^https?:/.test(url) ? ' rel="noopener"' : ""}>${inline(text)}</a>`);
      })
      .replace(/\*\*([^*]+)\*\*/g, (_, b) => `${hold("<strong>")}${b}${hold("</strong>")}`)
      .replace(/\*([^*\s]+)\*/g, (_, b) => `${hold("<em>")}${b}${hold("</em>")}`);
    return han(t).replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
  };
  const out = [], toc = [], lines = src.trim().split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    let m;
    if ((m = l.match(/^(##+) (.+)$/))) {
      const id = slugify(plain(m[2]));
      if (m[1].length === 2) toc.push([id, plain(m[2])]);
      out.push(`<h${m[1].length} id="${id}">${pinyinFont(inline(m[2]))}</h${m[1].length}>`);
    } else if ((m = l.match(/^\[\[([a-z-]+)(?::([^\]]+))?\]\]$/))) {
      out.push(block(m[1], m[2]));
    } else if (/^(- |\d+\. )/.test(l)) {
      const ol = /^\d/.test(l), items = [];
      while (i < lines.length && /^(- |\d+\. )/.test(lines[i])) items.push(lines[i++].replace(/^(- |\d+\. )/, ""));
      i--;
      out.push(`<${ol ? "ol" : "ul"}>${items.map((x) => `<li>${inline(x)}</li>`).join("")}</${ol ? "ol" : "ul"}>`);
    } else if (l.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++].slice(1, -1).split("|").map((c) => c.trim()));
      i--;
      const [h, , ...b] = rows;
      out.push(`<div class="tablewrap" tabindex="0"><table><thead><tr>${h.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${b.map((r) => `<tr>${r.map((c, j) => j ? `<td>${inline(c)}</td>` : `<th scope="row">${inline(c)}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (l.startsWith("> ")) {
      const q = [];
      while (i < lines.length && lines[i].startsWith("> ")) q.push(lines[i++].slice(2));
      i--;
      out.push(`<aside class="note">${q.map((x) => `<p>${inline(x)}</p>`).join("")}</aside>`);
    } else out.push(`<p>${inline(l)}</p>`);
  }
  return { html: out.join("\n"), toc };
}

/** Front matter (title, seo, desc, card, lead) and body. */
export function parse(file, text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: no front matter`);
  const f = Object.fromEntries(m[1].split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ["title", "seo", "desc", "card", "lead"]) if (!f[k]) throw new Error(`${file}: missing "${k}"`);
  return { ...f, body: m[2] };
}
