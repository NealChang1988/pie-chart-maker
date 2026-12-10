/**
 * Chart drawings. Colours are presentation attributes so exports stay standalone.
 */

import { formatNumber, formatFixedTrim, formatPercent, roundDigits } from "../core/parse-numbers.js";
import { layoutWords } from "../core/wordcloud.js";
import { niceAxis } from "../core/ticks.js";
import { textOn } from "./palettes.js";

export const DRAW_W = 800;
export const DRAW_H = 500;
const NS = "http://www.w3.org/2000/svg";
let textScale = 1;

/** Grow user-unit font sizes so text stays at least 12px after the SVG is scaled to the screen. */
export function chartCssWidth(host) {
  const fromData = Number(host?.dataset?.cssWidth);
  if (fromData > 0) return fromData;
  return host?.clientWidth || host?.parentElement?.clientWidth || DRAW_W;
}

export function readableScale(host) {
  const scale = Math.max(chartCssWidth(host), 1) / DRAW_W;
  return Math.max(1, 13 / (12 * scale));
}

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null) node.setAttribute(key, String(value));
  }
  return node;
}

export function createChartSvg(w = DRAW_W, h = DRAW_H) {
  return el("svg", {
    xmlns: NS,
    viewBox: `0 0 ${w} ${h}`,
    width: w,
    height: h,
    class: "chart-svg",
    role: "img",
    "data-draw-w": w,
    "data-draw-h": h,
  });
}

