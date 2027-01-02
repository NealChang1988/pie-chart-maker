/**
 * Build the static site into dist/ (or a temp directory for tests).
 * SITE_URL and NOINDEX are build-time only.
 */

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES, INFO } from "./content.js";
import { iconPng, ogImage } from "./png.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CSP = "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self'; img-src 'self' data: blob: https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com; font-src 'self'; connect-src https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com; form-action 'none'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'";

const COPY = {
  en: {
    stay: "Your numbers stay in this browser. Nothing is uploaded.",
    files: "Files are made in your browser and never uploaded.",
    settings: "Settings are saved on this device, so you don't have to set them again next time.",
    feedback: "Send feedback by email",
    about: "About",
    privacy: "Privacy",
    tip: "Tip: add this site to your phone's home screen from your browser menu.",
    more: "More charts",
  },
  de: {
    stay: "Deine Zahlen bleiben in diesem Browser. Es wird nichts hochgeladen.",
    files: "Dateien werden in deinem Browser erzeugt und nie hochgeladen.",
    settings: "Einstellungen werden auf diesem Gerät gespeichert, damit du sie beim nächsten Mal nicht neu setzen musst.",
    feedback: "Feedback per E-Mail senden",
    about: "Über diese Seite (English)",
    privacy: "Datenschutz (English)",
    tip: "Tipp: Über das Menü deines Browsers kannst du diese Seite zum Home-Bildschirm deines Telefons hinzufügen.",
    more: "Weitere Diagramme",
  },
  ja: {
    stay: "入力した数字はこのブラウザの中だけにあります。アップロードはされません。",
    files: "ファイルはこのブラウザの中で作られ、アップロードされません。",
    settings: "設定はこの端末に保存されるので、次に開いたとき同じ設定のままです。",
    feedback: "メールでご意見を送る",
    about: "このサイトについて (English)",
    privacy: "プライバシー (English)",
    tip: "ヒント: ブラウザのメニューから、このサイトをスマホのホーム画面に追加できます。",
    more: "ほかのグラフ",
  },
};

const NAV = [
  {
    key: "charts",
    label: { en: "Charts", de: "Diagramme", ja: "グラフ" },
    items: [
      { id: "pie", label: { en: "Pie", de: "Kreisdiagramm", ja: "円グラフ" }, path: { en: "/", de: "/de/", ja: "/ja/" } },
      { id: "bar", label: { en: "Bar", de: "Balkendiagramm", ja: "棒グラフ" }, path: { en: "/bar-graph-maker/", de: "/de/balkendiagramm-erstellen/", ja: "/ja/bar-graph/" } },
      { id: "line", label: { en: "Line", de: "Liniendiagramm", ja: "折れ線グラフ" }, path: { en: "/line-graph-maker/", ja: "/ja/line-graph/" } },
      { id: "scatter", label: { en: "Scatter", de: "Streudiagramm", ja: "散布図" }, path: { en: "/scatter-plot-maker/" } },
      { id: "bubble", label: { en: "Bubble", de: "Blasendiagramm", ja: "バブルチャート" }, path: { en: "/bubble-chart-maker/" } },
      { id: "pareto", label: { en: "Pareto Chart Maker" }, path: { en: "/pareto-chart-maker/" } },
      { id: "tchart", label: { en: "T Chart Maker" }, path: { en: "/t-chart-maker/" } },
      { id: "raci", label: { en: "RACI Chart Maker" }, path: { en: "/raci-chart-maker/" } },
      { id: "comparison", label: { en: "Comparison Chart Maker" }, path: { en: "/comparison-chart-maker/" } },
      { id: "orgchart", label: { en: "Org Chart Maker" }, path: { en: "/org-chart-maker/" } },
      { id: "sipoc", label: { en: "SIPOC Diagram Maker" }, path: { en: "/sipoc-diagram-maker/" } },
    ],
  },
  {
    key: "stats",
    label: { en: "Stats & Text", de: "Statistik und Text", ja: "統計と文章" },
    items: [
      { id: "box", label: { en: "Box Plot", de: "Boxplot", ja: "箱ひげ図" }, path: { en: "/box-plot-maker/" } },
      { id: "histogram", label: { en: "Histogram", de: "Histogramm", ja: "ヒストグラム" }, path: { en: "/histogram-maker/" } },
      { id: "venn", label: { en: "Venn", de: "Venn", ja: "ベン図" }, path: { en: "/venn-diagram-maker/" } },
      { id: "word", label: { en: "Word Cloud", de: "Wortwolke", ja: "ワードクラウド" }, path: { en: "/word-cloud-generator/", de: "/de/wortwolke-erstellen/", ja: "/ja/word-cloud/" } },
      { id: "gauge", label: { en: "Gauge Chart Maker" }, path: { en: "/gauge-chart-maker/" } },
      { id: "runchart", label: { en: "Run Chart Maker" }, path: { en: "/run-chart-maker/" } },
    ],
  },
];

