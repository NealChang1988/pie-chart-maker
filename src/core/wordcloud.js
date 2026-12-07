/**
 * Word counts, font sizes, and a deterministic non-overlapping layout.
 */

import { parseBlock } from "./parse-table.js";
import { parseNumber } from "./parse-numbers.js";

const EN_STOP = `
a an the and or but if so of to in on at by for with from as is are was were be been being
it its this that these those i me my mine you your yours he him his she her hers we us our ours
they them their theirs not no nor do does did doing done have has had having can could should
would may might must will shall about into over after before between through during above below
up down out off again further once here there when where why how all any both each few more most
other some such than too very just also only own same until while against under within without
across around because although though unless whether among per via than onto upon off out than
am being been very really just than then also back even still already another every everyone
everything someone something anything nothing somewhere anywhere please thanks thank hello yes
ok okay hi hey mr mrs ms dr etc eg ie vs let lets onto within onto onto
`.trim().split(/\s+/);

const DE_STOP = `
der die das den dem des ein eine einer einem einen und oder aber denn weil dass wenn als auch
nicht mit von zu zum zur auf im in an am aus bei nach vor über unter zwischen für durch gegen
ohne um so wie was wer wo warum wann ich du er sie es wir ihr mich dich ihn uns euch ihnen mein
dein sein unser euer hier dort da dann noch schon sehr viel viele mehr wenig alles nichts kein
keine keinen keiner ja doch nur selbst bis seit während obwohl falls sobald damit jedoch sondern
sowie bzw beim vom ins ans aufs fürs bin bist ist sind seid war waren wird werden wurde wurden
haben hat hatte hatten gehabt kann konnte könnte muss musste soll sollte will wollte machen macht
gemacht gibt gibt es man etwas irgend jemand niemand immer nie wieder schon mal nun jetzt heute
gestern morgen dort drüben dazu daher deshalb trotzdem außerdem zudem nämlich eigentlich vielleicht
genau eben halt doch mal bitte danke ja nein ok
`.trim().split(/\s+/);

const JA_STOP = `
の に は を た が で て と し れ さ ある いる も する から な こと として い や れる など なっ
ない この ため その あっ よう また もの という あり まで られ なる へ か だ これ によって により
おり より による ず なり られる において ば なかっ なく しかし について せ だっ できる それ う
ので なお のみ でき き つ における および いう さらに でも ら たり その他 に関する たち ます ん
なら に対して 特に せる 及び とも ところ ここ です でした ました ません でしょう だけ って じゃ
ね よ わ こそ のに ながら つつ たら けれども けど とか では には とは でも しか さえ すら ばかり
ほど くらい ぐらい ごろ といった にとって に関して とともに ては ても から まで より へ や し
ください くださ たい たがる らしい そう みたい だろう だろ ませんでした ました でした します
した して です ます まし ず ぬ ん べし たし ようだ みたいだ など って という として における
において により によって について に対して しかし また そして それで だから ので のに ながら
つつ たら なら ば と も か ね よ わ ぞ さ ぜ こそ さえ でも しか ほか ずつ ころ ごろ なり やら
じゃ じゃあ ねえ よね だよ だね かな かも けれど けれども ですが ますが ました でしょう だろう
ありません ないです なかった ている ていた てある ていた しまう ちゃう じゃう おく くる いく
みる せる させる られる れる ない ぬ まい
`.trim().split(/\s+/);

function unique(list) {
  return [...new Set(list.map((word) => word.trim()).filter(Boolean))];
}

export const STOPWORDS = {
  en: unique(EN_STOP),
  de: unique(DE_STOP.map((word) => word.toLocaleLowerCase("de"))),
  ja: unique(JA_STOP),
};

