// Names shared by the guides and tools in every site language: the iPhone's own menu names here,
// interface text in content/<lang>/strings.json, page text in content/<lang>/*.md.
import fs from "node:fs";
export const FOOTER = ["chinese-keyboard", "chinese-to-pinyin", "pinyin-chart", "chinese-keyboard-iphone", "chinese-keyboard-android", "how-to-type-chinese"];

// Settings › General › Keyboard › Keyboards › Add New Keyboard…, as iOS shows it. iOS has no Filipino, so fil uses English.
const m = (settings, general, keyboard, keyboards, add, chs, hand) => ({ settings, general, keyboard, keyboards, add, chs, hand });
export const ios = {
  en: m("Settings", "General", "Keyboard", "Keyboards", "Add New Keyboard…", "Chinese, Simplified", "Handwriting"),
  vi: m("Cài đặt", "Cài đặt chung", "Bàn phím", "Bàn phím", "Thêm bàn phím mới…", "Tiếng Trung giản thể", "Viết tay"),
  zh: m("设置", "通用", "键盘", "键盘", "添加新键盘…", "简体中文", "手写"),
  tw: m("設定", "一般", "鍵盤", "鍵盤", "新增鍵盤⋯", "簡體中文", "手寫"),
  ja: m("設定", "一般", "キーボード", "キーボード", "新しいキーボードを追加…", "中国語（簡体字）", "手書き"),
  ko: m("설정", "일반", "키보드", "키보드", "새로운 키보드 추가…", "중국어(간체)", "필기"),
  es: m("Ajustes", "General", "Teclado", "Teclados", "Añadir nuevo teclado…", "Chino simplificado", "Escritura a mano"),
  th: m("การตั้งค่า", "ทั่วไป", "แป้นพิมพ์", "แป้นพิมพ์", "เพิ่มแป้นพิมพ์ใหม่…", "จีนตัวย่อ", "ลายมือเขียน"),
  id: m("Pengaturan", "Umum", "Papan Ketik", "Papan Ketik", "Tambah Papan Ketik Baru…", "Tionghoa Sederhana", "Tulisan Tangan"),
  fr: m("Réglages", "Général", "Clavier", "Claviers", "Ajouter un clavier…", "Chinois simplifié", "Écriture manuscrite"),
  de: m("Einstellungen", "Allgemein", "Tastatur", "Tastaturen", "Tastatur hinzufügen …", "Chinesisch (vereinfacht)", "Handschrift"),
  pt: m("Ajustes", "Geral", "Teclado", "Teclados", "Adicionar Novo Teclado…", "Chinês simplificado", "Escrita à mão"),
  ru: m("Настройки", "Основные", "Клавиатура", "Клавиатуры", "Новые клавиатуры…", "Китайский (упрощенный)", "Рукописный ввод"),
  tr: m("Ayarlar", "Genel", "Klavye", "Klavyeler", "Yeni Klavye Ekle…", "Basitleştirilmiş Çince", "El Yazısı"),
  it: m("Impostazioni", "Generali", "Tastiera", "Tastiere", "Aggiungi nuova tastiera…", "Cinese semplificato", "Scrittura a mano"),
  ms: m("Seting", "Umum", "Papan Kekunci", "Papan Kekunci", "Tambah Papan Kekunci Baharu…", "Cina Ringkas", "Tulisan Tangan"),
};
ios.fil = ios.en;

const content = new URL("./content/", import.meta.url);
export const strings = Object.fromEntries(fs.readdirSync(content).map((l) => [l, JSON.parse(fs.readFileSync(new URL(`${l}/strings.json`, content), "utf8"))]));