const MORE_CHARTS = [
  ["/pareto-chart-maker/", "Pareto Chart Maker"],
  ["/t-chart-maker/", "T Chart Maker"],
  ["/raci-chart-maker/", "RACI Chart Maker"],
  ["/comparison-chart-maker/", "Comparison Chart Maker"],
  ["/org-chart-maker/", "Org Chart Maker"],
  ["/sipoc-diagram-maker/", "SIPOC Diagram Maker"],
  ["/gauge-chart-maker/", "Gauge Chart Maker"],
  ["/run-chart-maker/", "Run Chart Maker"],
];

const LASTMOD_NEW = "2027-01-02";
const LASTMOD_TOUCHED = new Set([
  "/",
  "/bar-graph-maker/",
  "/venn-diagram-maker/",
  "/line-graph-maker/",
  "/word-cloud-generator/",
  "/histogram-maker/",
  "/pareto-chart-maker/",
  "/t-chart-maker/",
  "/raci-chart-maker/",
  "/comparison-chart-maker/",
  "/gauge-chart-maker/",
  "/run-chart-maker/",
  "/org-chart-maker/",
  "/sipoc-diagram-maker/",
]);

export function validateSiteUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`SITE_URL is not a valid URL: ${raw}`);
  }
  if (url.username || url.password) throw new Error("SITE_URL must not include credentials");
  if (url.search || url.hash) throw new Error("SITE_URL must not include a query or hash");
  if (url.pathname !== "/" && url.pathname !== "") throw new Error("SITE_URL must be an origin with no path");
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("SITE_URL must be http or https");
  return url.origin;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function abs(origin, href) {
  if (href === "/") return `${origin}/`;
  return `${origin}${href}`;
}

function groupFor(page) {
  return PAGES.filter((item) => item.group === page.group);
}

function navHref(item, lang) {
  if (item.path[lang]) return { href: item.path[lang], english: false, label: item.label[lang] || item.label.en };
  return { href: item.path.en, english: lang !== "en", label: item.label.en };
}

function navGroups(lang, currentPath) {
  return NAV.map((group) => {
    const items = group.items.filter((item) => item.path[lang]);
    if (!items.length) return null;
    const links = items.map((item) => {
      const link = navHref(item, lang);
      const current = link.href === currentPath ? ` aria-current="page"` : "";
      return `<a href="${esc(link.href)}"${current}>${esc(link.label)}</a>`;
    }).join("");
    return { id: group.key, label: group.label[lang] || group.label.en, links };
  }).filter(Boolean);
}

