/**
 * Static assets only. Preview responses are marked noindex.
 * Visitor numbers and text never reach this Worker.
 */

function noindexOn(value) {
  return value === true || value === "true" || value === "1";
}

export default {
  async fetch(request, env) {
    try {
      const preview = noindexOn(env?.NOINDEX);
      const url = new URL(request.url);
      if (preview && url.pathname === "/robots.txt") {
        return new Response("User-agent: *\nDisallow: /\n", {
          status: 200,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "X-Robots-Tag": "noindex",
          },
        });
      }
      if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== "function") {
        return new Response("Assets are not available.", { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
      const asset = await env.ASSETS.fetch(request);
      if (!preview) return asset;
      const headers = new Headers(asset.headers);
      headers.set("X-Robots-Tag", "noindex");
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    } catch {
      return new Response("Something went wrong while loading this page.", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  },
};
