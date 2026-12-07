/**
 * Number parsing and display formatting shared by every chart.
 * Locale "de" uses comma as the decimal mark. "en" and "ja" share one rule.
 */

const FULLWIDTH = {
  "０": "0", "１": "1", "２": "2", "３": "3", "４": "4",
  "５": "5", "６": "6", "７": "7", "８": "8", "９": "9",
  "，": ",", "．": ".", "－": "-", "％": "%", "＄": "$", "￥": "¥",
  "−": "-",
};

const CURRENCY_CODES = [
  "USD", "EUR", "GBP", "JPY", "CNY", "AUD", "CAD", "CHF", "HKD", "SGD",
  "KRW", "INR", "NZD", "SEK", "NOK", "DKK", "MXN", "BRL", "ZAR", "TRY",
  "PLN", "THB", "TWD", "RUB", "KRW", "IDR", "MYR", "PHP", "VND", "AED",
  "SAR", "ILS", "CZK", "HUF", "RON", "BGN", "HRK", "ISK", "UAH",
];

const CURRENCY_RE = new RegExp(`\\b(?:${CURRENCY_CODES.join("|")})\\b`, "gi");

export function round9(n) {
  if (!Number.isFinite(n)) return n;
  const sign = n < 0 ? -1 : 1;
  const abs = Math.abs(n);
  if (abs >= 1e8) {
    const i = Math.trunc(abs);
    const f = abs - i;
    return sign * (i + Math.round(f * 1e9) / 1e9);
  }
  return sign * (Math.round(abs * 1e9) / 1e9);
}

export function roundDigits(n, digits) {
  if (!Number.isFinite(n)) return n;
  const p = 10 ** digits;
  return Math.round(round9(n) * p) / p;
}

export function normalizeNumberText(input) {
  const raw = String(input ?? "").replace(/[\u00a0\u3000]/g, " ");
  let out = "";
  for (const ch of raw) out += FULLWIDTH[ch] ?? ch;
  return out;
}

function localeKey(locale) {
  return locale === "de" ? "de" : "en";
}

/**
 * @param {string} input
 * @param {"en"|"de"|"ja"} [locale]
 * @returns {{ok:true, value:number, decimals:number, cleaned:boolean, currency:boolean, percent:boolean}
 *   | {ok:false, reason:"empty"|"text"|"decimals"|"range", raw:string}}
 */
export function parseNumber(input, locale = "en") {
  if (input == null) return { ok: false, reason: "empty", raw: "" };
  const original = normalizeNumberText(input).trim();
  if (!original) return { ok: false, reason: "empty", raw: "" };

  let currency = false;
  let percent = false;
  let s = original.replace(/[$€£¥]/g, () => {
    currency = true;
    return "";
  });
  s = s.replace(/円/g, () => {
    currency = true;
    return "";
  });
  s = s.replace(/%/g, () => {
    percent = true;
    return "";
  });
  if (/\d/.test(s)) {
    s = s.replace(CURRENCY_RE, () => {
      currency = true;
      return "";
    });
  }
  s = s.replace(/\s+/g, "");
  if (!s) return { ok: false, reason: "text", raw: original };

  if (/[a-zA-Z]/.test(s)) return { ok: false, reason: "text", raw: original };
  if (!/^[-+]?\d[\d.,]*$/.test(s) && !/^[-+]?\d$/.test(s)) {
    return { ok: false, reason: "text", raw: original };
  }

  const interpreted = interpretNumeric(s, localeKey(locale));
  if (!interpreted) return { ok: false, reason: "text", raw: original };

  const { sign, canon } = interpreted;
  const [intPart, frac = ""] = canon.split(".");
  if (frac.length > 6) return { ok: false, reason: "decimals", raw: original };
  if (exceedsRange(intPart, frac)) return { ok: false, reason: "range", raw: original };

  const value = sign * Number(canon);
  if (!Number.isFinite(value)) return { ok: false, reason: "text", raw: original };
  if (Math.abs(value) > 1e12) return { ok: false, reason: "range", raw: original };

  return {
    ok: true,
    value,
    decimals: frac.length,
    cleaned: currency || percent,
    currency,
    percent,
  };
}

function exceedsRange(intPart, frac) {
  const digits = intPart.replace(/^0+/, "") || "0";
  if (digits.length > 13) return true;
  if (digits.length < 13) return false;
  if (digits > "1000000000000") return true;
  if (digits === "1000000000000" && /[1-9]/.test(frac)) return true;
  return false;
}

function interpretNumeric(num, locale) {
  let sign = 1;
  let s = num;
  if (s[0] === "+" || s[0] === "-") {
    if (s[0] === "-") sign = -1;
    s = s.slice(1);
  }
  if (!/^\d[\d.,]*$/.test(s)) return null;

  const commas = (s.match(/,/g) || []).length;
  const dots = (s.match(/\./g) || []).length;

  if (locale === "de") return interpretGerman(s, sign, commas, dots);
  return interpretEnglish(s, sign, commas, dots);
}