function renderHeader(lang, page, currentPath) {
  const home = lang === "de" ? "/de/" : lang === "ja" ? "/ja/" : "/";
  const menuLabel = lang === "de" ? "Menü" : lang === "ja" ? "メニュー" : "Menu";
  const closeLabel = lang === "de" ? "Schließen" : lang === "ja" ? "閉じる" : "Close";
  const toolsLabel = lang === "de" ? "Werkzeuge" : lang === "ja" ? "ツール" : "Tools";
  const groups = navGroups(lang, currentPath);
  const dropdowns = lang === "en"
    ? `<nav class="desk-dropdowns" aria-label="${esc(toolsLabel)}">${groups.map((group) => `<div class="dropdown"><button type="button" class="dropdown-button" aria-expanded="false" aria-controls="drop-${group.id}">${esc(group.label)} ▾</button><div id="drop-${group.id}" class="dropdown-panel" hidden>${group.links}</div></div>`).join("")}</nav>`
    : "";
  const inline = lang === "en"
    ? ""
    : `<nav class="desk-inline" aria-label="${esc(toolsLabel)}">${groups.map((group) => group.links).join("")}</nav>`;
  const mobile = groups.map((group) => `<div class="menu-group"><span class="menu-label">${esc(group.label)}</span>${group.links}</div>`).join("");
  return `<header class="site"><div class="wrap"><div class="site-bar"><a class="site-name" href="${home}">Chart &amp; Word Cloud Maker</a><div class="site-tools">${dropdowns}${inline}${renderLangs(page)}<button type="button" class="menu-button" aria-expanded="false" aria-controls="site-menu" aria-label="${esc(menuLabel)}"><span class="menu-icon" aria-hidden="true">☰</span><span class="menu-word">${esc(menuLabel)}</span></button></div></div></div><div class="menu-overlay" hidden><nav id="site-menu" class="site-menu" aria-label="${esc(toolsLabel)}"><button type="button" class="menu-close" aria-label="${esc(closeLabel)}"><span aria-hidden="true">×</span></button>${mobile}</nav></div></header>`;
}

function renderLangs(page) {
  if (page.batch1) {
    return `<nav class="langs" aria-label="Language"><span aria-current="true">EN</span><span aria-hidden="true">·</span><a href="/de/" hreflang="de" lang="de" aria-label="Deutsch homepage">Deutsch</a><span aria-hidden="true">·</span><a href="/ja/" hreflang="ja" lang="ja" aria-label="日本語 homepage">日本語</a></nav>`;
  }
  const members = page.tool ? groupFor(page) : [page];
  if (members.length < 2) {
    const code = page.lang === "de" ? "DE" : page.lang === "ja" ? "日本語" : "EN";
    return `<nav class="langs" aria-label="Language"><span aria-current="true">${code}</span></nav>`;
  }
  const order = ["en", "de", "ja"];
  const links = order.filter((code) => members.some((item) => item.lang === code)).map((code) => {
    const item = members.find((member) => member.lang === code);
    const label = code === "ja" ? "日本語" : code.toUpperCase();
    const current = item.path === page.path ? ` aria-current="true"` : "";
    return `<a href="${esc(item.path)}" hreflang="${code}" lang="${code}"${current}>${label}</a>`;
  });
  return `<nav class="langs" aria-label="Language">${links.join('<span aria-hidden="true">·</span>')}</nav>`;
}

function jsonLd(page, origin) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: page.title,
    url: abs(origin, page.path),
    description: page.description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    inLanguage: page.lang,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };
  const app = `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
  if (!page.batch1) return app;
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Chart & Word Cloud Maker", item: abs(origin, "/") },
      { "@type": "ListItem", position: 2, name: page.h1 || page.title, item: abs(origin, page.path) },
    ],
  };
  return `${app}\n<script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, "\\u003c")}</script>`;
}

function head(page, origin, noindex, extraHead = "") {
  const copyTitle = page.title;
  const url = abs(origin, page.path);
  const image = abs(origin, `/og/${page.tool || "pie"}.png`);
  const members = page.tool ? groupFor(page) : [{ ...page, lang: page.lang || "en" }];
  const english = members.find((item) => item.lang === "en") || members[0];
  const alternates = page.batch1
    ? `<link rel="alternate" hreflang="en" href="${esc(abs(origin, page.path))}">`
    : members.map((item) => `<link rel="alternate" hreflang="${item.lang}" href="${esc(abs(origin, item.path))}">`).join("");
  const robots = noindex ? `<meta name="robots" content="noindex">` : "";
  return `<!DOCTYPE html>
