// Tool and guide pages. The text of each lives in content/<lang>/<key>.md; this is what they share.
// `updated` feeds the visible date, structured data and the sitemap: change it when the text changes.
export const pages = [
  { key: "chinese-keyboard", kind: "tool", app: "zhong", art: ["ni'hao", "你好"], related: ["chinese-keyboard-iphone", "how-to-type-chinese", "chinese-to-pinyin", "best-chinese-keyboard"] },
  { key: "chinese-to-pinyin", kind: "tool", app: "zhong", art: ["你好", "nǐ hǎo"], related: ["chinese-keyboard", "what-is-pinyin", "pinyin-tone-marks", "how-to-learn-chinese"] },
  { key: "pinyin-tone-marks", kind: "tool", app: "zhong", art: ["ma1 ma2 ma3 ma4", "mā má mǎ mà"], related: ["how-to-type-pinyin", "chinese-to-pinyin", "pinyin-chart", "what-is-pinyin"] },
  { key: "pinyin-chart", kind: "tool", app: "momo-hsk", art: ["b p m f", "bō pō mō fō"], related: ["what-is-pinyin", "how-to-type-pinyin", "how-to-learn-chinese", "chinese-keyboard"] },
  { key: "chinese-keyboard-iphone", kind: "guide", app: "zhong", art: ["iPhone · iPad", "拼音"], related: ["how-to-type-chinese", "best-chinese-keyboard", "chinese-keyboard-android", "how-to-type-pinyin"], sources: ["https://support.apple.com/guide/iphone/iph73b71eb/ios"] },
  { key: "chinese-keyboard-android", kind: "guide", app: "zhong", art: ["Android", "拼音"], related: ["how-to-type-chinese", "best-chinese-keyboard", "chinese-keyboard-iphone", "chinese-keyboard"], sources: ["https://support.google.com/gboard/answer/7068494", "https://www.samsung.com/us/support/answer/ANS10001592"] },
  { key: "how-to-type-chinese", kind: "guide", app: "zhong", art: ["wo'xiang'xue", "我想学"], related: ["chinese-keyboard-iphone", "chinese-keyboard-android", "chinese-keyboard", "what-is-pinyin"], sources: ["https://support.apple.com/guide/chinese-input-method/cim6023ab944/mac", "https://support.microsoft.com/windows/microsoft-simplified-chinese-ime-9b962a3b-2fa4-4f37-811c-b1886320dd72"] },
  { key: "best-chinese-keyboard", kind: "guide", app: "zhong", art: ["shi'jian", "时间 · 事件"], related: ["chinese-keyboard-iphone", "chinese-keyboard-android", "how-to-type-chinese", "how-to-learn-chinese"] },
  { key: "how-to-type-pinyin", kind: "guide", app: "zhong", art: ["ni3 hao3", "nǐ hǎo"], related: ["pinyin-tone-marks", "what-is-pinyin", "chinese-to-pinyin", "how-to-type-chinese"] },
  { key: "what-is-pinyin", kind: "guide", app: "momo-hsk", art: ["zhōng wén", "中文"], related: ["pinyin-chart", "how-to-type-pinyin", "how-to-learn-chinese", "how-to-type-chinese"] },
  { key: "how-to-learn-chinese", kind: "guide", app: "momo-hsk", art: ["xué zhōng wén", "学中文"], related: ["what-is-pinyin", "hsk-levels", "pinyin-chart", "chinese-keyboard"], sources: ["https://www.state.gov/foreign-language-training/"] },
  { key: "hsk-levels", kind: "guide", app: "momo-hsk", art: ["HSK 1 – 9", "汉语水平考试"], related: ["how-to-learn-chinese", "what-is-pinyin", "chinese-to-pinyin", "best-chinese-keyboard"], sources: ["https://www.chinesetest.cn/HSK", "https://studycli.org/hsk/the-new-hsk/"] },
].map((p) => ({ published: "2026-12-24", updated: "2026-12-24", ...p, path: `${p.kind === "tool" ? "tools" : "learn"}/${p.key}.html` }));