function fitHeading(svg, value, family) {
  const maxWidth = DRAW_W - 48;
  const raw = String(value);
  const trimmed = raw.trim();
  if (!trimmed) return { lines: [raw], size: 22 };
  const lead = raw.length - raw.trimStart().length;
  const splits = [];
  const gap = /\s+/g;
  let match;
  while ((match = gap.exec(trimmed))) {
    const rightStart = match.index + match[0].length;
    if (match.index > 0 && rightStart < trimmed.length) splits.push(lead + rightStart);
  }
  const attempt = (size) => {
    if (textSize(svg, raw, size, family).w <= maxWidth) return [raw];
    let best = null;
    let bestDiff = Infinity;
    for (const cut of splits) {
      const left = raw.slice(0, cut);
      const right = raw.slice(cut);
      const lw = textSize(svg, left, size, family).w;
      const rw = textSize(svg, right, size, family).w;
      if (lw <= maxWidth && rw <= maxWidth && Math.abs(lw - rw) < bestDiff) {
        bestDiff = Math.abs(lw - rw);
        best = [left, right];
      }
    }
    return best;
  };
  const atFull = attempt(22);
  if (atFull) return { lines: atFull, size: 22 };
  let lo = 1;
  let hi = 21;
  let size = 1;
  let lines = null;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const found = attempt(mid);
    if (found) {
      lines = found;
      size = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (!lines) {
    size = 1;
    while (textSize(svg, raw, size, family).w > maxWidth && size > 0.05) size *= 0.75;
    lines = [raw];
  }
  return { lines, size };
}

function mount(host, svg, model) {
  textScale = readableScale(host);
  host.replaceChildren(svg);
  host.classList.toggle("is-transparent", model.background === "transparent");
  const family = model.fontFamily;
  const titleLayout = model.title ? fitHeading(svg, model.title, family) : null;
  const twoLines = !!(titleLayout && titleLayout.lines.length > 1);
  const lineH = titleLayout ? titleLayout.size * textScale * 1.2 : 0;
  const block = titleLayout ? titleLayout.lines.length * lineH : 0;
  const titleHead = !titleLayout ? 0 : (twoLines ? 8 * textScale + block + 16 * textScale : 36 * textScale);
  const head = titleHead + (model.subtitle ? 26 * textScale : 0);
  const height = DRAW_H + head;
  svg.setAttribute("viewBox", `0 ${-head} ${DRAW_W} ${height}`);
  svg.setAttribute("height", String(Math.round(height)));
  svg.setAttribute("data-draw-h", String(Math.round(height)));
  const title = el("title");
  title.textContent = model.title || "Chart";
  svg.append(title);
  if (model.background !== "transparent") {
    svg.append(el("rect", {
      class: "chart-bg",
      x: 0,
      y: -head,
      width: DRAW_W,
      height,
      fill: "#ffffff",
    }));
  }
  let y = twoLines ? -head + 8 * textScale + block / 2 : -head + 20 * textScale;
  if (titleLayout) {
    const node = titleLayout.lines.length === 1
      ? text(DRAW_W / 2, y, titleLayout.lines[0], { size: titleLayout.size, family })
      : multiText(DRAW_W / 2, y, titleLayout.lines, { size: titleLayout.size, family });
    node.setAttribute("class", "chart-title");
    svg.append(node);
    y = twoLines ? -head + titleHead + 13 * textScale : y + 32 * textScale;
  }
  if (model.subtitle) {
    const node = text(DRAW_W / 2, y, model.subtitle, { size: 16, family });
    node.setAttribute("class", "chart-subtitle");
    svg.append(node);
  }
  if (model.aria) svg.setAttribute("aria-label", model.aria);
  return svg;
}

function text(x, y, value, opts = {}) {
  const node = el("text", {
    x, y,
    fill: opts.fill || "#1B1A17",
    "font-size": (opts.size || 16) * textScale,
    "font-family": opts.family || "system-ui, sans-serif",
    "text-anchor": opts.anchor || "middle",
    "dominant-baseline": opts.baseline || "middle",
  });
  node.textContent = value == null ? "" : String(value);
  return node;
}

function polar(cx, cy, r, angle) {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function donutPath(cx, cy, r, r0, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  if (!(r0 > 0)) {
    return `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`;
  }
  const [ix0, iy0] = polar(cx, cy, r0, a0);
  const [ix1, iy1] = polar(cx, cy, r0, a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1} L ${ix1} ${iy1} A ${r0} ${r0} 0 ${large} 0 ${ix0} ${iy0} Z`;
}

export function drawPie(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const drawn = (model.slices || []).filter((slice) => slice.value > 0);
  const fullOutside = drawn.some((slice) => slice.label && slice.label !== slice.percentText);
  const narrow = chartCssWidth(host) < 700;
  let legend = model.legend || "none";
  if (legend === "right" && (narrow || fullOutside || (host.clientWidth || DRAW_W) < 700)) legend = "bottom";
  let radius = 168;
  let colWidth = 220;
  if (fullOutside || narrow) {
    const widest = Math.max(1, ...drawn.map((slice) => (slice.label ? textSize(svg, slice.label, 14, family).w : 1)));
    colWidth = Math.min(widest, narrow ? 230 : 250);
    radius = Math.min(168, Math.max(88, Math.floor((DRAW_W - 2 * colWidth - 56) / 2)));
  }
  const cx = legend === "right" ? 280 : 400;
  const cy = radius + 36;
  const hole = Math.max(0, Math.min(80, Number(model.hole) || 0));
  const inner = radius * (hole / 100);
  let angle = -Math.PI / 2 + ((Number(model.start) || 0) * Math.PI) / 180;
  const outside = [];
  const insideNodes = [];
  const percentOnly = (slice) => slice.label === slice.percentText;

  const addSlicePath = (slice, a0, a1) => {
    const sweep = a1 - a0;
    if (sweep >= Math.PI * 2 - 0.01 && inner === 0) {
      svg.append(el("circle", { class: "pie-slice", cx, cy, r: radius, fill: slice.color }));
      return;
    }
    if (sweep >= Math.PI * 2 - 0.01 && inner > 0) {
      svg.append(el("path", {
        class: "pie-slice",
        d: `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx - 0.01} ${cy - radius} L ${cx - 0.01} ${cy - inner} A ${inner} ${inner} 0 1 0 ${cx} ${cy - inner} Z`,
        fill: slice.color,
      }));
      return;
    }
    if (sweep > 0.0001) {
      svg.append(el("path", {
        class: "pie-slice",
        d: donutPath(cx, cy, radius, inner, a0, a1),
        fill: slice.color,
      }));
    }
  };

  const tryInside = (slice, a0, a1) => {
    const label = slice.percentText || slice.label;
    if (!label) return false;
    const sweep = a1 - a0;
    const rText = sweep >= Math.PI * 2 - 0.05 && inner === 0 ? 0 : (radius + inner) / 2;
    const [lx, ly] = rText === 0 ? [cx, cy] : polar(cx, cy, rText, a0 + sweep / 2);
    const node = text(lx, ly, label, { fill: slice.ink, size: 15, family: model.fontFamily });
    svg.append(node);
    const box = node.getBBox();
    const clear = labelFitsSlice(box, cx, cy, radius, inner, a0, a1)
      && insideNodes.every((prev) => !boxesOverlap(box, prev.getBBox()));
    if (!clear) {
      node.remove();
      return false;
    }
    node.setAttribute("class", "pie-label pie-label-in");
    node.dataset.cx = String(cx);
    node.dataset.cy = String(cy);
    node.dataset.r = String(radius);
    node.dataset.r0 = String(inner);
    node.dataset.a0 = String(a0);
    node.dataset.a1 = String(a1);
    insideNodes.push(node);
    return true;
  };

  for (const slice of drawn) {
    const sweep = Math.min(Math.PI * 2, (slice.angle / 180) * Math.PI);
    const a0 = angle;
    const a1 = angle + sweep;
    addSlicePath(slice, a0, a1);
    if (slice.label) {
      const outsideText = percentOnly(slice) ? slice.percentText : slice.label;
      const placed = percentOnly(slice) && tryInside(slice, a0, a1);
      if (!placed) {
        outside.push({
          text: outsideText,
          name: slice.name || "",
          percentText: slice.percentText || "",
          mid: a0 + sweep / 2,
        });
      }
    }
    angle = a1;
  }

  placeOutsideLabels(svg, outside, cx, cy, radius, family);

  if (legend === "right" || legend === "bottom") {
    const slices = model.slices || [];
    const rowH = 22 * textScale;
    const sw = 14 * textScale;
    let maxY = 0;
    if (legend === "right") {
      slices.forEach((slice, index) => {
        const y = 40 + index * rowH;
        maxY = Math.max(maxY, y);
        svg.append(el("rect", { x: 500, y: y - sw / 2, width: sw, height: sw, fill: slice.color, rx: 2 }));
        const label = text(500 + sw + 8, y, slice.legend, { anchor: "start", size: 14, family: model.fontFamily });
        label.setAttribute("class", "pie-legend");
        svg.append(label);
      });
    } else {
      const cols = 14 * textScale * 16 > 360 ? 1 : 2;
      const colW = DRAW_W / cols;
      const outs = [...svg.querySelectorAll("text.pie-label-out")];
      const labelBottom = outs.reduce((max, node) => {
        const b = node.getBBox();
        return Math.max(max, b.y + b.height);
      }, cy + radius);
      const clearance = rowH / 2 + 22;
      const startY = Math.max(cy + radius + clearance, labelBottom + clearance);
      slices.forEach((slice, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const x = 24 + col * colW;
        const y = startY + row * rowH;
        maxY = Math.max(maxY, y);
        svg.append(el("rect", { x, y: y - sw / 2, width: sw, height: sw, fill: slice.color }));
        const label = text(x + sw + 8, y, slice.legend, { anchor: "start", size: 14, family: model.fontFamily });
        label.setAttribute("class", "pie-legend");
        svg.append(label);
      });
    }
    extendSvg(svg, maxY + rowH * 0.65);
  }
  includeCallouts(svg);
  if (host.dataset.export === "1") balancePieExport(svg);
  return svg;
}

function unionBox(nodes) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const box = node.getBBox();
    if (!(box.width || box.height)) continue;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function nudge(node, dx, dy) {
  const x = Number(node.getAttribute("x"));
  const y = Number(node.getAttribute("y"));
  if (Number.isFinite(x)) node.setAttribute("x", String(x + dx));
  if (Number.isFinite(y)) node.setAttribute("y", String(y + dy));
  for (const child of node.children) {
    if (child.localName === "tspan") nudge(child, dx, dy);
  }
}

function balancePieExport(svg) {
  const pie = unionBox([...svg.querySelectorAll("circle.pie-slice, path.pie-slice")]);
  const legends = [...svg.querySelectorAll("text.pie-legend")];
  const swatches = [...svg.querySelectorAll("rect:not(.chart-bg)")];
  if (pie && legends.length) {
    const legendBox = unionBox([...legends, ...swatches]);
    const pieMid = pie.x + pie.width / 2;
    if (legendBox && legendBox.x >= pieMid) {
      const rights = [...svg.querySelectorAll("text.pie-label-out, .pie-leader")].filter((node) => {
        const box = node.getBBox();
        return box.x + box.width / 2 >= pieMid;
      });
      const rightEdge = rights.reduce((max, node) => {
        const box = node.getBBox();
        return Math.max(max, box.x + box.width);
      }, pie.x + pie.width);
      const dx = rightEdge + 24 - legendBox.x;
      let dy = (pie.y + pie.height / 2) - (legendBox.y + legendBox.height / 2);
      const headings = [...svg.querySelectorAll(".chart-title, .chart-subtitle")];
      const titleBottom = headings.reduce((max, node) => Math.max(max, node.getBBox().y + node.getBBox().height), pie.y);
      if (legendBox.y + dy < titleBottom + 14) dy += titleBottom + 14 - (legendBox.y + dy);
      for (const node of [...legends, ...swatches]) nudge(node, dx, dy);
    }
  }
  const headings = [...svg.querySelectorAll(".chart-title, .chart-subtitle")];
  const rest = [...svg.querySelectorAll("text, circle.pie-slice, path.pie-slice, rect:not(.chart-bg), polyline.pie-leader")]
    .filter((node) => !node.classList.contains("chart-title") && !node.classList.contains("chart-subtitle"));
  const body = unionBox(rest);
  if (!body) return;
  let minX = body.x;
  let maxX = body.x + body.width;
  const center = (minX + maxX) / 2;
  for (const node of headings) {
    const heading = node.getBBox();
    const half = heading.width / 2;
    minX = Math.min(minX, center - half);
    maxX = Math.max(maxX, center + half);
  }
  const vertical = unionBox([...rest, ...headings]) || body;
  const pad = 16;
  const x = minX - pad;
  const y = vertical.y - pad;
  const w = maxX - minX + pad * 2;
  const h = vertical.height + pad * 2;
  svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  svg.setAttribute("width", String(Math.round(w)));
  svg.setAttribute("height", String(Math.round(h)));
  svg.setAttribute("data-draw-w", String(Math.round(w)));
  svg.setAttribute("data-draw-h", String(Math.round(h)));
  const bg = svg.querySelector(".chart-bg");
  if (bg) {
    bg.setAttribute("x", String(x));
    bg.setAttribute("y", String(y));
    bg.setAttribute("width", String(w));
    bg.setAttribute("height", String(h));
  }
  const mid = x + w / 2;
  for (const node of headings) {
    const heading = node.getBBox();
    nudge(node, mid - (heading.x + heading.width / 2), 0);
  }
}

function textSize(svg, value, size, family) {
  const probe = text(0, 0, value, { size, family, anchor: "start" });
  probe.setAttribute("visibility", "hidden");
  svg.append(probe);
  const box = probe.getBBox();
  probe.remove();
  return { w: Math.max(box.width, 1), h: Math.max(box.height, size * textScale) };
}

function boxesOverlap(a, b) {
  const iw = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const ih = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return iw > 0.8 && ih > 0.8;
}

function labelFitsSlice(box, cx, cy, r, r0, a0, a1) {
  const points = [
    [box.x, box.y],
    [box.x + box.width, box.y],
    [box.x, box.y + box.height],
    [box.x + box.width, box.y + box.height],
  ];
  return points.every(([x, y]) => {
    const dist = Math.hypot(x - cx, y - cy);
    if (dist > r - 3 || dist < r0 + 2) return false;
    const span = a1 - a0;
    if (span >= Math.PI * 2 - 0.05) return true;
    let ang = Math.atan2(y - cy, x - cx);
    while (ang < a0) ang += Math.PI * 2;
    while (ang > a0 + Math.PI * 2) ang -= Math.PI * 2;
    return ang <= a1 - 0.04;
  });
}

function outsideLines(label, name, percentText) {
  const glued = String(label).replace(/([\d.,]+)\s+%/g, "$1\u00A0%");
  if (percentText && String(label).trim() === String(percentText).trim()) return [glued];
  if (name && glued.startsWith(`${name} `)) {
    const rest = glued.slice(name.length).trim().split(/[ \t]+/).filter(Boolean).join(" · ");
    return rest ? [name, rest] : [name];
  }
  return [glued];
}

function multiText(x, y, lines, opts) {
  const node = text(x, y, "", opts);
  const lineH = (opts.size || 14) * textScale * 1.2;
  const start = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, index) => {
    const span = el("tspan", { x, y: start + index * lineH });
    span.textContent = line;
    node.append(span);
  });
  return node;
}

function placeOutsideLabels(svg, items, cx, cy, radius, family) {
  if (!items.length) return;
  const left = [];
  const right = [];
  for (const item of items) (Math.cos(item.mid) >= 0 ? right : left).push(item);
  const layoutSide = (list, side) => {
    const sorted = list.slice().sort((a, b) => Math.sin(a.mid) - Math.sin(b.mid));
    const prepared = sorted.map((item, index) => {
      const lines = outsideLines(item.text, item.name, item.percentText);
      const node = multiText(0, 0, lines, { size: 14, family, anchor: "start" });
      node.setAttribute("visibility", "hidden");
      svg.append(node);
      const box = node.getBBox();
      node.remove();
      const [ox, oy] = polar(cx, cy, radius + 14, item.mid);
      return { ...item, lines, dim: { w: box.width, h: box.height }, ox, oy, index };
    });
    prepared.forEach((item) => { item.y = item.oy; });
    for (let i = 1; i < prepared.length; i++) {
      const prev = prepared[i - 1];
      const minY = prev.y + (prev.dim.h + prepared[i].dim.h) / 2 + 8;
      if (prepared[i].y < minY) prepared[i].y = minY;
    }
    if (prepared.length) {
      const title = svg.querySelector(".chart-title");
      const titleBottom = title ? title.getBBox().y + title.getBBox().height : 0;
      const minTop = Math.max(12, titleBottom + Math.max(28, 12 * textScale));
      const top = prepared[0].y - prepared[0].dim.h / 2;
      if (top < minTop) {
        const shift = minTop - top;
        prepared.forEach((item) => { item.y += shift; });
      }
    }
    return prepared.map((item) => ({
      ...item,
      x: side === "right" ? cx + radius + 22 : cx - radius - 22,
      anchor: side === "right" ? "start" : "end",
      side,
    }));
  };
  for (const item of [...layoutSide(left, "left"), ...layoutSide(right, "right")]) {
    const [fx, fy] = polar(cx, cy, radius, item.mid);
    const laneX = item.side === "right"
      ? item.x - 8 - item.index * 5
      : item.x + 8 + item.index * 5;
    const pts = [[fx, fy], [item.ox, item.oy]];
    if (Math.abs(item.ox - laneX) > 0.5 || Math.abs(item.oy - item.y) > 0.5) {
      pts.push([laneX, item.oy]);
      if (Math.abs(item.oy - item.y) > 0.5) pts.push([laneX, item.y]);
    }
    if (Math.abs(laneX - item.x) > 0.5) pts.push([item.x, item.y]);
    const group = el("g", { class: "pie-callout" });
    const leader = el("polyline", {
      class: "pie-leader",
      points: pts.map((point) => `${point[0]},${point[1]}`).join(" "),
      fill: "none",
      stroke: "#1B1A17",
      "stroke-width": 1,
    });
    const node = multiText(item.x, item.y, item.lines, { anchor: item.anchor, size: 14, family });
    node.setAttribute("class", "pie-label pie-label-out");
    group.append(leader, node);
    svg.append(group);
  }
}

function includeCallouts(svg) {
  const box = svg.viewBox.baseVal;
  let minX = box.x;
  let minY = box.y;
  let maxX = box.x + box.width;
  let maxY = box.y + box.height;
  for (const node of svg.querySelectorAll("text.pie-label-out, .pie-leader")) {
    const b = node.getBBox();
    minX = Math.min(minX, b.x - 6);
    minY = Math.min(minY, b.y - 6);
    maxX = Math.max(maxX, b.x + b.width + 6);
    maxY = Math.max(maxY, b.y + b.height + 6);
  }
  if (minX >= box.x - 0.5 && minY >= box.y - 0.5 && maxX <= box.x + box.width + 0.5 && maxY <= box.y + box.height + 0.5) return;
  const w = maxX - minX;
  const h = maxY - minY;
  svg.setAttribute("viewBox", `${minX} ${minY} ${w} ${h}`);
  svg.setAttribute("width", String(Math.round(Math.max(w, box.width))));
  svg.setAttribute("height", String(Math.round(h)));
  svg.setAttribute("data-draw-w", String(Math.round(w)));
  svg.setAttribute("data-draw-h", String(Math.round(h)));
  const bg = svg.querySelector(".chart-bg");
  if (bg) {
    bg.setAttribute("x", String(minX));
    bg.setAttribute("y", String(minY));
    bg.setAttribute("width", String(w));
    bg.setAttribute("height", String(h));
  }
}

function extendSvg(svg, bottom) {
  const box = svg.viewBox.baseVal;
  const head = box.y < 0 ? -box.y : 0;
  const needed = Math.max(box.height, bottom + head + 8);
  if (needed <= box.height + 0.5) return;
  svg.setAttribute("viewBox", `0 ${-head} ${box.width || DRAW_W} ${needed}`);
  svg.setAttribute("height", String(Math.round(needed)));
  svg.setAttribute("data-draw-h", String(Math.round(needed)));
  const bg = svg.querySelector(".chart-bg");
  if (bg) bg.setAttribute("height", String(needed));
}

function placeCategoryLabels(svg, labels, xAt, y, family) {
  const n = labels.length;
  if (!n) return;
  const size = 14;
  const gap = 6;
  const kept = [];
  const vb = () => svg.viewBox.baseVal;
  const fits = (box) => {
    const view = vb();
    if (box.x < view.x - 0.5 || box.y < view.y - 0.5) return false;
    if (box.x + box.width > view.x + view.width + 0.5) return false;
    if (box.y + box.height > view.y + view.height + 0.5) return false;
    return kept.every((prev) => {
      const other = prev.getBBox();
      const iw = Math.min(box.x + box.width + gap, other.x + other.width) - Math.max(box.x - gap, other.x);
      const ih = Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y);
      return !(iw > 0 && ih > 0);
    });
  };
  const commit = (index, anchor, x) => {
    const node = text(x, y, labels[index], { size, family, anchor });
    svg.append(node);
    const box = node.getBBox();
    if (!fits(box)) {
      node.remove();
      return false;
    }
    node.setAttribute("class", index === n - 1 ? "axis-label axis-label-last" : "axis-label");
    kept.push(node);
    return true;
  };
  const view = vb();
  if (!commit(n - 1, "end", xAt(n - 1))) commit(n - 1, "end", view.x + view.width - 4);
  if (n > 1) {
    if (!commit(0, "middle", xAt(0))) commit(0, "start", Math.max(xAt(0), view.x + 4));
  }
  for (let index = 1; index < n - 1; index++) commit(index, "middle", xAt(index));
}

function plotBox(horizontal) {
  return horizontal
    ? { l: 150, t: 28, r: 770, b: 460 }
    : { l: 64, t: 36, r: 770, b: 430 };
}

function yOf(value, axis, plot) {
  const span = axis.max - axis.min || 1;
  return plot.b - ((value - axis.min) / span) * (plot.b - plot.t);
}

function xOf(value, axis, plot) {
  const span = axis.max - axis.min || 1;
  return plot.l + ((value - axis.min) / span) * (plot.r - plot.l);
}

function drawGrid(svg, axis, plot, horizontal, family) {
  for (const tick of axis.ticks) {
    if (horizontal) {
      const x = xOf(tick, axis, plot);
      svg.append(el("line", { x1: x, y1: plot.t, x2: x, y2: plot.b, stroke: "#E2DDD4", "stroke-width": 1 }));
      const node = text(x, plot.xY || plot.b + 18, formatFixedTrim(tick, 2), { size: 13, family });
      node.setAttribute("class", "axis-x");
      svg.append(node);
    } else {
      const y = yOf(tick, axis, plot);
      svg.append(el("line", { x1: plot.l, y1: y, x2: plot.r, y2: y, stroke: "#E2DDD4", "stroke-width": 1 }));
      const node = text(plot.l - 8, y, formatFixedTrim(tick, 2), { anchor: "end", size: 13, family });
      node.setAttribute("class", "axis-y");
      svg.append(node);
    }
  }
}

function longestLabel(labels) {
  let best = "";
  for (const label of labels || []) {
    if (String(label).length > best.length) best = String(label);
  }
  return best;
}

function verticalPlot(svg, yLabels, family, base) {
  let yW = 0;
  let yH = 0;
  for (const label of yLabels) {
    const dim = textSize(svg, String(label), base.tickSize || 13, family);
    yW = Math.max(yW, dim.w);
    yH = Math.max(yH, dim.h);
  }
  const xDim = textSize(svg, base.xSample || "0", base.xSize || 14, family);
  const left = Math.max(base.l ?? 64, Math.ceil(yW + 16));
  const drop = Math.max(base.minDrop ?? 22, yH / 2 + 10 + xDim.h / 2);
  const b = base.b ?? 430;
  return { l: left, t: base.t ?? 36, r: base.r ?? 770, b, xY: b + drop, xH: xDim.h };
}

function separateAxisLabels(svg) {
  const ys = [...svg.querySelectorAll("text.axis-y")];
  const xs = [...svg.querySelectorAll("text.axis-label, text.axis-x")].filter((node) => !node.getAttribute("transform"));
  const view = svg.viewBox.baseVal;
  let leftOverflow = 0;
  for (const node of ys) {
    const box = node.getBBox();
    if (box.x < view.x + 1) leftOverflow = Math.max(leftOverflow, view.x + 1 - box.x);
  }
  if (leftOverflow > 0.5) {
    for (const node of ys) node.setAttribute("x", String(Number(node.getAttribute("x")) + leftOverflow));
  }
  if (ys.length && xs.length) {
    for (let guard = 0; guard < 8; guard++) {
      const yBoxes = ys.map((node) => node.getBBox());
      let need = 0;
      for (const node of xs) {
        const box = node.getBBox();
        for (const other of yBoxes) {
          const iw = Math.min(box.x + box.width, other.x + other.width) - Math.max(box.x, other.x);
          const ih = Math.min(box.y + box.height, other.y + other.height) - Math.max(box.y, other.y);
          if (iw > 0.5 && ih > 0.5) need = Math.max(need, other.y + other.height + 8 - box.y);
        }
      }
      if (need <= 0.5) break;
      for (const node of xs) node.setAttribute("y", String(Number(node.getAttribute("y")) + need));
    }
  }
  let maxY = 0;
  for (const node of [...ys, ...svg.querySelectorAll("text.axis-label, text.axis-x")]) {
    const box = node.getBBox();
    maxY = Math.max(maxY, box.y + box.height);
  }
  if (maxY) extendSvg(svg, maxY + 4);
}

function finishAxes(svg, plot, model) {
  separateAxisLabels(svg);
  if (model.axisX) {
    const nodes = [...svg.querySelectorAll("text.axis-label, text.axis-x")];
    const base = nodes.reduce((max, node) => Math.max(max, node.getBBox().y + node.getBBox().height), plot.b);
    const node = text((plot.l + plot.r) / 2, base + 16, model.axisX, { size: 14, family: model.fontFamily });
    svg.append(node);
    extendSvg(svg, node.getBBox().y + node.getBBox().height + 4);
  }
  if (model.axisY) svg.append(text(16, (plot.t + plot.b) / 2, model.axisY, { size: 14, family: model.fontFamily }));
}

export function drawBar(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const horizontal = !!model.horizontal;
  const family = model.fontFamily;
  const yLabels = (model.axis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const plot = horizontal
    ? plotBox(true)
    : verticalPlot(svg, yLabels, family, {
      xSample: longestLabel((model.rows || []).map((row) => row.name)),
      xSize: 14,
      minDrop: 22,
      l: 64, t: 36, r: 770, b: 430,
    });
  if (!horizontal) extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  const axis = model.axis;
  if (model.grid) drawGrid(svg, axis, plot, horizontal, family);
  const rows = model.rows || [];
  const series = model.seriesNames?.length || 1;
  const baseX = xOf(0, axis, plot);
  const baseY = yOf(0, axis, plot);
  if (!horizontal) {
    svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
    svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  } else {
    svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
    svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  }
  rows.forEach((row, index) => {
    if (!horizontal) {
      const band = (plot.r - plot.l) / Math.max(rows.length, 1);
      const cx = plot.l + band * index + band / 2;
      if (model.stacked) {
        let cursor = 0;
        row.values.forEach((value, s) => {
          if (value == null) return;
          const y1 = yOf(cursor, axis, plot);
          const y2 = yOf(cursor + value, axis, plot);
          const top = Math.min(y1, y2);
          svg.append(el("rect", {
            class: "bar-rect",
            x: cx - band * 0.32,
            y: top,
            width: band * 0.64,
            height: Math.max(Math.abs(y2 - y1), value === 0 ? 0 : 1),
            fill: row.colors[s],
          }));
          cursor += value;
        });
      } else {
        const inner = band * 0.72;
        const bw = inner / series;
        row.values.forEach((value, s) => {
          if (value == null) return;
          const x = cx - inner / 2 + s * bw;
          const yv = yOf(value, axis, plot);
          const top = Math.min(baseY, yv);
          svg.append(el("rect", {
            class: "bar-rect",
            x, y: top, width: bw * 0.86, height: Math.max(Math.abs(baseY - yv), 1),
            fill: row.colors[s],
          }));
          if (model.showValues) {
            svg.append(text(x + bw * 0.43, top - 8, formatNumber(value, model.locale, 2), { size: 12, family: model.fontFamily }));
          }
        });
      }
      const labelY = plot.xY || plot.b + 22;
      const label = text(cx, labelY, row.name, { size: 14, family });
      label.setAttribute("class", "axis-x");
      if (String(row.name).length > 12) {
        label.setAttribute("transform", `rotate(-32 ${cx} ${labelY})`);
        label.setAttribute("text-anchor", "end");
      }
      svg.append(label);
    } else {
      const band = (plot.b - plot.t) / Math.max(rows.length, 1);
      const cy = plot.t + band * index + band / 2;
      const inner = band * 0.7;
      const bh = inner / series;
      if (model.stacked) {
        let cursor = 0;
        row.values.forEach((value, s) => {
          if (value == null) return;
          const x1 = xOf(cursor, axis, plot);
          const x2 = xOf(cursor + value, axis, plot);
          svg.append(el("rect", {
            class: "bar-rect",
            x: Math.min(x1, x2),
            y: cy - band * 0.28,
            width: Math.max(Math.abs(x2 - x1), 1),
            height: band * 0.56,
            fill: row.colors[s],
          }));
          cursor += value;
        });
      } else {
        row.values.forEach((value, s) => {
          if (value == null) return;
          const y = cy - inner / 2 + s * bh;
          const xv = xOf(value, axis, plot);
          svg.append(el("rect", {
            class: "bar-rect",
            x: Math.min(baseX, xv),
            y,
            width: Math.max(Math.abs(xv - baseX), 1),
            height: bh * 0.86,
            fill: row.colors[s],
          }));
        });
      }
      const name = text(plot.l - 10, cy, row.name, { anchor: "end", size: 14, family });
      name.setAttribute("class", "axis-y");
      svg.append(name);
    }
  });
  finishAxes(svg, plot, model);
  return svg;
}

export function drawLine(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const axis = model.axis;
  const yLabels = (axis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const plot = verticalPlot(svg, yLabels, family, {
    xSample: longestLabel(model.labels),
    xSize: 14,
    minDrop: 22,
    l: 64, t: 36, r: 770, b: 430,
  });
  extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  if (model.grid && axis) drawGrid(svg, axis, plot, false, family);
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  const n = model.labels?.length || 0;
  const xAt = (index) => (n <= 1 ? (plot.l + plot.r) / 2 : plot.l + (index * (plot.r - plot.l)) / (n - 1));
  placeCategoryLabels(svg, model.labels || [], xAt, plot.xY, family);
  (model.series || []).forEach((series) => {
    for (const segment of series.segments) {
      if (segment.length < 2) continue;
      const d = segment.map((point, i) => {
        const x = xAt(point.index);
        const y = yOf(point.value, axis, plot);
        return `${i ? "L" : "M"} ${x} ${y}`;
      }).join(" ");
      svg.append(el("path", { class: "line-series", d, fill: "none", stroke: series.color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    }
    if (model.showPoints !== false) {
      series.values.forEach((value, index) => {
        if (value == null) return;
        svg.append(el("circle", { class: "line-point", cx: xAt(index), cy: yOf(value, axis, plot), r: 4.5, fill: series.color }));
      });
    }
  });
  finishAxes(svg, plot, model);
  return svg;
}

export function drawScatter(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const yLabels = (model.yAxis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const xLabels = (model.xAxis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const plot = verticalPlot(svg, yLabels, family, {
    xSample: longestLabel(xLabels),
    xSize: 13,
    tickSize: 13,
    minDrop: 20,
    l: 64, t: 36, r: 760, b: 440,
  });
  extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  if (model.grid) {
    drawGrid(svg, model.yAxis, plot, false, family);
  }
  for (const tick of model.xAxis.ticks) {
    const node = text(xOf(tick, model.xAxis, plot), plot.xY, formatFixedTrim(tick, 2), { size: 13, family });
    node.setAttribute("class", "axis-x");
    svg.append(node);
  }
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  if (model.line?.ok) {
    const x1 = model.xAxis.min;
    const x2 = model.xAxis.max;
    const y1 = model.line.slope * x1 + model.line.intercept;
    const y2 = model.line.slope * x2 + model.line.intercept;
    svg.append(el("line", {
      x1: xOf(x1, model.xAxis, plot),
      y1: yOf(y1, model.yAxis, plot),
      x2: xOf(x2, model.xAxis, plot),
      y2: yOf(y2, model.yAxis, plot),
      stroke: "#1B1A17",
      "stroke-width": 1.5,
    }));
    const eq = model.line.r2Text ? `${model.line.equation}   R² = ${model.line.r2Text}` : model.line.equation;
    svg.append(text(plot.l + 12, plot.t + 8, eq, { anchor: "start", size: 16, family: model.fontFamily }));
  }
  for (const point of model.points) {
    svg.append(el("circle", {
      class: "dot",
      cx: xOf(point.x, model.xAxis, plot),
      cy: yOf(point.y, model.yAxis, plot),
      r: 6,
      fill: model.color,
      "fill-opacity": 0.9,
    }));
    if (point.name) {
      svg.append(text(xOf(point.x, model.xAxis, plot) + 8, yOf(point.y, model.yAxis, plot) - 8, point.name, { anchor: "start", size: 13, family: model.fontFamily }));
    }
  }
  finishAxes(svg, plot, model);
  return svg;
}

export function drawBox(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const groups = (model.groups || []).filter((group) => group.ok);
  const samples = groups.flatMap((group) => [group.whiskerLow, group.whiskerHigh, group.min, group.max, ...(group.outliers || [])]);
  const axis = niceAxis({
    min: samples.length ? Math.min(...samples) : 0,
    max: samples.length ? Math.max(...samples) : 5,
    zeroBase: false,
  });
  const horizontal = !!model.horizontal;
  const family = model.fontFamily;
  const yLabels = axis.ticks.map((tick) => formatFixedTrim(tick, 2));
  const plot = horizontal
    ? { l: 70, t: 40, r: 760, b: 450 }
    : verticalPlot(svg, yLabels, family, {
      xSample: longestLabel(groups.map((group) => group.name)),
      xSize: 14,
      minDrop: 22,
      l: 70, t: 30, r: 760, b: 440,
    });
  if (!horizontal) extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  if (!horizontal) {
    for (const tick of axis.ticks) {
      const node = text(plot.l - 8, yOf(tick, axis, plot), formatFixedTrim(tick, 2), { anchor: "end", size: 13, family });
      node.setAttribute("class", "axis-y");
      svg.append(node);
    }
  }
  groups.forEach((group, index) => {
    const color = model.colors[index % model.colors.length];
    if (!horizontal) {
      const band = (plot.r - plot.l) / groups.length;
      const cx = plot.l + band * index + band / 2;
      const bw = Math.min(48, band * 0.45);
      const y1 = yOf(group.q1, axis, plot);
      const y3 = yOf(group.q3, axis, plot);
      const top = Math.min(y1, y3);
      svg.append(el("line", { x1: cx, y1: yOf(group.whiskerLow, axis, plot), x2: cx, y2: yOf(group.whiskerHigh, axis, plot), stroke: color, "stroke-width": 2 }));
      svg.append(el("line", { x1: cx - bw / 2, y1: yOf(group.whiskerLow, axis, plot), x2: cx + bw / 2, y2: yOf(group.whiskerLow, axis, plot), stroke: color, "stroke-width": 2 }));
      svg.append(el("line", { x1: cx - bw / 2, y1: yOf(group.whiskerHigh, axis, plot), x2: cx + bw / 2, y2: yOf(group.whiskerHigh, axis, plot), stroke: color, "stroke-width": 2 }));
      svg.append(el("rect", { class: "box-body", x: cx - bw / 2, y: top, width: bw, height: Math.max(Math.abs(y3 - y1), 2), fill: color, "fill-opacity": 0.35, stroke: color, "stroke-width": 2 }));
      svg.append(el("line", { x1: cx - bw / 2, y1: yOf(group.median, axis, plot), x2: cx + bw / 2, y2: yOf(group.median, axis, plot), stroke: "#1B1A17", "stroke-width": 2 }));
      if (model.showMean && group.mean != null) {
        svg.append(el("circle", { cx, cy: yOf(group.mean, axis, plot), r: 4, fill: "#1B1A17" }));
      }
      if (model.showOutliers) {
        for (const outlier of group.outliers || []) {
          svg.append(el("circle", { cx, cy: yOf(outlier, axis, plot), r: 4, fill: "none", stroke: color, "stroke-width": 2 }));
        }
      }
      const name = text(cx, plot.xY, group.name, { size: 14, family });
      name.setAttribute("class", "axis-x");
      svg.append(name);
    } else {
      const band = (plot.b - plot.t) / groups.length;
      const cy = plot.t + band * index + band / 2;
      const bh = Math.min(36, band * 0.45);
      const x1 = xOf(group.q1, axis, plot);
      const x3 = xOf(group.q3, axis, plot);
      svg.append(el("line", { x1: xOf(group.whiskerLow, axis, plot), y1: cy, x2: xOf(group.whiskerHigh, axis, plot), y2: cy, stroke: color, "stroke-width": 2 }));
      svg.append(el("rect", { class: "box-body", x: Math.min(x1, x3), y: cy - bh / 2, width: Math.max(Math.abs(x3 - x1), 2), height: bh, fill: color, "fill-opacity": 0.35, stroke: color, "stroke-width": 2 }));
      svg.append(el("line", { x1: xOf(group.median, axis, plot), y1: cy - bh / 2, x2: xOf(group.median, axis, plot), y2: cy + bh / 2, stroke: "#1B1A17", "stroke-width": 2 }));
      svg.append(text(plot.l - 8, cy, group.name, { anchor: "end", size: 14, family: model.fontFamily }));
    }
  });
  finishAxes(svg, plot, model);
  return svg;
}

export function drawHistogram(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const bins = model.bins || [];
  const binText = (bin) => (bin.equal ? formatNumber(bin.lo, model.locale, 2) : `${formatFixedTrim(bin.lo, 2)}–${formatFixedTrim(bin.hi, 2)}`);
  const maxCount = Math.max(1, ...bins.map((bin) => bin.count));
  const onScreen = host.dataset.export !== "1";
  const labelOf = (bin) => (model.show === "percents"
    ? formatPercent(bin.percent || 0, model.locale, 1)
    : String(bin.count));
  let axis = niceAxis({ min: 0, max: maxCount, zeroBase: true });
  const plotBase = {
    xSample: longestLabel(bins.map(binText)),
    xSize: 12,
    minDrop: 18,
    l: 64, t: 30, r: 760, b: 430,
  };
  let plot = verticalPlot(svg, axis.ticks.map((tick) => formatFixedTrim(tick, 2)), family, plotBase);
  let liftLabels = false;
  if (onScreen && maxCount > 0) {
    const samples = bins.filter((bin) => bin.count > 0).map(labelOf);
    const labelH = Math.max(0, ...samples.map((value) => textSize(svg, value, 12, family).h));
    const titleNode = svg.querySelector(".chart-title");
    const titleBottom = titleNode ? titleNode.getBBox().y + titleNode.getBBox().height : 0;
    const head = labelH + 8;
    const room = yOf(maxCount, axis, plot) - titleBottom;
    if (room < head) {
      liftLabels = true;
      for (let pass = 0; pass < 2; pass++) {
        const span = plot.b - plot.t;
        if (span <= head + 48) break;
        const needed = maxCount * span / (span - head);
        axis = niceAxis({ min: 0, max: Math.max(needed, maxCount), zeroBase: true });
        plot = verticalPlot(svg, axis.ticks.map((tick) => formatFixedTrim(tick, 2)), family, plotBase);
      }
    }
  }
  extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  drawGrid(svg, axis, plot, false, family);
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  const width = bins.length ? (plot.r - plot.l) / bins.length : 0;
  bins.forEach((bin, index) => {
    const h = plot.b - yOf(bin.count, axis, plot);
    const x = plot.l + index * width;
    svg.append(el("rect", {
      class: "hist-bar",
      x, y: plot.b - h, width: Math.max(width, 0), height: Math.max(h, bin.count ? 1 : 0),
      fill: model.color, stroke: "#ffffff", "stroke-width": 1,
    }));
    if (bins.length <= 12) {
      const node = text(x + width / 2, plot.xY, binText(bin), { size: 12, family });
      node.setAttribute("class", "axis-x");
      svg.append(node);
    }
    if (bin.count > 0 && h > 0) {
      const label = labelOf(bin);
      const top = plot.b - h;
      if (liftLabels) placeScreenHistLabel(svg, label, x + width / 2, top, plot.b, family, model.color);
      else placeHistLabel(svg, label, x + width / 2, top, plot.b, family);
    }
  });
  finishAxes(svg, plot, model);
  return svg;
}

function placeScreenHistLabel(svg, label, cx, barTop, barBottom, family, barColor) {
  const dim = textSize(svg, label, 12, family);
  const blocked = () => [...svg.querySelectorAll("text.hist-label, text.axis-label, text.axis-x, text.axis-y, text.chart-title")].map((node) => node.getBBox());
  const view = svg.viewBox.baseVal;
  const inView = (box) => box.x >= view.x + 1 && box.y >= view.y + 1
    && box.x + box.width <= view.x + view.width - 1
    && box.y + box.height <= view.y + view.height - 1;
  const clear = (box) => blocked().every((prev) => !boxesOverlap(box, prev));
  const above = text(cx, barTop - dim.h / 2 - 4, label, { size: 12, family, anchor: "middle", fill: "#1B1A17" });
  svg.append(above);
  const aboveBox = above.getBBox();
  if (inView(aboveBox) && aboveBox.y + aboveBox.height <= barTop - 1 && clear(aboveBox)) {
    above.setAttribute("class", "hist-label");
    return;
  }
  above.remove();
  const ink = textOn(barColor || "#1B4F72");
  const y = Math.min(barTop + dim.h / 2 + 4, barBottom - dim.h / 2 - 2);
  const inside = text(cx, y, label, { size: 12, family, anchor: "middle", fill: ink });
  inside.setAttribute("class", "hist-label");
  svg.append(inside);
}

function placeHistLabel(svg, label, cx, barTop, barBottom, family) {
  const taken = () => [...svg.querySelectorAll("text.hist-label, text.axis-label, text.axis-x, text.axis-y, text.chart-title")].map((node) => node.getBBox());
  const vb = () => svg.viewBox.baseVal;
  const fits = (box) => {
    const view = vb();
    if (box.x < view.x + 1 || box.y < view.y + 1) return false;
    if (box.x + box.width > view.x + view.width - 1) return false;
    if (box.y + box.height > view.y + view.height - 1) return false;
    return taken().every((prev) => !boxesOverlap(box, prev));
  };
  for (const size of [12]) {
    const dim = textSize(svg, label, size, family);
    const above = barTop - dim.h / 2 - 4;
    const inside = barTop + dim.h / 2 + 4;
    const candidates = [
      { x: cx, y: above, anchor: "middle" },
      { x: cx, y: barTop - 6, anchor: "end", rotate: -90 },
    ];
    if (barBottom - barTop >= dim.h + 8) candidates.push({ x: cx, y: inside, anchor: "middle" });
    for (const cand of candidates) {
      const node = text(cand.x, cand.y, label, { size, family, anchor: cand.anchor, fill: "#1B1A17" });
      if (cand.rotate) node.setAttribute("transform", `rotate(${cand.rotate} ${cand.x} ${cand.y})`);
      svg.append(node);
      if (fits(node.getBBox())) {
        node.setAttribute("class", "hist-label");
        return;
      }
      node.remove();
    }
  }
  const node = text(cx, barTop - 6, label, { size: 12, family, anchor: "end", fill: "#1B1A17" });
  node.setAttribute("transform", `rotate(-90 ${cx} ${barTop - 6})`);
  node.setAttribute("class", "hist-label");
  svg.append(node);
  const box = node.getBBox();
  const view = svg.viewBox.baseVal;
  if (box.y < view.y + 1) {
    const head = view.y < 0 ? -view.y : 0;
    const nextY = Math.min(view.y, box.y - 4);
    const height = view.y + view.height - nextY;
    svg.setAttribute("viewBox", `${view.x} ${nextY} ${view.width} ${height}`);
    svg.setAttribute("height", String(Math.round(height)));
    svg.setAttribute("data-draw-h", String(Math.round(height)));
    const bg = svg.querySelector(".chart-bg");
    if (bg) {
      bg.setAttribute("y", String(nextY));
      bg.setAttribute("height", String(height));
    }
    void head;
  }
}

function placeBubbleName(svg, spec) {
  const dim = textSize(svg, spec.name, 13, spec.family);
  const gap = 8;
  const inside = dim.w <= spec.r * 1.65 && dim.h <= spec.r * 1.45;
  const candidates = [];
  if (inside) candidates.push({ x: spec.cx, y: spec.cy, anchor: "middle", fill: spec.ink });
  candidates.push(
    { x: spec.cx + spec.r + gap, y: spec.cy, anchor: "start", fill: "#1B1A17" },
    { x: spec.cx - spec.r - gap, y: spec.cy, anchor: "end", fill: "#1B1A17" },
    { x: spec.cx, y: spec.cy - spec.r - gap - dim.h / 2, anchor: "middle", fill: "#1B1A17" },
    { x: spec.cx, y: spec.cy + spec.r + gap + dim.h / 2, anchor: "middle", fill: "#1B1A17" },
  );
  const placed = [...svg.querySelectorAll("text.bubble-label")].map((node) => node.getBBox());
  const vb = svg.viewBox.baseVal;
  const blocked = [...svg.querySelectorAll(".chart-title, .chart-subtitle")].map((node) => node.getBBox());
  for (const cand of candidates) {
    const node = text(cand.x, cand.y, spec.name, { fill: cand.fill, size: 13, family: spec.family, anchor: cand.anchor });
    svg.append(node);
    const box = node.getBBox();
    const inView = box.x >= vb.x + 2 && box.y >= vb.y + 2
      && box.x + box.width <= vb.x + vb.width - 2
      && box.y + box.height <= vb.y + vb.height - 2;
    const hit = placed.some((prev) => boxesOverlap(box, prev)) || blocked.some((prev) => boxesOverlap(box, prev));
    if (inView && !hit) {
      node.setAttribute("class", "bubble-label");
      return;
    }
    node.remove();
  }
  const node = text(spec.cx, spec.cy, spec.name, { fill: spec.ink, size: 13, family: spec.family, anchor: "middle" });
  node.setAttribute("class", "bubble-label");
  svg.append(node);
}

function nonNegativeAxis(axis, values) {
  if (!axis || !values.length || values.some((value) => value < 0)) return axis;
  if (axis.min >= 0) return axis;
  return niceAxis({ min: 0, max: Math.max(axis.max, 0, ...values), zeroBase: true });
}

export function drawBubble(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const points = model.points || [];
  const xAxis = nonNegativeAxis(model.xAxis, points.map((point) => point.x));
  const yAxis = nonNegativeAxis(model.yAxis, points.map((point) => point.y));
  const maxR = Math.max(0, ...points.map((point) => point.radius || 0));
  const yLabels = (yAxis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const xLabels = (xAxis?.ticks || []).map((tick) => formatFixedTrim(tick, 2));
  const plot = verticalPlot(svg, yLabels, family, {
    xSample: longestLabel(xLabels),
    xSize: 13,
    tickSize: 13,
    minDrop: 20,
    l: Math.max(70, maxR + 8),
    t: Math.max(36, maxR + 8),
    r: Math.min(760, DRAW_W - maxR - 8),
    b: Math.min(450, DRAW_H - maxR - 8),
  });
  extendSvg(svg, plot.xY + plot.xH / 2 + 10);
  if (model.grid) drawGrid(svg, yAxis, plot, false, family);
  for (const tick of xAxis.ticks) {
    const node = text(xOf(tick, xAxis, plot), plot.xY, formatFixedTrim(tick, 2), { size: 13, family });
    node.setAttribute("class", "axis-x");
    svg.append(node);
  }
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  model.points.forEach((point, index) => {
    const cx = xOf(point.x, xAxis, plot);
    const cy = yOf(point.y, yAxis, plot);
    const circle = el("circle", {
      class: "bubble",
      cx,
      cy,
      r: point.radius,
      fill: point.color,
      "fill-opacity": 0.55,
      stroke: point.color,
      "stroke-width": 1,
    });
    svg.append(circle);
    if (model.showNames && point.name) {
      placeBubbleName(svg, {
        name: point.name,
        cx,
        cy,
        r: point.radius,
        ink: point.ink,
        family: model.fontFamily,
      });
    }
    void index;
  });
  finishAxes(svg, plot, model);
  return svg;
}

export function drawVenn(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const family = model.fontFamily;
  const names = model.names || [];
  if ((model.setCount || names.length) === 3) {
    const circles = [
      { cx: 330, cy: 210, fill: model.colors[0] },
      { cx: 470, cy: 210, fill: model.colors[1] },
      { cx: 400, cy: 320, fill: model.colors[2] },
    ];
    for (const circle of circles) {
      svg.append(el("circle", { class: "venn-circle", cx: circle.cx, cy: circle.cy, r: 120, fill: circle.fill, "fill-opacity": 0.35, stroke: circle.fill, "stroke-width": 2 }));
    }
    const spots = [
      ["onlyA", 250, 190],
      ["onlyB", 550, 190],
      ["onlyC", 400, 400],
      ["onlyAB", 400, 170],
      ["onlyAC", 320, 300],
      ["onlyBC", 480, 300],
      ["all", 400, 250],
    ];
    for (const [key, x, y] of spots) {
      const items = model.regions[key] || [];
      svg.append(text(x, y, String(model.counts ? model.countValues[key] : items.length), { size: 20, family }));
    }
    svg.append(text(330, 70, names[0] || "", { size: 16, family }));
    svg.append(text(470, 70, names[1] || "", { size: 16, family }));
    svg.append(text(400, 470, names[2] || "", { size: 16, family }));
  } else {
    svg.append(el("circle", { class: "venn-circle", cx: 310, cy: 250, r: 140, fill: model.colors[0], "fill-opacity": 0.35, stroke: model.colors[0], "stroke-width": 2 }));
    svg.append(el("circle", { class: "venn-circle", cx: 490, cy: 250, r: 140, fill: model.colors[1], "fill-opacity": 0.35, stroke: model.colors[1], "stroke-width": 2 }));
    const onlyA = model.counts ? model.countValues.onlyA : (model.regions.onlyA || []).length;
    const both = model.counts ? model.countValues.both : (model.regions.both || []).length;
    const onlyB = model.counts ? model.countValues.onlyB : (model.regions.onlyB || []).length;
    svg.append(text(250, 250, String(onlyA), { size: 22, family }));
    svg.append(text(400, 250, String(both), { size: 22, family }));
    svg.append(text(550, 250, String(onlyB), { size: 22, family }));
    svg.append(text(250, 90, names[0] || "", { size: 16, family }));
    svg.append(text(550, 90, names[1] || "", { size: 16, family }));
  }
  return svg;
}

export function drawWordCloud(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const probe = text(0, 0, " ", { family: model.fontFamily, size: 16 });
  probe.setAttribute("visibility", "hidden");
  svg.append(probe);
  const measure = (word, size, rotate) => {
    const px = size * textScale;
    probe.setAttribute("font-size", String(px));
    probe.textContent = word;
    const box = probe.getBBox();
    const w = Math.max(box.width, 1);
    const h = Math.max(box.height, px * 0.7);
    return rotate ? { w: h, h: w } : { w, h };
  };
  const pxPerUser = Math.max(chartCssWidth(host), 1) / DRAW_W;
  const visualPerUnit = textScale * pxPerUser;
  const floorPx = 12.5;
  const minUser = floorPx / Math.max(pxPerUser, 0.01);
  const maxUser = Math.max(minUser, Math.min(72 * textScale, DRAW_W * 0.1));
  let minSize = Math.max(14, minUser / Math.max(textScale, 0.01));
  let maxSize = Math.max(minSize, maxUser / Math.max(textScale, 0.01));
  if (minSize * visualPerUnit < floorPx) minSize = floorPx / Math.max(visualPerUnit, 0.01);
  maxSize = Math.max(minSize, maxSize);
  const minScale = Math.min(1, floorPx / Math.max(minSize * visualPerUnit, 0.01));
  const layout = layoutWords(model.words, {
    width: DRAW_W,
    height: DRAW_H,
    vertical: !!model.vertical,
    maxWords: model.maxWords,
    minSize,
    maxSize,
    minScale,
    measure,
    gap: 5,
    padding: 12,
  });
  probe.remove();
  layout.placed.forEach((word, index) => {
    const node = text(0, 0, word.text, {
      family: model.fontFamily,
      size: roundDigits(word.fontSize, 2),
      fill: model.colors[index % model.colors.length],
      anchor: "middle",
      baseline: "central",
    });
    node.setAttribute("class", "cloud-word");
    svg.append(node);
    const box = node.getBBox();
    const lx = box.x + box.width / 2;
    const ly = box.y + box.height / 2;
    node.setAttribute("transform", `translate(${word.cx} ${word.cy}) rotate(${word.rotate}) translate(${-lx} ${-ly})`);
  });
  return { shown: layout.shown, total: layout.total };
}