<html lang="${esc(page.lang || "en")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(copyTitle)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${esc(url)}">
${robots}
<meta property="og:title" content="${esc(copyTitle)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
${alternates}
<link rel="alternate" hreflang="x-default" href="${esc(abs(origin, english.path))}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/assets/styles.css">
${extraHead}
<script src="/assets/analytics.js"></script>
</head>`;
}

function footer(lang) {
  const copy = COPY[lang] || COPY.en;
  return `<footer class="site"><div class="wrap"><div class="footer-links"><a href="mailto:alan.chang198807@gmail.com">${esc(copy.feedback)}</a><a href="/about">${esc(copy.about)}</a><a href="/privacy">${esc(copy.privacy)}</a></div><p class="tip">${esc(copy.tip)}</p></div></footer>`;
}

function howIcons(sentences) {
  const marks = [
    `<svg class="mark" viewBox="0 0 36 36" aria-hidden="true"><rect x="7" y="8" width="22" height="16" fill="none" stroke="#1F4E5F" stroke-width="2"/><path d="M11 20h14M14 14h8" stroke="#1F4E5F" stroke-width="2"/></svg>`,
    `<svg class="mark" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="10" fill="none" stroke="#1F4E5F" stroke-width="2"/><path d="M18 12v7l4 3" fill="none" stroke="#9A4F22" stroke-width="2"/></svg>`,
    `<svg class="mark" viewBox="0 0 36 36" aria-hidden="true"><path d="M10 24V12h10l6 6v6H10z" fill="none" stroke="#1F4E5F" stroke-width="2"/><path d="M20 12v6h6" fill="none" stroke="#1F4E5F" stroke-width="2"/></svg>`,
  ];
  return sentences.map((sentence, index) => `<article>${marks[index]}<p>${esc(sentence)}</p></article>`).join("");
}

function batch1Html(page, origin, noindex) {
  const related = page.related.map(([href, label]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("");
  const faq = page.faq.map(([q, a]) => `<article class="faq-item"><h3>${esc(q)}</h3><p>${esc(a)}</p></article>`).join("");
  const formatRows = page.dataFormat.slice(1).map((row) => `<tr><th scope="row">${esc(row[0])}</th><td>${esc(row[1])}</td></tr>`).join("");
  const prose = String(page.prose || "").split(/\n\n+/).map((para) => `<p>${esc(para)}</p>`).join("");
  return `${head(page, origin, noindex, jsonLd(page, origin))}
