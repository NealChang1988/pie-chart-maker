/**
 * Tiny PNG writer (zlib is built into Node). Used for icons and social images.
 */

import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([length, name, data, crc]);
}

export function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const start = y * (width * 4 + 1);
    raw[start] = 0;
    rgba.copy(raw, start + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export function canvas(width, height, color) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = color[0];
    data[i * 4 + 1] = color[1];
    data[i * 4 + 2] = color[2];
    data[i * 4 + 3] = color[3] ?? 255;
  }
  return { width, height, data };
}

export function pixel(image, x, y, color) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= image.width || iy >= image.height) return;
  const a = (color[3] ?? 255) / 255;
  const i = (iy * image.width + ix) * 4;
  image.data[i] = Math.round(image.data[i] * (1 - a) + color[0] * a);
  image.data[i + 1] = Math.round(image.data[i + 1] * (1 - a) + color[1] * a);
  image.data[i + 2] = Math.round(image.data[i + 2] * (1 - a) + color[2] * a);
  image.data[i + 3] = 255;
}

export function fillRect(image, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) pixel(image, xx, yy, color);
  }
}

export function fillCircle(image, cx, cy, r, color) {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) pixel(image, x, y, color);
    }
  }
}

export function fillWedge(image, cx, cy, r, a0, a1, color) {
  const r2 = r * r;
  const norm = (angle) => {
    let a = angle % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a;
  };
  const start = norm(a0);
  const end = norm(a1);
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r2) continue;
      const ang = norm(Math.atan2(dy, dx));
      const inside = start <= end ? ang >= start && ang <= end : ang >= start || ang <= end;
      if (inside) pixel(image, x, y, color);
    }
  }
}

const CREAM = [247, 245, 241, 255];
const INK = [31, 78, 95, 255];
const CLAY = [184, 106, 42, 255];
const SAGE = [47, 111, 78, 255];
const GOLD = [212, 168, 74, 255];
const PLUM = [110, 78, 130, 255];

export function iconPng(size, maskable = false) {
  const image = canvas(size, size, maskable ? INK : CREAM);
  const pad = maskable ? size * 0.18 : size * 0.12;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - pad;
  if (maskable) {
    fillCircle(image, cx, cy, r, CREAM);
    fillWedge(image, cx, cy, r * 0.82, -Math.PI / 2, Math.PI / 2, CLAY);
    fillWedge(image, cx, cy, r * 0.82, Math.PI / 2, Math.PI, SAGE);
  } else {
    fillCircle(image, cx, cy, r, INK);
    fillWedge(image, cx, cy, r * 0.78, -Math.PI / 2, 0.8, GOLD);
    fillWedge(image, cx, cy, r * 0.78, 0.8, 2.4, CLAY);
    fillWedge(image, cx, cy, r * 0.78, 2.4, Math.PI * 1.5, SAGE);
  }
  return encodePng(size, size, image.data);
}

export function ogImage(kind) {
  const image = canvas(1200, 630, CREAM);
  fillRect(image, 0, 0, 1200, 18, INK);
  const cx = 600;
  const cy = 330;
  if (kind === "pie") {
    fillCircle(image, cx, cy, 210, INK);
    fillWedge(image, cx, cy, 210, -Math.PI / 2, 0.4, GOLD);
    fillWedge(image, cx, cy, 210, 0.4, 1.7, CLAY);
    fillWedge(image, cx, cy, 210, 1.7, 2.6, SAGE);
    fillWedge(image, cx, cy, 210, 2.6, Math.PI * 1.5, PLUM);
  } else if (kind === "bar") {
    const bars = [160, 240, 120, 280, 200];
    bars.forEach((h, i) => fillRect(image, 280 + i * 130, 500 - h, 80, h, [INK, CLAY, SAGE, GOLD, PLUM][i]));
  } else if (kind === "line") {
    const pts = [[220, 460], [380, 300], [540, 360], [700, 180], [900, 140]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = 80;
      for (let s = 0; s <= steps; s++) {
        const x = x0 + ((x1 - x0) * s) / steps;
        const y = y0 + ((y1 - y0) * s) / steps;
        fillCircle(image, x, y, 8, INK);
      }
    }
    for (const [x, y] of pts) fillCircle(image, x, y, 18, CLAY);
  } else if (kind === "word") {
    const blocks = [[260, 220, 280, 70], [560, 180, 180, 50], [760, 250, 220, 64], [300, 340, 160, 46], [500, 360, 300, 80], [340, 470, 200, 40]];
    blocks.forEach((box, i) => fillRect(image, box[0], box[1], box[2], box[3], [INK, CLAY, SAGE, GOLD, PLUM, INK][i]));
  } else if (kind === "venn") {
    fillCircle(image, 500, 320, 180, [31, 78, 95, 140]);
    fillCircle(image, 700, 320, 180, [184, 106, 42, 140]);
  } else if (kind === "scatter") {
    const dots = [[300, 460], [400, 380], [500, 300], [620, 340], [740, 220], [860, 180]];
    for (let s = 0; s <= 40; s++) {
      const x = 280 + s * 15;
      const y = 500 - s * 7;
      fillCircle(image, x, y, 4, INK);
    }
    for (const [x, y] of dots) fillCircle(image, x, y, 16, CLAY);
  } else if (kind === "box") {
    fillRect(image, 430, 180, 16, 280, INK);
    fillRect(image, 360, 240, 160, 120, SAGE);
    fillRect(image, 360, 290, 160, 8, INK);
    fillCircle(image, 440, 140, 12, CLAY);
  } else if (kind === "histogram") {
    const heights = [80, 160, 240, 200, 100];
    heights.forEach((h, i) => fillRect(image, 280 + i * 120, 500 - h, 120, h, i % 2 ? CLAY : INK));
  } else {
    fillCircle(image, 420, 360, 70, [31, 78, 95, 150]);
    fillCircle(image, 620, 280, 120, [184, 106, 42, 150]);
    fillCircle(image, 820, 400, 90, [47, 111, 78, 150]);
  }
  return encodePng(1200, 630, image.data);
}
