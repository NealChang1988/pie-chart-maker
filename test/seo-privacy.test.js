import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { mkdtemp, rm } from "node:fs/promises";
import { buildSite } from "../scripts/build.js";
import { PAGES, INFO } from "../scripts/content.js";

const ANALYTICS_SRC = fs.readFileSync(new URL("../src/analytics.js", import.meta.url), "utf8");

function pageFile(pagePath) {
  return pagePath === "/" ? "index.html" : `${pagePath.slice(1)}index.html`;
}

function jsonLdFrom(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return match ? JSON.parse(match[1]) : null;
}

function runAnalytics({ href, referrer }) {
  const location = new URL(href);
  const appended = [];
  const context = {
    URL,
    Date,
    document: {
      referrer,
      createElement(tag) {
        return { tagName: tag, async: false, src: "" };
      },
      head: {
        appendChild(node) {
          appended.push({
            tagName: node.tagName,
            async: node.async,
            src: node.src,
            dataLayerLength: context.window.dataLayer.length,
          });
        },
      },
    },
    window: {
      location: {
        origin: location.origin,
        pathname: location.pathname,
        href: location.href,
        search: location.search,
        hash: location.hash,
      },
    },
  };
  context.window.dataLayer = undefined;
  vm.runInNewContext(ANALYTICS_SRC, context);
  const dataLayer = context.window.dataLayer.map((entry) => Array.from(entry, (value) => {
    if (value && typeof value === "object" && Object.prototype.toString.call(value) === "[object Date]") {
      return new Date(value.getTime());
    }
    if (value && typeof value === "object") return { ...value };
    return value;
  }));
  return { dataLayer, appended };
}