<body data-tool="${esc(page.tool)}" data-lang="en" data-locale="en">
${renderHeader("en", page, page.path)}
<main><div class="wrap">
<h1>${esc(page.h1)}</h1>
<p class="intro">${esc(page.intro)}</p>
<div class="tool" id="tool">
<p class="stay">Your numbers stay in this browser. Nothing is uploaded.</p>
<p class="limits">${esc(page.limits)}</p>
<div class="tool-grid">
<div class="tool-input" id="tool-input"></div>
<div class="tool-chart" id="tool-chart"></div>
<div class="tool-actions" id="tool-actions"></div>
<div class="tool-settings" id="tool-settings"></div>
<div class="tool-table" id="tool-table"></div>
</div>
<div id="errors" aria-live="polite"></div>
<p id="status" class="status" aria-live="polite"></p>
<p class="files-note">Files are made in your browser and never uploaded.</p>
<p class="settings-note">Your settings are saved on this device.</p>
</div>
<section class="static-preview" id="static-preview">
<h2>Default preview</h2>
<p>${esc(page.staticSummary)}</p>
</section>
${prose}
<h2>Data format</h2>
<table class="format-table"><caption>Columns and fields</caption><thead><tr><th scope="col">${esc(page.dataFormat[0][0])}</th><th scope="col">${esc(page.dataFormat[0][1])}</th></tr></thead><tbody>${formatRows}</tbody></table>
<h2>Before and after</h2>
<p class="example-mark">Example data</p>
<div class="example-block">
<figure><figcaption>${esc(page.beforeLabel)}</figcaption><pre>${esc(page.before)}</pre></figure>
<figure><figcaption>${esc(page.afterLabel)}</figcaption><pre>${esc(page.after)}</pre></figure>
</div>
<h2>How to read this chart</h2>
<p>${esc(page.how)}</p>
<h2>Common data mistakes</h2>
<p>${esc(page.mistakes)}</p>
<h2>When to use it</h2>
<p>${esc(page.when)}</p>
<h2>FAQ</h2>
<div class="faq faq-open">${faq}</div>
<p class="sources">${esc(page.sources)}</p>
<p class="disclaimer">This page draws the chart from the values you type. It is a small independent tool, not a substitute for a full review of your source data.</p>
<h2>Related tools</h2>
<nav class="related" aria-label="Related tools"><ul>${related}</ul></nav>
</div></main>
${footer("en")}
<script type="module" src="/assets/ui/menu.js"></script>
<script type="module" src="/assets/ui/boot.js"></script>
</body>
</html>`;
}

function toolHtml(page, origin, noindex) {
  if (page.batch1) return batch1Html(page, origin, noindex);
  const copy = COPY[page.lang];
  const extra = page.extra
    ? `<p${page.tool === "box" ? ' id="method-note"' : ' class="r2-note"'}>${esc(page.extra)}</p>`
    : "";
  const related = page.related.map(([href, label]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("");
  const seeAlso = (page.seeAlso || []).map(([href, label]) => `<a href="${esc(href)}">${esc(label)}</a>`).join(", ");
  const faq = page.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("");
  const homeMore = page.home && page.lang === "en"
    ? `<h2>More charts</h2><nav class="more-charts" aria-label="More charts"><ul>${MORE_CHARTS.map(([href, label]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("")}</ul></nav>`
    : "";
  const seeAlsoHtml = seeAlso ? `<p class="see-also">See also ${seeAlso}.</p>` : "";
  return `${head(page, origin, noindex, jsonLd(page, origin))}
<body data-tool="${esc(page.tool)}" data-lang="${esc(page.lang)}" data-locale="${esc(page.locale)}">
${renderHeader(page.lang, page, page.path)}
<main><div class="wrap">
<h1>${esc(page.title)}</h1>
<p class="intro">${esc(page.intro)}</p>
<div class="tool" id="tool">
<p class="stay">${esc(copy.stay)}</p>
<p class="limits">${esc(page.limits)}</p>
<div class="tool-grid">
<div class="tool-input" id="tool-input"></div>
<div class="tool-chart" id="tool-chart"></div>
<div class="tool-actions" id="tool-actions"></div>
<div class="tool-settings" id="tool-settings"></div>
<div class="tool-table" id="tool-table"></div>
</div>
<div id="errors" aria-live="polite"></div>
<p id="status" class="status" aria-live="polite"></p>
${extra}
<p class="files-note">${esc(copy.files)}</p>
<p class="settings-note">${esc(copy.settings)}</p>
</div>
<h2>${esc(page.howTitle)}</h2>
<div class="how">${howIcons(page.how)}</div>
<h2>${esc(page.exampleTitle)}</h2>
<div class="example-block">
<figure><figcaption>${esc(page.beforeLabel)}</figcaption><pre>${esc(page.before)}</pre></figure>
<figure><figcaption>${esc(page.afterLabel)}</figcaption><pre>${esc(page.after)}</pre></figure>
</div>
<h2>${esc(page.faqTitle)}</h2>
<div class="faq">${faq}</div>
<h2>${esc(page.relatedTitle)}</h2>
<nav class="related" aria-label="${esc(page.relatedTitle)}"><ul>${related}</ul></nav>
${seeAlsoHtml}
${homeMore}
</div></main>
${footer(page.lang)}
<script type="module" src="/assets/ui/menu.js"></script>
<script type="module" src="/assets/ui/boot.js"></script>
</body>
</html>`;
}

function infoHtml(page, origin, noindex, body) {
  const shell = {
    ...page,
    lang: "en",
    tool: "",
    group: page.path,
  };
  return `${head(shell, origin, noindex)}
<body data-lang="en" data-locale="en">
${renderHeader("en", shell, page.path)}
<main><div class="wrap">
<h1>${esc(page.title)}</h1>
${body}
</div></main>
${footer("en")}
<script type="module" src="/assets/ui/menu.js"></script>
</body>
</html>`;
}

function aboutBody() {
  return `<p>Chart &amp; Word Cloud Maker is free. Every chart and word cloud is drawn in your browser.</p>
<p>A small independent project made this site. The way to get in touch is email.</p>
<p><a href="mailto:alan.chang198807@gmail.com">Send feedback by email</a></p>`;
}

function privacyBody() {
  return `<p>The numbers and text you type, and the files you open, never leave your browser. Nothing is uploaded. Chart data stays in this browser.</p>
<p>A share link keeps your data after the # mark. Browsers do not send that part of the address to servers.</p>
<p>Settings such as palette, font, decimals, and similar display options are kept in this browser's local storage only.</p>
<p>This site uses privacy-focused Google Analytics to count visits. Google Analytics sets a <code>_ga</code> cookie. Ad personalization is disabled. Query strings and hashes are stripped from the page address and the referrer before they are sent. Chart data stays in your browser and is not sent to Google Analytics.</p>
<p>The site may show third-party ads (for example Google AdSense) in the future. Those ads would use cookies. This page will be updated before that happens.</p>
<p>To get in touch, <a href="mailto:alan.chang198807@gmail.com">Send feedback by email</a>.</p>`;
}

function notFoundHtml(origin, noindex) {
  const page = {
    path: "/404",
    lang: "en",
    title: "Page not found",
    description: "That address is not on this site. Go back to the pie chart maker.",
    tool: "",
    group: "missing",
  };
  return `${head(page, origin, noindex)}
<body data-lang="en" data-locale="en">
${renderHeader("en", page, "/404")}
<main><div class="wrap">
<h1>Page not found</h1>
<p>That page is not on this site.</p>
<p><a href="/">Back to Pie Chart Maker</a></p>
</div></main>
${footer("en")}
<script type="module" src="/assets/ui/menu.js"></script>
</body>
</html>`;
}

function sitemap(origin) {
  const urls = [...PAGES.map((page) => page.path), INFO.about.path, INFO.privacy.path];
  const byPath = new Map(PAGES.map((page) => [page.path, page]));
  const body = urls.map((href) => {
    const page = byPath.get(href);
    const members = page ? groupFor(page) : [{ lang: "en", path: href }];
    const english = members.find((item) => item.lang === "en") || members[0];
    const lastmod = LASTMOD_TOUCHED.has(href) || page?.batch1 ? LASTMOD_NEW : "2026-12-06";
    const links = page?.batch1
      ? `    <xhtml:link rel="alternate" hreflang="en" href="${abs(origin, href)}"/>`
      : members.map((item) => `    <xhtml:link rel="alternate" hreflang="${item.lang}" href="${abs(origin, item.path)}"/>`).join("\n");
    const xdefault = page?.batch1 ? href : english.path;
    return `  <url>\n    <loc>${abs(origin, href)}</loc>\n    <lastmod>${lastmod}</lastmod>\n${links}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(origin, xdefault)}"/>\n  </url>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`;
}

