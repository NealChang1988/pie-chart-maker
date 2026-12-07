/**
 * Compact JSON in the URL hash. Flag 0 is plain base64url, flag 1 is deflate.
 * The hash stays in the browser; nothing here talks to a server.
 */

function bytesToB64Url(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64UrlToBytes(text) {
  const pad = text.length % 4 === 0 ? "" : "=".repeat(4 - (text.length % 4));
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deflateBytes(bytes) {
  if (typeof CompressionStream === "undefined") return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateBytes(bytes) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("inflate-unavailable");
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function encodeHash(data) {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  return `0${bytesToB64Url(bytes)}`;
}

export async function encodeHashAuto(data) {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  try {
    const compressed = await deflateBytes(bytes);
    if (compressed && compressed.length + 8 < bytes.length) {
      return `1${bytesToB64Url(compressed)}`;
    }
  } catch {
    /* fall through to plain */
  }
  return `0${bytesToB64Url(bytes)}`;
}

export async function decodeHash(payload) {
  if (!payload || typeof payload !== "string" || payload.length < 2) {
    throw new Error("bad-hash");
  }
  const flag = payload[0];
  const bytes = b64UrlToBytes(payload.slice(1));
  let raw;
  if (flag === "1") raw = await inflateBytes(bytes);
  else if (flag === "0") raw = bytes;
  else throw new Error("bad-hash");
  const obj = JSON.parse(new TextDecoder().decode(raw));
  if (!obj || typeof obj !== "object") throw new Error("bad-hash");
  return obj;
}

export function hashUrl(originPath, payload) {
  return `${originPath}#d=${payload}`;
}

export const MAX_LINK_LENGTH = 8000;
