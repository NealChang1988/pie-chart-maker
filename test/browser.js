import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { buildSite } from "../scripts/build.js";

const CSP = "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self'; img-src 'self' data: blob: https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com; font-src 'self'; connect-src https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.google-analytics.com https://www.google.com; form-action 'none'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'";

export function chromeBin() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"]) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function contentType(file) {
  const ext = path.extname(file);
  return {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
    ".xml": "application/xml; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
  }[ext] || "application/octet-stream";
}

function startServer(rootDir) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    let file = path.join(rootDir, rel);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      if (fs.existsSync(`${file}.html`)) file = `${file}.html`;
      else file = path.join(rootDir, "404.html");
    }
    const body = fs.readFileSync(file);
    res.writeHead(file.endsWith("404.html") && !req.url.includes("404") ? 404 : 200, {
      "Content-Type": contentType(file),
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(body);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

class Page {
  constructor(ws) {
    this.ws = ws;
    this.next = 1;
    this.pending = new Map();
    this.handlers = [];
    this.errors = [];
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) this.onEvent(msg);
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.next++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  onEvent(msg) {
    if (msg.method === "Runtime.exceptionThrown") {
      const details = msg.params.exceptionDetails;
      this.errors.push(details.exception?.description || details.text || "exception");
    } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      this.errors.push(msg.params.args.map((arg) => arg.value || arg.description || "").join(" "));
    } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      const text = msg.params.entry.text || "";
      if (!/favicon|Download the React/i.test(text)) this.errors.push(text);
    }
    for (const handler of this.handlers) handler(msg);
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "evaluate failed");
    }
    return result.result?.value;
  }

  async waitFor(expression, timeout = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const ok = await this.evaluate(`!!(${expression})`);
      if (ok) return;
      await sleep(40);
    }
    throw new Error(`Timed out waiting for ${expression}`);
  }

  async goto(url) {
    this.errors = [];
    let loaded = false;
    const handler = (msg) => {
      if (msg.method === "Page.loadEventFired") loaded = true;
    };
    this.handlers.push(handler);
    await this.send("Page.navigate", { url });
    const start = Date.now();
    while (!loaded && Date.now() - start < 8000) await sleep(30);
    this.handlers = this.handlers.filter((item) => item !== handler);
    await this.waitFor(`document.querySelector("h1")`);
    if (await this.evaluate(`!!document.querySelector("#tool")`)) {
      await this.waitFor(`document.querySelector("svg.chart-svg") || document.querySelector(".empty-panel")`);
    }
  }

  async setViewport(width, height) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: 1, mobile: width < 800,
    });
  }
}

async function launchChrome(bin) {
  const port = await freePort();
  const userData = await mkdtemp(path.join(os.tmpdir(), "chrome-profile-"));
  const proc = spawn(bin, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-extensions",
    "--allow-insecure-localhost",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userData}`,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let version = null;
  for (let i = 0; i < 50; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) {
        version = await response.json();
        break;
      }
    } catch { /* retry */ }
    await sleep(100);
  }
  if (!version) {
    proc.kill("SIGKILL");
    throw new Error("Chrome did not open a debugging port");
  }
  const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
  const target = list.find((item) => item.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  const page = new Page(ws);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  return {
    page,
    port,
    async close() {
      try { ws.close(); } catch { /* ignore */ }
      try { proc.kill("SIGKILL"); } catch { /* ignore */ }
      await new Promise((resolve) => {
        if (proc.exitCode != null) resolve();
        else proc.once("exit", resolve);
        setTimeout(resolve, 500);
      });
      try { await rm(userData, { recursive: true, force: true }); } catch { /* profile files can linger */ }
    },
  };
}

export async function withBrowser(fn) {
  const bin = chromeBin();
  if (!bin) {
    if (process.env.SKIP_BROWSER_TESTS === "1") return { skipped: true };
    throw new Error("Chrome was not found. Set CHROME_PATH to a Chrome binary, or set SKIP_BROWSER_TESTS=1 to skip browser tests.");
  }
  const outDir = await mkdtemp(path.join(os.tmpdir(), "chart-site-"));
  await buildSite({ outDir, siteUrl: "http://127.0.0.1:8787", noindex: false });
  const server = await startServer(outDir);
  const chrome = await launchChrome(bin);
  try {
    await fn({ origin: server.origin, page: chrome.page, outDir, port: chrome.port });
  } finally {
    await chrome.close();
    await server.close();
    await rm(outDir, { recursive: true, force: true });
  }
  return { skipped: false };
}

export const TOOL_PATHS = [
  "/",
  "/bar-graph-maker/",
  "/word-cloud-generator/",
  "/line-graph-maker/",
  "/venn-diagram-maker/",
  "/scatter-plot-maker/",
  "/box-plot-maker/",
  "/histogram-maker/",
  "/bubble-chart-maker/",
  "/pareto-chart-maker/",
  "/t-chart-maker/",
  "/raci-chart-maker/",
  "/comparison-chart-maker/",
  "/gauge-chart-maker/",
  "/run-chart-maker/",
  "/org-chart-maker/",
  "/sipoc-diagram-maker/",
  "/de/",
  "/de/balkendiagramm-erstellen/",
  "/de/wortwolke-erstellen/",
  "/ja/",
  "/ja/bar-graph/",
  "/ja/line-graph/",
  "/ja/word-cloud/",
];