function robots(origin, noindex) {
  if (noindex) return "User-agent: *\nDisallow: /\n";
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}

function headers(noindex) {
  const extra = noindex ? "\n  X-Robots-Tag: noindex" : "";
  return `/*\n  Content-Security-Policy: ${CSP}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin${extra}\n`;
}

function manifest() {
  return JSON.stringify({
    name: "Chart & Word Cloud Maker",
    short_name: "Chart Maker",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F5F1",
    theme_color: "#1F4E5F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, null, 2);
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#1F4E5F"/><path d="M16 16 L16 3 A13 13 0 0 1 28 20 Z" fill="#D4A84A"/><path d="M16 16 L28 20 A13 13 0 0 1 8 26 Z" fill="#B86A2A"/><path d="M16 16 L8 26 A13 13 0 0 1 16 3 Z" fill="#2F6F4E"/></svg>`;

export async function buildSite({ outDir, siteUrl, noindex = false } = {}) {
  const origin = validateSiteUrl(siteUrl || "https://chartandwordcloud.com");
  const dest = path.resolve(outDir);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(path.join(root, "src/core"), path.join(dest, "assets/core"), { recursive: true });
  cpSync(path.join(root, "src/ui"), path.join(dest, "assets/ui"), { recursive: true });
  cpSync(path.join(root, "src/styles.css"), path.join(dest, "assets/styles.css"));
  cpSync(path.join(root, "src/analytics.js"), path.join(dest, "assets/analytics.js"));

  for (const page of PAGES) {
    const file = page.path === "/" ? "index.html" : `${page.path.replace(/^\//, "").replace(/\/$/, "")}/index.html`;
    const full = path.join(dest, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, toolHtml(page, origin, noindex));
  }
  writeFileSync(path.join(dest, "about.html"), infoHtml({ ...INFO.about, lang: "en" }, origin, noindex, aboutBody()));
  writeFileSync(path.join(dest, "privacy.html"), infoHtml({ ...INFO.privacy, lang: "en" }, origin, noindex, privacyBody()));
  writeFileSync(path.join(dest, "404.html"), notFoundHtml(origin, noindex));
  writeFileSync(path.join(dest, "sitemap.xml"), sitemap(origin));
  writeFileSync(path.join(dest, "robots.txt"), robots(origin, noindex));
  writeFileSync(path.join(dest, "_headers"), headers(noindex));
  writeFileSync(path.join(dest, "manifest.webmanifest"), manifest());
  writeFileSync(path.join(dest, "favicon.svg"), FAVICON_SVG);
  writeFileSync(path.join(dest, "favicon-32.png"), iconPng(32));
  writeFileSync(path.join(dest, "apple-touch-icon.png"), iconPng(180));
  mkdirSync(path.join(dest, "icons"), { recursive: true });
  writeFileSync(path.join(dest, "icons/icon-192.png"), iconPng(192));
  writeFileSync(path.join(dest, "icons/icon-512.png"), iconPng(512));
  writeFileSync(path.join(dest, "icons/icon-maskable-512.png"), iconPng(512, true));
  mkdirSync(path.join(dest, "og"), { recursive: true });
  for (const kind of ["pie", "bar", "line", "word", "venn", "scatter", "box", "histogram", "bubble", "pareto", "tchart", "raci", "comparison", "gauge", "runchart", "orgchart", "sipoc"]) {
    writeFileSync(path.join(dest, "og", `${kind}.png`), ogImage(kind === "pareto" || kind === "runchart" ? "bar" : kind === "gauge" ? "pie" : kind === "orgchart" || kind === "sipoc" || kind === "tchart" || kind === "raci" || kind === "comparison" ? "bar" : kind));
  }
  return { outDir: dest, origin, noindex };
}

function truthy(value) {
  return value === "1" || value === "true" || value === "TRUE";
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const siteUrl = process.env.SITE_URL || "https://chartandwordcloud.com";
  if (!process.env.SITE_URL) console.warn("Warning: SITE_URL is not set. Using https://chartandwordcloud.com");
  await buildSite({ outDir: path.join(root, "dist"), siteUrl, noindex: truthy(process.env.NOINDEX || "") });
}