function interpretEnglish(s, sign, commas, dots) {
  if (commas && dots) {
    if (!/^\d{1,3}(?:,\d{3})+\.\d+$/.test(s)) return null;
    const dot = s.lastIndexOf(".");
    const canon = s.slice(0, dot).replace(/,/g, "") + s.slice(dot);
    return { sign, canon };
  }
  if (commas) {
    if (/^\d{1,3}(?:,\d{3})+$/.test(s)) return { sign, canon: s.replace(/,/g, "") };
    if (commas === 1) {
      const [a, b] = s.split(",");
      if (/^\d+$/.test(a) && /^\d+$/.test(b)) return { sign, canon: `${a}.${b}` };
    }
    return null;
  }
  if (dots > 1) return null;
  if (dots === 1) {
    const [a, b] = s.split(".");
    if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return null;
    return { sign, canon: `${a}.${b}` };
  }
  return { sign, canon: s };
}

function interpretGerman(s, sign, commas, dots) {
  if (dots && commas) {
    if (!/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) return null;
    const comma = s.lastIndexOf(",");
    const canon = s.slice(0, comma).replace(/\./g, "") + "." + s.slice(comma + 1);
    return { sign, canon };
  }
  if (dots) {
    if (!/^\d{1,3}(?:\.\d{3})+$/.test(s)) return null;
    return { sign, canon: s.replace(/\./g, "") };
  }
  if (commas) {
    if (commas !== 1) return null;
    const [a, b] = s.split(",");
    if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return null;
    return { sign, canon: `${a}.${b}` };
  }
  return { sign, canon: s };
}

export function formatNumber(value, locale = "en", maxDecimals = 2) {
  if (!Number.isFinite(value)) return "—";
  const neg = value < 0;
  const abs = Math.abs(value);
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(round9(abs) * factor) / factor;
  let [intPart, frac = ""] = rounded.toFixed(maxDecimals).split(".");
  frac = frac.replace(/0+$/, "");
  if (locale === "de") {
    intPart = groupDigits(intPart, ".");
    return (neg ? "-" : "") + (frac ? `${intPart},${frac}` : intPart);
  }
  intPart = groupDigits(intPart, ",");
  return (neg ? "-" : "") + (frac ? `${intPart}.${frac}` : intPart);
}

/** Pie percentages keep the requested decimal places, including trailing zeros. */
export function formatPercent(value, locale = "en", decimals = 1) {
  if (!Number.isFinite(value)) return "—";
  const neg = value < 0;
  const abs = Math.abs(value);
  const factor = 10 ** decimals;
  const rounded = Math.round(round9(abs) * factor) / factor;
  let [intPart, frac = ""] = rounded.toFixed(decimals).split(".");
  if (decimals === 0) frac = "";
  if (locale === "de") {
    intPart = groupDigits(intPart, ".");
    const body = frac ? `${intPart},${frac}` : intPart;
    return `${neg ? "-" : ""}${body} %`;
  }
  intPart = groupDigits(intPart, ",");
  const body = frac ? `${intPart}.${frac}` : intPart;
  return `${neg ? "-" : ""}${body}%`;
}

export function formatAngle(value, locale = "en") {
  if (!Number.isFinite(value)) return "—";
  return `${formatNumber(roundDigits(value, 1), locale, 1)}°`;
}

/** Dot-decimal form for share links. No grouping and no locale marks. */
export function canonicalNumber(value) {
  if (!Number.isFinite(value)) return "";
  return formatFixedTrim(round9(value), 6);
}

/** Read a canonical share-link number. Returns null when the text is not that form. */
export function parseCanonical(input) {
  const raw = String(input ?? "").trim();
  if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function formatFixedTrim(value, maxDecimals) {
  if (!Number.isFinite(value)) return "";
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(round9(value) * factor) / factor;
  let text = rounded.toFixed(maxDecimals);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  return text;
}

function groupDigits(intPart, sep) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

export function numberErrorText(result, row, column = "Value") {
  if (!result || result.ok) return "";
  if (result.reason === "decimals") return `Row ${row}: use at most 6 decimal places.`;
  if (result.reason === "range") {
    return `Row ${row}, ${column}: "${result.raw ?? ""}" is too large. Use at most 1,000,000,000,000.`;
  }
  if (result.reason === "empty") {
    return `Row ${row}, ${column}: enter a number like 12 or 1,200.`;
  }
  const shown = result.raw ?? "";
  return `Row ${row}, ${column}: "${shown}" is not a number. Type a number like 12 or 1,200.`;
}
