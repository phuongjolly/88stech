// Regenerates site/learn/data/{dict,gloss.en,gloss.vi}.json, the word list behind the
// Pinyin tools. Not part of the site build; run it only to refresh the data.
//
//   node scripts/build-dict.mjs <sources.json>
//
// sources.json: { "rawdict": ..., "cedict": ..., "meanings": ..., "hsk": ..., "pinyinPro": ... }
// See site/learn/data/README.md for where each source comes from and its licence.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const src = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const OUT = path.resolve(import.meta.dirname, "../site/learn/data");
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const { pinyin } = await import(pathToFileURL(src.pinyinPro).href);

const HAN = /^\p{Script=Han}+$/u;
const canon = (s) => s.toLowerCase().replace(/u:|ü/g, "v").replace(/^r(\d?)$/, "er$1");
const strip = (s) => s.replace(/\d/g, "");

// 1. CC-CEDICT: tone-marked readings and Traditional forms.
const cedict = new Map();
for (const e of json(src.cedict)) {
  if (!HAN.test(e.simplified)) continue;
  const syl = e.pinyin.split(" ").map(canon);
  if (syl.length !== [...e.simplified].length || syl.some((s) => !/^[a-z]+[1-5]$/.test(s))) continue;
  const minor = /^(surname|variant of|old variant|used in|\(bound form\)|see )/i.test(e.english[0] || "") || /^[A-Z]/.test(e.pinyin);
  if (!cedict.has(e.simplified)) cedict.set(e.simplified, []);
  cedict.get(e.simplified).push({ syl, trad: e.traditional, minor });
}

// 2. Word frequencies, from Android's open-source Pinyin IME. Flag 1 marks characters outside GB 2312.
const rows = [];
const text = fs.readFileSync(src.rawdict);
for (const line of text.subarray(2).toString("utf16le").split(/\r?\n/)) {
  const [w, f, flag, ...py] = line.trim().split(/\s+/);
  if (!w || flag !== "0" || !HAN.test(w) || py.length !== [...w].length) continue;
  rows.push({ w, f: +f, key: py.map((p) => p.replace(/^([ln])ue$/, "$1ve")) });
}

// 3. HSK 3.0 (2025 syllabus) levels, plus HSK and everyday words the 2009 list is missing.
const have = new Set(rows.map((r) => r.w));
const level = new Map();
const add = (w, f) => {
  if (have.has(w) || !HAN.test(w)) return;
  const e = cedict.get(w)?.find((x) => !x.minor) || cedict.get(w)?.[0];
  const key = e ? e.syl.map(strip) : pinyin(w, { toneType: "none", type: "array", v: true });
  have.add(w);
  rows.push({ w, f, key });
};
for (const h of json(src.hsk)) {
  const l = h.level.map((x) => +(x.match(/^newest-(\d)$/) || [])[1]).filter(Boolean)[0];
  if (l) level.set(h.simplified, l);
  if (l || h.level.length) add(h.simplified, [0, 9000, 6000, 4000, 2500, 1500, 1000, 500][l || 7]);
}
for (const [w, f] of Object.entries({
  微信: 30000, 抖音: 9000, 小红书: 3000, 网红: 3000, 点赞: 5000, 扫码: 3000, 高铁: 6000, 不客气: 6000, 共享单车: 800,
  一杯: 9000, 直播: 6000, 快递: 6000, 二维码: 5000, 自拍: 2500, 刷卡: 1500, 越南人: 1500, 加拿大人: 800, 打字: 3000,
  多少钱: 9000, 生日快乐: 6000, 新年快乐: 6000, 人工智能: 3000, 奶茶: 4000, 外卖: 5000,
})) {
  const r = rows.find((x) => x.w === w);
  if (r) r.f = Math.max(r.f, f); else add(w, f);
}

// 4. One tone-marked reading per (word, toneless Pinyin).
const proRead = (w) => pinyin(w, { toneType: "num", type: "array", v: true }).map((s) => canon(s).replace(/0$/, "5"));
const tonesFor = (r) => {
  const key = r.key.join(" ");
  const opts = (cedict.get(r.w) || []).filter((e) => e.syl.map(strip).join(" ") === key);
  if (say[r.w] && strip(say[r.w]) === key) return { syl: say[r.w].split(" "), trad: r.w === "东西" ? "東西" : r.w === "告诉" ? "告訴" : null };
  const pro = proRead(r.w).join(" ");
  const hit = opts.find((e) => e.syl.join(" ") === pro) || opts.find((e) => !e.minor) || opts[0];
  if (hit) return { syl: hit.syl, trad: hit.trad };
  const syl = pro.split(" ");
  if (syl.map(strip).join(" ") === key) return { syl, trad: null };
  // Reading differs from pinyin-pro's: build it from single characters.
  const parts = [...r.w].map((c, i) => (cedict.get(c) || []).filter((e) => strip(e.syl[0]) === r.key[i]));
  if (parts.some((p) => !p.length)) return null;
  return { syl: parts.map((p) => (p.find((e) => !e.minor) || p[0]).syl[0]), trad: null };
};
// Traditional form of one character. Words only store theirs when it is not simply this, character by character.
const charTrad = (c) => {
  if (oneToMany[c]) return oneToMany[c];
  const e = (cedict.get(c) || []).filter((x) => !x.minor);
  return !e.length || e.some((x) => x.trad === c) ? c : e[0].trad;
};