test("analytics.js queues privacy-focused GA4 in order and strips query and hash", () => {
  const source = ANALYTICS_SRC;
  const consentAt = source.indexOf('gtag("consent", "default"');
  const cleanUrlAt = source.indexOf("const cleanUrl = window.location.origin + window.location.pathname");
  const cleanReferrerAt = source.indexOf("let cleanReferrer");
  const setAt = source.indexOf('gtag("set"');
  const jsAt = source.indexOf('gtag("js", new Date())');
  const configAt = source.indexOf('gtag("config", "G-G07XBX47VB"');
  const appendAt = source.indexOf("https://www.googletagmanager.com/gtag/js?id=G-G07XBX47VB");
  assert.ok(consentAt >= 0 && cleanUrlAt > consentAt);
  assert.ok(cleanReferrerAt > cleanUrlAt);
  assert.ok(setAt > cleanReferrerAt);
  assert.ok(jsAt > setAt);
  assert.ok(configAt > jsAt);
  assert.ok(appendAt > configAt);
  assert.equal(/gtag\(\s*["']event["']\s*,\s*["']page_view["']/.test(source), false);
  assert.equal(/unsafe-inline|unsafe-eval/.test(source), false);

  const { dataLayer, appended } = runAnalytics({
    href: "https://chartandwordcloud.com/bar-graph-maker/?utm_source=secret&email=a@b.c#rows=Food,12",
    referrer: "https://www.google.com/search?q=pie+chart#results",
  });

  assert.equal(dataLayer.length, 4);
  assert.deepEqual(dataLayer[0], ["consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  }]);
  assert.deepEqual(dataLayer[1], ["set", {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    restricted_data_processing: true,
    page_location: "https://chartandwordcloud.com/bar-graph-maker/",
    page_path: "/bar-graph-maker/",
    page_referrer: "https://www.google.com/search",
  }]);
  assert.equal(dataLayer[2][0], "js");
  assert.equal(Object.prototype.toString.call(dataLayer[2][1]), "[object Date]");
  assert.equal(dataLayer[3][0], "config");
  assert.equal(dataLayer[3][1], "G-G07XBX47VB");
  assert.deepEqual(dataLayer[3][2], {
    page_location: "https://chartandwordcloud.com/bar-graph-maker/",
    page_path: "/bar-graph-maker/",
    page_referrer: "https://www.google.com/search",
    send_page_view: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  assert.equal(dataLayer.some((entry) => entry[0] === "event"), false);
  assert.equal(JSON.stringify(dataLayer).includes("utm_source"), false);
  assert.equal(JSON.stringify(dataLayer).includes("email="), false);
  assert.equal(JSON.stringify(dataLayer).includes("rows="), false);
  assert.equal(JSON.stringify(dataLayer).includes("q=pie"), false);

  assert.equal(appended.length, 1);
  assert.equal(appended[0].async, true);
  assert.equal(appended[0].src, "https://www.googletagmanager.com/gtag/js?id=G-G07XBX47VB");
  assert.equal(appended[0].dataLayerLength, 4);

  const emptyRef = runAnalytics({
    href: "https://chartandwordcloud.com/?secret=1#hash",
    referrer: "",
  });
  assert.equal(emptyRef.dataLayer[1][1].page_location, "https://chartandwordcloud.com/");
  assert.equal(emptyRef.dataLayer[1][1].page_referrer, "");
  assert.equal(emptyRef.dataLayer[3][2].page_referrer, "");

  const badRef = runAnalytics({
    href: "https://chartandwordcloud.com/privacy",
    referrer: "not a url",
  });
  assert.equal(badRef.dataLayer[1][1].page_referrer, "");
  assert.equal(badRef.dataLayer[3][2].page_location, "https://chartandwordcloud.com/privacy");
});

test("built pages keep strict CSP, privacy disclosure, and WebApplication JSON-LD only on tools", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "seo-"));
  const origin = "https://chartandwordcloud.com";
  await buildSite({ outDir, siteUrl: origin, noindex: false });

  const headers = fs.readFileSync(path.join(outDir, "_headers"), "utf8");
  assert.match(headers, /script-src 'self' https:\/\/www\.googletagmanager\.com/);
  assert.match(headers, /connect-src https:\/\/www\.google-analytics\.com https:\/\/region1\.google-analytics\.com https:\/\/www\.googletagmanager\.com https:\/\/\*\.google-analytics\.com https:\/\/www\.google\.com/);
  assert.match(headers, /img-src 'self' data: blob: https:\/\/www\.google-analytics\.com https:\/\/region1\.google-analytics\.com https:\/\/www\.googletagmanager\.com https:\/\/\*\.google-analytics\.com https:\/\/www\.google\.com/);
  assert.equal(/unsafe-inline/.test(headers), false);
  assert.equal(/unsafe-eval/.test(headers), false);

  const analytics = fs.readFileSync(path.join(outDir, "assets/analytics.js"), "utf8");
  assert.equal(analytics, ANALYTICS_SRC);

  const privacy = fs.readFileSync(path.join(outDir, "privacy.html"), "utf8");
  assert.match(privacy, /privacy-focused Google Analytics/i);
  assert.match(privacy, /_ga/);
  assert.match(privacy, /[Aa]d personalization is disabled/);
  assert.match(privacy, /[Qq]uery strings/);
  assert.match(privacy, /[Cc]hart data stays in (this|your) browser/);
  assert.equal(jsonLdFrom(privacy), null);
  assert.equal(/aggregateRating|FAQPage|HowTo/.test(privacy), false);

  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(outDir, pageFile(page.path)), "utf8");
    assert.match(html, /<script src="\/assets\/analytics\.js"><\/script>/);
    assert.equal(/<script(?![^>]*src=)(?![^>]*application\/ld\+json)[^>]*>/i.test(html), false);
    const data = jsonLdFrom(html);
    assert.ok(data, page.path);
    assert.equal(data["@context"], "https://schema.org");
    assert.equal(data["@type"], "WebApplication");
    if (page.batch1) {
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]));
      assert.equal(blocks.length, 2, page.path);
      assert.equal(blocks[1]["@type"], "BreadcrumbList");
    }
    assert.equal(data.name, page.title);
    assert.equal(data.url, `${origin}${page.path === "/" ? "/" : page.path}`);
    assert.equal(data.description, page.description);
    assert.equal(data.applicationCategory, "UtilitiesApplication");
    assert.equal(data.operatingSystem, "Any");
    assert.equal(data.inLanguage, page.lang);
    assert.deepEqual(data.offers, { "@type": "Offer", price: "0", priceCurrency: "USD" });
    assert.equal("aggregateRating" in data, false);
    assert.equal(JSON.stringify(data).includes("aggregateRating"), false);
    assert.equal(/"FAQPage"|"HowTo"|aggregateRating/.test(html), false);
  }

  for (const rel of ["about.html", "privacy.html", "404.html"]) {
    const html = fs.readFileSync(path.join(outDir, rel), "utf8");
    assert.equal(jsonLdFrom(html), null, rel);
    assert.equal(/application\/ld\+json/.test(html), false, rel);
    assert.equal(/aggregateRating|FAQPage|HowTo/.test(html), false, rel);
  }

  assert.equal(fs.existsSync(path.join(outDir, "llms.txt")), false);
  assert.equal(fs.existsSync(path.join(outDir, INFO.about.path.slice(1) + ".html")), true);
  await rm(outDir, { recursive: true, force: true });
});
