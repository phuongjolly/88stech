// Names shared by the guides and tools in every site language: an iPhone menu name here,
// interface text in content/<lang>/strings.json, page text in content/<lang>/*.md.
import fs from "node:fs";
export const FOOTER = ["chinese-keyboard", "chinese-to-pinyin", "pinyin-chart", "chinese-keyboard-iphone", "chinese-keyboard-android", "how-to-type-chinese"];

// "Keyboards", the row to open on Zhong's page in the iPhone's Settings. iOS has no Filipino, so fil uses English.
export const keyboards = {
  en: "Keyboards", vi: "Bàn phím", zh: "键盘", tw: "鍵盤", ja: "キーボード", ko: "키보드", es: "Teclados", th: "แป้นพิมพ์", id: "Papan Ketik",
  fr: "Claviers", de: "Tastaturen", pt: "Teclados", ru: "Клавиатуры", tr: "Klavyeler", it: "Tastiere", ms: "Papan Kekunci", fil: "Keyboards",
};

const content = new URL("./content/", import.meta.url);
export const strings = Object.fromEntries(fs.readdirSync(content).map((l) => [l, JSON.parse(fs.readFileSync(new URL(`${l}/strings.json`, content), "utf8"))]));