// Readings and Traditional forms where the dictionaries' first choice is not the everyday one.
const say = { 只: "zhi3", 东西: "dong1 xi5", 告诉: "gao4 su5", 一个: "yi1 ge4", 啦: "la5", 地方: "di4 fang5", 妈: "ma1" };
const oneToMany = { 后: "後", 几: "幾", 云: "雲", 里: "裡", 丑: "醜", 冲: "衝", 范: "範", 准: "準", 只: "只", 面: "面", 台: "台", 干: "乾" };
const total = rows.reduce((n, r) => n + r.f, 0);
const byKey = new Map();
let dropped = 0, rare = 0;
for (const r of rows) {
  const t = tonesFor(r);
  if (!t || /^(m|ng|hng)$/.test(r.key[0])) { dropped++; continue; } // vowel-less sighs would match every word starting with m
  const key = r.key.join(" ");
  const c = Math.round(-Math.log(r.f / total) * 10);
  if ([...r.w].length > 1 && !cedict.has(r.w) && !level.has(r.w) && c > 118) { rare++; continue; }
  const plain = [...r.w].map(charTrad).join("");
  const trad = t.trad?.replace(/裏/g, "裡");
  const e = {
    w: r.w, t: t.syl.map((s) => s.slice(-1)).join(""),
    c, l: level.get(r.w) || "", tr: r.w.length === 1 ? plain : (trad && trad !== plain ? trad : ""),
  };
  if (!byKey.has(key)) byKey.set(key, []);
  if (!byKey.get(key).some((x) => x.w === e.w)) byKey.get(key).push(e);
}

