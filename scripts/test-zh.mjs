// node scripts/test-zh.mjs – checks the Pinyin tools' logic. No dependencies.
import fs from "node:fs";
import assert from "node:assert/strict";
import { Dict, mark, numbersToMarks, marksToNumbers } from "../site/learn/js/zh-core.js";

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../site/learn/data/${f}`, import.meta.url), "utf8"));
console.time("load"); const dict = new Dict(read("dict.json")); console.timeEnd("load");
dict.setGloss(read("gloss.en.json"));

// tone marks
for (const [s, t, want] of [["hao", 3, "hǎo"], ["lv", 4, "lǜ"], ["liu", 2, "liú"], ["gui", 4, "guì"], ["dou", 1, "dōu"], ["xiong", 2, "xióng"], ["nve", 4, "nüè"], ["ma", 5, "ma"], ["Er", 4, "Èr"]]) assert.equal(mark(s, t), want);
for (const [a, b] of [
  ["ni3 hao3", "nǐ hǎo"], ["Bei3jing1", "Běijīng"], ["nv3 er2", "nǚ ér"], ["lu:4 se4", "lǜ sè"], ["lü4", "lǜ"], ["xie4xie5", "xièxie"], ["zhong1guo2 ren2.", "zhōngguó rén."], ["pinyin1", "pinyīn"],
  ["HSK 3 in 2026", "HSK 3 in 2026"], ["I am 5", "I am 5"], ["NI3 HAO3", "NǏ HǍO"],
]) assert.equal(numbersToMarks(a), b);
for (const [a, b] of [["nǐ hǎo", "ni3 hao3"], ["Běijīng", "Bei3jing1"], ["lǜsè", "lü4se4"], ["xièxie", "xie4xie5"], ["Xī'ān", "Xi1'an1"], ["hello", "hello"], ["zhōngguó", "zhong1guo2"]]) assert.equal(marksToNumbers(a), b);

// typing: the first candidate for whole sentences
const typed = {
  nihao: "你好", nh: "你好", nih: "你好", wo: "我", shijian: "时间", xiexie: "谢谢", lvse: "绿色", nvhai: "女孩", lve: "略", lue: "略", "xi'an": "西安", xian: "先", zhongguo: "中国", 
  woxiangxuezhongwen: "我想学中文", woaini: "我爱你", nijiaoshenmemingzi: "你叫什么名字", jintiantianqihenhao: "今天天气很好", woshiyuenanren: "我是越南人",
  womenyiqiquchifanba: "我们一起去吃饭吧", mingtianjian: "明天见", zhegeduoshaoqian: "这个多少钱", qingwenxishoujianzainali: "请问洗手间在哪里", woyaoyibeikafei: "我要一杯咖啡",
  wozaixuexihanyu: "我在学习汉语", nihuishuozhongwenma: "你会说中文吗", duibuqiwotingbudong: "对不起我听不懂", xinniankuaile: "新年快乐", shengrikuaile: "生日快乐",
  wojintianhenmangsuoyibuquxuexiao: "我今天很忙所以不去学校", tashiwodehaopengyou: "他是我的好朋友", womendianwaimaiba: "我们点外卖吧", jiawoweixinba: "加我微信吧",
};
let ok = 0;
for (const [p, want] of Object.entries(typed)) {
  const got = dict.candidates(p).map((c) => c.w);
  const at = got.indexOf(want);
  if (at === 0) ok++; else console.log(`  ${p}: want ${want}, got ${got.slice(0, 5).join(" ")}${at > 0 ? ` (at ${at + 1})` : ""}`);
}
console.log(`typing: ${ok}/${Object.keys(typed).length} right first time`);
assert.ok(ok / Object.keys(typed).length >= 0.85, "typing accuracy dropped");
const pick = dict.candidates("nihaoma").find((c) => c.w === "你好"); assert.equal(pick.end, 5);
assert.equal(dict.candidates("xi'an").find((c) => c.w === "西").end, 3);
// other keyboards: Russian layout, Turkish ı, typed tone marks, ü
for (const [a, w] of [["тшрфщ", "你好"], ["nıhao", "你好"], ["nǐhǎo", "你好"], ["lüxing", "旅行"], ["lǚxíng", "旅行"]]) assert.equal(dict.candidates(a)[0].w, w, a);

// reading
const read1 = (t) => dict.segment(t).map((x) => (x.entry ? dict.pinyin(x.entry).replace(/ /g, "") : x.text)).join(" ");
for (const [t, want] of [["你好，我想学中文。", "nǐhǎo ， wǒ xiǎng xué zhōngwén 。"], ["银行", "yínháng"], ["旅行", "lǚxíng"], ["长城很长", "chángchéng hěn cháng"], ["我觉得很好", "wǒ juéde hěnhǎo"], ["睡觉", "shuìjiào"], ["音乐", "yīnyuè"], ["快乐", "kuàilè"], ["學習漢語", "xuéxí hànyǔ"], ["便宜", "piányi"]]) assert.equal(read1(t), want);
assert.equal(dict.convert("我们学习汉语，头发很长，以后发展", "trad"), "我們學習漢語，頭髮很長，以後發展");
assert.equal(dict.convert("我們學習漢語", "simp"), "我们学习汉语");
for (const s of ["woxiangxuezhongwen", "wojintianhenmangsuoyibuquxuexiao", "wxxzw"]) { const t = performance.now(); dict.candidates(s); console.log(s, (performance.now() - t).toFixed(1), "ms"); }
console.log("ok");
