import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

function request(pathname = "/") {
  return new Request(`https://charts.example${pathname}`);
}

test("preview marks every response noindex and replaces robots", async () => {
  const robots = await worker.fetch(request("/robots.txt"), {
    NOINDEX: "true",
    ASSETS: { fetch: async () => new Response("should not be used") },
  });
  assert.equal(robots.status, 200);
  assert.equal(await robots.text(), "User-agent: *\nDisallow: /\n");
  assert.equal(robots.headers.get("X-Robots-Tag"), "noindex");

  const asset = new Response("page", { status: 200, headers: { "content-type": "text/html" } });
  const page = await worker.fetch(request("/"), {
    NOINDEX: "1",
    ASSETS: { fetch: async () => asset },
  });
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(await page.text(), "page");
});

test("production leaves asset responses untouched", async () => {
  const asset = new Response("ok", { status: 200, headers: { "x-from-asset": "yes" } });
  const response = await worker.fetch(request("/index.html"), {
    NOINDEX: "false",
    ASSETS: { fetch: async () => asset },
  });
  assert.equal(response, asset);
  assert.equal(response.headers.get("X-Robots-Tag"), null);
  assert.equal(response.headers.get("x-from-asset"), "yes");
});

test("missing assets or a thrown fetch returns plain 500 text", async () => {
  const missing = await worker.fetch(request("/"), { NOINDEX: false });
  assert.equal(missing.status, 500);
  assert.match(await missing.text(), /Assets/);
  const thrown = await worker.fetch(request("/"), {
    NOINDEX: false,
    ASSETS: { fetch: async () => { throw new Error("boom"); } },
  });
  assert.equal(thrown.status, 500);
  const text = await thrown.text();
  assert.equal(text.includes("<"), false);
});