// 5. Short meanings, first senses only.
const brief = (s, max) => {
  if (!s) return "";
  const senses = s.replace(/\([^()]*\)/g, "").replace(/[\p{Script=Han}|]*\[[^\]]*\]/gu, "").split(/;/)
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => x && !/^(surname|họ |CL|LT:|see$|variant of|old variant|see |abbr\. for|also written|Taiwan pr|used in|xem |biến thể)/i.test(x) && !/\bpr\.|\p{Script=Han}/u.test(x));
  let out = "";
  for (const x of senses) {
    const next = out ? `${out}; ${x}` : x;
    if (next.length > max) break;
    out = next;
    if (out.split(";").length === 3) break;
  }
  return out || (senses[0] ? `${senses[0].slice(0, max - 1).replace(/\s+\S*$/, "")}…` : "");
};
const mean = json(src.meanings);
// Common words whose first dictionary sense is not the everyday one.
const fix = {
  打: ["to hit; to play; to make (a call)", "đánh; chơi; gọi (điện)"], 行: ["OK; to walk; row", "được; đi; hàng"],
  还: ["still; also; to return", "vẫn; còn; trả lại"], 长: ["long; to grow", "dài; lớn lên"], 地: ["ground; -ly (particle)", "đất; trợ từ trạng ngữ"],
  得: ["to get; must; (particle)", "được; phải; trợ từ bổ ngữ"], 着: ["-ing (particle)", "đang (trợ từ)"], 过: ["to pass; (past particle)", "qua; đã từng"],
  微信: ["WeChat", "WeChat"], 外卖: ["food delivery; takeout", "đồ ăn giao tận nơi"], 拼音: ["Pinyin", "bính âm; Pinyin"], 和: ["and; with", "và; với"],
  多少钱: ["how much (money)?", "bao nhiêu tiền?"],
  场: ["place; field; (event counter)", "nơi; sân; lượng từ sự kiện"], 件: ["item; (counter for clothes, matters)", "món; lượng từ (áo, việc)"], 张: ["sheet; (counter for flat things)", "tờ; lượng từ vật phẳng"],
  海: ["sea; ocean", "biển"], 杭: ["Hangzhou (short)", "Hàng Châu (viết tắt)"], 东西: ["thing; stuff", "đồ vật; thứ"], 威信: ["prestige; reputation", "uy tín"],
  会: ["can; will", "biết; sẽ"], 要: ["to want; will", "muốn; cần; sẽ"], 能: ["can; be able to", "có thể"], 就: ["then; just", "thì; ngay"], 上: ["on; up", "trên; lên"], 下: ["under; down; next", "dưới; xuống"],
  一个: ["one; a", "một; một cái"], 吧: ["(suggestion or guess particle)", "nhé; đi (trợ từ)"], 到: ["to arrive; to; until", "đến; tới"], 对: ["right; correct; towards", "đúng; đối với"],
  没: ["not (have not)", "không; chưa"], 这个: ["this; this one", "cái này"], 个: ["(general measure word)", "cái (lượng từ chung)"], 中: ["middle; in; China", "giữa; trong; Trung"], 为: ["for; because of", "vì; cho"],
  与: ["and; with (formal)", "và; với (trang trọng)"], 给: ["to give; for", "cho; đưa"], 用: ["to use", "dùng"], 等: ["to wait; etc.", "đợi; vân vân"], 做: ["to do; to make", "làm"], 恩: ["mm-hm; kindness", "ừ; ân huệ"],
  从: ["from; since", "từ"], 后: ["after; behind", "sau; phía sau"], 而: ["and; but", "mà; và"], 将: ["will; about to", "sẽ"], 时: ["time; when", "lúc; giờ"], 不过: ["but; only", "nhưng; chỉ"], 么: ["(suffix in 什么, 怎么)", "hậu tố trong 什么, 怎么"],
  啦: ["(了 + 啊, lively ending)", "rồi đấy; nhé (trợ từ)"], 以: ["with; by means of", "bằng; lấy"], 你们: ["you (plural)", "các bạn"], 让: ["to let; to make", "để; khiến"], 啊: ["ah; oh (particle)", "a; à (trợ từ)"], 并: ["and; also", "và; đồng thời"], 呀: ["ah; oh (particle)", "a; nha (trợ từ)"],
  新: ["new", "mới"], 于: ["at; in; on (formal)", "ở; tại (trang trọng)"], 可: ["can; may", "có thể; được"], 号: ["number; date", "số; ngày (mùng)"], 嘛: ["(obvious point particle)", "mà (trợ từ)"], 太: ["too; very", "quá; rất"], 才: ["only then; just", "mới; chỉ"], 比: ["than; to compare", "so với; hơn"],
  跟: ["with; to follow", "với; theo"], 大家: ["everyone", "mọi người"], 最: ["most; -est", "nhất"], 一定: ["definitely; must", "nhất định; chắc chắn"], 一起: ["together", "cùng nhau"], 出: ["to go out; to come out", "ra; đi ra"], 叫: ["to be called; to call", "tên là; gọi"], 看看: ["to take a look", "xem thử"],
  话: ["words; speech", "lời nói; câu chuyện"], 向: ["towards", "hướng về"], 哈: ["ha!", "ha!"], 家: ["home; family", "nhà; gia đình"], 当: ["when; to be (a role)", "khi; làm (nghề)"], 一般: ["usually; ordinary", "thường; bình thường"], 上海: ["Shanghai", "Thượng Hải"], 不错: ["not bad; pretty good", "không tồi; khá tốt"], 之: ["of; it (formal)", "của; nó (văn viết)"],
  别: ["don't; other", "đừng; khác"], 更: ["even more", "càng; hơn"], 由: ["by; from", "do; từ"], 加: ["to add; plus", "thêm; cộng"], 所: ["(place counter); that which", "lượng từ (trường, nhà); mà"], 一点: ["a little", "một chút"], 作为: ["as; in the role of", "với tư cách là"], 带: ["to bring; to take along", "mang theo; dẫn"],
  只: ["only", "chỉ"], 老: ["old", "già; cũ"], 像: ["to be like; to look like", "giống như"], 刚: ["just now", "vừa mới"], 卡: ["card; stuck", "thẻ; bị kẹt"], 告诉: ["to tell", "nói cho biết; kể"], 吃饭: ["to eat; to have a meal", "ăn cơm"], 一次: ["once; one time", "một lần"], 元: ["yuan (currency)", "tệ; nhân dân tệ"],
  高: ["tall; high", "cao"], 两: ["two", "hai"], 块: ["yuan (spoken); piece", "tệ (khẩu ngữ); miếng"], 本: ["(counter for books)", "quyển (lượng từ)"], 猫: ["cat", "mèo"], 狗: ["dog", "chó"], 茶: ["tea", "trà"], 水: ["water", "nước"], 妈: ["mom", "mẹ"], 爸: ["dad", "bố"], 马: ["horse", "ngựa"], 麻: ["hemp; numb", "cây gai; tê"], 骂: ["to scold", "mắng"],
  把: ["(marks the object)", "trợ từ đưa tân ngữ lên trước"], 被: ["by (passive)", "bị; được"], 里: ["in; inside", "trong"], 点: ["o'clock; a little; to order", "giờ; một chút; gọi món"], 看: ["to look; to read", "nhìn; xem"],
};
const lines = [], en = [], vi = [];
for (const [key, list] of [...byKey].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  list.sort((a, b) => a.c - b.c);
  lines.push([key, ...list.map((e) => [e.w, e.t, e.c, e.l, e.tr === e.w ? "" : e.tr].join(",").replace(/,+$/, ""))].join("\t"));
  for (const e of list) {
    const m = mean[e.w] || {};
    en.push(fix[e.w]?.[0] ?? brief(m.en, 40));
    vi.push(fix[e.w]?.[1] ?? brief(m.vi, 44));
  }
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "dict.json"), JSON.stringify(lines.join("\n")));
fs.writeFileSync(path.join(OUT, "gloss.en.json"), JSON.stringify(en.join("\n")));
fs.writeFileSync(path.join(OUT, "gloss.vi.json"), JSON.stringify(vi.join("\n")));
console.log({ keys: lines.length, words: en.length, dropped, rare, noEn: en.filter((x) => !x).length, noVi: vi.filter((x) => !x).length });