const WORD_RE = /[\p{L}\p{N}]+(?:['’ʼ＇][\p{L}\p{N}]+)*/gu;

export function normalizeWord(word) {
  return String(word ?? "").replace(/[’ʼ＇]/g, "'");
}

export function tokenize(text, lang = "en") {
  const source = String(text ?? "");
  if (lang === "ja") return tokenizeJapanese(source);
  return (source.match(WORD_RE) || []).map(normalizeWord);
}

function isJapaneseFragment(word) {
  const chars = [...word];
  if (chars.length <= 1) return true;
  if (/^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u.test(word) && chars.length <= 2) return true;
  return false;
}

function tokenizeJapanese(text) {
  const keep = (word) => word && !isJapaneseFragment(word);
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    try {
      const segmenter = new Intl.Segmenter("ja", { granularity: "word" });
      const out = [];
      for (const part of segmenter.segment(text)) {
        if (!part.isWordLike) continue;
        const word = normalizeWord(String(part.segment).trim());
        if (keep(word)) out.push(word);
      }
      if (out.length) return out;
    } catch {
      /* use the fallback splitter */
    }
  }
  return (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|[\p{L}\p{N}]+(?:['’ʼ＇][\p{L}\p{N}]+)*/gu) || [])
    .map(normalizeWord)
    .filter(keep);
}

function sortCounts(items) {
  return items.slice().sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

export function wordFrequencies(text, options = {}) {
  const lang = options.lang || "en";
  const lowercase = options.lowercase !== false && lang !== "ja" ? true : options.lowercase === true;
  const minLength = options.minLength ?? 1;
  const ignoreCommon = options.ignoreCommon !== false;
  const extra = options.extraIgnore || [];
  const keep = options.unignore || [];
  if (String(text ?? "").length > 100000) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "Pasted text can be 100,000 characters at most. Shorten the text." }],
      words: [],
    };
  }
  let tokens = tokenize(text, lang);
  if (lowercase) tokens = tokens.map((token) => token.toLocaleLowerCase(lang === "de" ? "de" : "en"));
  const ignore = new Set();
  if (ignoreCommon) {
    const base = STOPWORDS[lang] || STOPWORDS.en;
    for (const word of base) ignore.add(lowercase ? word.toLocaleLowerCase() : word);
  }
  for (const word of extra) {
    const key = lowercase ? String(word).trim().toLocaleLowerCase() : String(word).trim();
    if (key) ignore.add(key);
  }
  for (const word of keep) {
    const key = lowercase ? String(word).trim().toLocaleLowerCase() : String(word).trim();
    ignore.delete(key);
  }
  const counts = new Map();
  for (const token of tokens) {
    if (token.length < minLength) continue;
    if (ignore.has(token)) continue;
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  const words = sortCounts([...counts.entries()].map(([word, count]) => ({ word, count })));
  return { ok: true, errors: [], words };
}

export function frequenciesFromList(text, options = {}) {
  const locale = options.locale === "de" ? "de" : "en";
  const lowercase = options.lowercase !== false;
  const block = parseBlock(text, { locale, multiSeries: false });
  if (block.rows.length > 5000) {
    return {
      ok: false,
      errors: [{ type: "limit", message: "A count list can have 5,000 rows at most." }],
      words: [],
      skippedEmpty: block.skippedEmpty,
    };
  }
  let rows = block.rows;
  if (rows.length >= 2) {
    const head = rows[0];
    const countCell = head[1] ?? "";
    const later = rows.slice(1).some((row) => parseNumber(row[1] ?? "", locale).ok);
    if (countCell && !parseNumber(countCell, locale).ok && later) rows = rows.slice(1);
  }
  const counts = new Map();
  const labels = new Map();
  for (const row of rows) {
    const name = (row[0] ?? "").trim();
    const parsed = parseNumber(row[1] ?? "", locale);
    if (!name || !parsed.ok) continue;
    const key = lowercase ? name.toLocaleLowerCase() : name;
    counts.set(key, (counts.get(key) || 0) + parsed.value);
    if (!labels.has(key)) labels.set(key, lowercase ? key : name);
  }
  const words = sortCounts([...counts.entries()].map(([key, count]) => ({ word: labels.get(key), count })));
  return { ok: true, errors: [], words, skippedEmpty: block.skippedEmpty };
}

export function wordFontSize(count, minCount, maxCount, minSize = 14, maxSize = 72) {
  if (maxCount === minCount) return (minSize + maxSize) / 2;
  return minSize + ((count - minCount) / (maxCount - minCount)) * (maxSize - minSize);
}

function hashString(text) {
  let hash = 2166136261;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defaultMeasure(text, size, rotate) {
  const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ? 1 : 0.62;
  const w = Math.max(size * 0.4, text.length * size * wide);
  const h = size * 1.15;
  if (rotate) return { w: h, h: w };
  return { w, h };
}

function placeAll(items, { width, height, gap, pad, seed }) {
  const cell = 8;
  const cols = Math.max(1, Math.ceil(width / cell));
  const grid = new Map();
  const placed = [];
  const rand = mulberry32(seed);
  const start = rand() * Math.PI * 2;

  function key(x, y) {
    return y * cols + x;
  }
  function hits(box) {
    const x0 = Math.max(0, Math.floor((box.left) / cell));
    const x1 = Math.min(cols - 1, Math.floor(box.right / cell));
    const y0 = Math.max(0, Math.floor(box.top / cell));
    const y1 = Math.min(Math.ceil(height / cell) - 1, Math.floor(box.bottom / cell));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const list = grid.get(key(x, y));
        if (!list) continue;
        for (const index of list) {
          const other = placed[index];
          if (box.left < other.right + gap && box.right + gap > other.left
            && box.top < other.bottom + gap && box.bottom + gap > other.top) {
            return true;
          }
        }
      }
    }
    return false;
  }
  function occupy(box, index) {
    const x0 = Math.max(0, Math.floor(box.left / cell));
    const x1 = Math.min(cols - 1, Math.floor(box.right / cell));
    const y0 = Math.max(0, Math.floor(box.top / cell));
    const y1 = Math.min(Math.ceil(height / cell) - 1, Math.floor(box.bottom / cell));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const id = key(x, y);
        if (!grid.has(id)) grid.set(id, []);
        grid.get(id).push(index);
      }
    }
  }

  for (const item of items) {
    let found = null;
    const maxT = 900;
    for (let t = 0; t < maxT; t++) {
      const ang = start + t * 0.45;
      const rad = t * 1.15;
      const cx = width / 2 + Math.cos(ang) * rad;
      const cy = height / 2 + Math.sin(ang) * rad;
      const left = cx - item.tw / 2;
      const top = cy - item.th / 2;
      const box = {
        ...item,
        cx,
        cy,
        left,
        top,
        right: left + item.tw,
        bottom: top + item.th,
      };
      if (box.left < pad || box.top < pad || box.right > width - pad || box.bottom > height - pad) continue;
      if (hits(box)) continue;
      found = box;
      break;
    }
    if (!found) return null;
    occupy(found, placed.length);
    placed.push(found);
  }
  return placed;
}

export function layoutWords(words, options = {}) {
  const width = options.width ?? 800;
  const height = options.height ?? 500;
  const minSize = options.minSize ?? 14;
  const maxSize = options.maxSize ?? 72;
  const gap = options.gap ?? 3;
  const pad = options.padding ?? 8;
  const measure = options.measure || defaultMeasure;
  const vertical = !!options.vertical;
  const cap = Math.min(options.maxWords ?? 100, 300, words.length);
  const selected = words.slice(0, cap);
  if (!selected.length) return { placed: [], shown: 0, total: 0, scale: 1 };

  const counts = selected.map((word) => word.count);
  const minCount = Math.min(...counts);
  const maxCount = Math.max(...counts);
  const seed = options.seed ?? hashString(selected.map((word) => `${word.word}:${word.count}`).join("|") + vertical);

  function build(list, scale) {
    return list.map((word, index) => {
      const fontSize = wordFontSize(word.count, minCount, maxCount, minSize, maxSize) * scale;
      const rotate = vertical && hashString(word.word + index) % 4 === 0 ? -90 : 0;
      const dim = measure(word.word, fontSize, rotate);
      return { text: word.word, count: word.count, fontSize, rotate, tw: dim.w, th: dim.h };
    });
  }

  const minScale = options.minScale ?? 0.05;
  let scale = 1;
  for (let attempt = 0; attempt < 12; attempt++) {
    const placed = placeAll(build(selected, scale), { width, height, gap, pad, seed });
    if (placed) {
      return { placed, shown: placed.length, total: selected.length, scale };
    }
    const next = scale * 0.82;
    if (next < minScale - 1e-9) break;
    scale = next;
  }
  scale = Math.max(scale, minScale);

  let best = null;
  let lo = 1;
  let hi = selected.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const placed = placeAll(build(selected.slice(0, mid), scale), { width, height, gap, pad, seed });
    if (placed) {
      best = placed;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (!best) {
    const placed = placeAll(build(selected.slice(0, 1), scale), { width, height, gap, pad, seed: seed + 1 });
    best = placed || [];
  }
  return { placed: best, shown: best.length, total: selected.length, scale };
}
