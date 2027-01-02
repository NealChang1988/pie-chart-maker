/**
 * SVG drawings for Batch 1 tools. Presentation attributes keep exports standalone.
 */

import { FONT_STACKS, paletteColor, textOn } from "./palettes.js";
import { formatGaugeNumber } from "../core/gauge.js";

const NS = "http://www.w3.org/2000/svg";
let textScale = 1;

function readableScale(host, width) {
  const fromData = Number(host?.dataset?.cssWidth);
  const css = fromData > 0 ? fromData : (host?.clientWidth || host?.parentElement?.clientWidth || width);
  const scale = Math.max(css, 1) / width;
  return Math.max(1, 13 / (12 * scale));
}

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) {
    if (value != null) node.setAttribute(key, String(value));
  }
  return node;
}

function fontOf(settings) {
  return FONT_STACKS[settings?.font] || FONT_STACKS.sans;
}

function wrapText(value, maxChars) {
  const text = String(value ?? "");
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) current = next;
    else {
      if (current) lines.push(current);
      if (word.length > maxChars) {
        for (let i = 0; i < word.length; i += maxChars) lines.push(word.slice(i, i + maxChars));
        current = "";
      } else current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

function addText(svg, x, y, value, opts = {}) {
  const node = el("text", {
    x, y,
    fill: opts.fill || "#1B1A17",
    "font-size": (opts.size || 14) * textScale,
    "font-family": opts.family,
    "text-anchor": opts.anchor || "middle",
    "dominant-baseline": opts.baseline || "middle",
    transform: opts.transform || null,
  });
  const lines = Array.isArray(value) ? value : [String(value ?? "")];
  if (lines.length === 1) node.textContent = lines[0];
  else {
    lines.forEach((line, index) => {
      const tspan = el("tspan", { x, dy: index === 0 ? 0 : (opts.lineHeight || 16) });
      tspan.textContent = line;
      node.append(tspan);
    });
  }
  svg.append(node);
  return node;
}

function startSvg(host, model, width, height) {
  textScale = 1;
  void readableScale;
  const svg = el("svg", {
    xmlns: NS,
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    class: "chart-svg",
    role: "img",
    "aria-label": model.aria || model.title || "Chart",
    "data-draw-w": width,
    "data-draw-h": height,
  });
  const title = el("title");
  title.textContent = model.title || "Chart";
  svg.append(title);
  if (model.background !== "transparent") {
    svg.append(el("rect", { class: "chart-bg", x: 0, y: 0, width, height, fill: "#ffffff" }));
  }
  host.replaceChildren(svg);
  host.classList.toggle("is-transparent", model.background === "transparent");
  return svg;
}

function heading(svg, model, width) {
  const family = fontOf(model.settings);
  if (!model.title) return 56;
  const maxChars = Math.max(12, Math.floor((width - 48) / (12 * textScale)));
  const lines = wrapText(model.title, maxChars);
  const y = 22 * textScale + 16;
  const node = addText(svg, width / 2, y, lines, { size: 22, family, lineHeight: 24 * textScale });
  node.setAttribute("class", "chart-title");
  let used = node;
  const first = node.getBBox();
  if (first.x < 8 || first.x + first.width > width - 8) {
    node.remove();
    const tighter = wrapText(model.title, Math.max(8, Math.floor(maxChars * 0.7)));
    used = addText(svg, width / 2, y, tighter, { size: 18, family, lineHeight: 20 * textScale });
    used.setAttribute("class", "chart-title");
  }
  const box = used.getBBox();
  return Math.max(72, box.y + box.height + 18);
}

export function drawPareto(host, model) {
  const bars = model.bars || [];
  const width = Math.max(800, 140 + bars.length * 80);
  const height = 580;
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const plot = { l: 88, t: head + 28, r: width - 100, b: height - 130 };
  const maxVal = Math.max(1, ...bars.map((bar) => bar.value));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.r, y1: plot.t, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  addText(svg, plot.l, plot.t - 14, "Value", { size: 13, family, anchor: "start" });
  addText(svg, plot.r, plot.t - 14, "Cumulative %", { size: 13, family, anchor: "end" });
  for (let p = 0; p <= 100; p += 20) {
    const y = plot.b - ((plot.b - plot.t) * p) / 100;
    addText(svg, plot.r + 8, y, `${p}%`, { size: 12, family, anchor: "start" });
  }
  const band = (plot.r - plot.l) / Math.max(bars.length, 1);
  const points = [];
  bars.forEach((bar, index) => {
    const cx = plot.l + band * index + band / 2;
    const h = ((plot.b - plot.t) * bar.value) / maxVal;
    const color = paletteColor(model.settings.palette, index);
    svg.append(el("rect", {
      class: "pareto-bar",
      x: cx - band * 0.32,
      y: plot.b - h,
      width: band * 0.64,
      height: Math.max(h, bar.value === 0 ? 0 : 1),
      fill: color,
    }));
    addText(svg, cx, plot.b - h - 12, String(bar.value), { size: 12, family });
    const label = wrapText(bar.other ? "Other" : bar.name, model.settings.rotateLabels ? 18 : 12);
    if (model.settings.rotateLabels) {
      addText(svg, cx, plot.b + 18, label, {
        size: 12, family, anchor: "end",
        transform: `rotate(-40 ${cx} ${plot.b + 18})`,
      });
    } else {
      addText(svg, cx, plot.b + 20, label, { size: 12, family, lineHeight: 14 });
    }
    const cy = plot.b - ((plot.b - plot.t) * bar.cumulative) / 100;
    points.push([cx, cy]);
    const barTop = plot.b - h;
    const onBar = cy >= barTop - 2;
    const labelX = onBar ? cx + band * 0.36 : cx + 10;
    const labelY = onBar ? barTop + 16 : cy - 28;
    const pct = addText(svg, Math.min(labelX, plot.r - 32), Math.max(plot.t + 12, labelY), `${Math.round(bar.cumulative)}%`, { size: 12, family, fill: "#9A4F22", anchor: "start" });
    const box = pct.getBBox();
    const halo = el("rect", { x: box.x - 2, y: box.y - 1, width: box.width + 4, height: box.height + 2, fill: "#ffffff" });
    svg.insertBefore(halo, pct);
  });
  if (points.length) {
    svg.append(el("polyline", {
      class: "pareto-line",
      fill: "none",
      stroke: "#9A4F22",
      "stroke-width": 2.5,
      points: points.map(([x, y]) => `${x},${y}`).join(" "),
    }));
    for (const [x, y] of points) svg.append(el("circle", { cx: x, cy: y, r: 4, fill: "#9A4F22" }));
  }
  if (model.settings.show80 !== false) {
    const y = plot.b - ((plot.b - plot.t) * 80) / 100;
    svg.append(el("line", {
      class: "pareto-80",
      x1: plot.l, y1: y, x2: plot.r, y2: y,
      stroke: "#1F4E5F", "stroke-width": 1.5, "stroke-dasharray": "6 4",
    }));
    addText(svg, plot.r - 8, y - 10, "80%", { size: 12, family, anchor: "end", fill: "#1F4E5F" });
  }
  if (model.settings.legend !== false) {
    addText(svg, width / 2, height - 36, wrapText("Bars show values. The line shows cumulative percent.", 36), { size: 13, family, lineHeight: 16 });
  }
}

export function drawTChart(host, model) {
  const left = model.left || [];
  const right = model.right || [];
  const rows = Math.max(left.length, right.length, 1);
  const width = 800;
  const rowH = 44;
  const svg = startSvg(host, model, width, 160 + rows * rowH + 40);
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 12;
  svg.setAttribute("height", String(top + 56 + rows * rowH + 24));
  svg.setAttribute("viewBox", `0 0 ${width} ${top + 56 + rows * rowH + 24}`);
  svg.setAttribute("data-draw-h", String(top + 56 + rows * rowH + 24));
  const bg = svg.querySelector(".chart-bg");
  if (bg) bg.setAttribute("height", String(top + 56 + rows * rowH + 24));
  const mid = width / 2;
  svg.append(el("line", { class: "t-top", x1: 40, y1: top, x2: width - 40, y2: top, stroke: "#1F4E5F", "stroke-width": 3 }));
  svg.append(el("line", { class: "t-mid", x1: mid, y1: top, x2: mid, y2: top + 40 + rows * rowH, stroke: "#1F4E5F", "stroke-width": 3 }));
  if (model.settings.lineStyle === "grid") {
    svg.append(el("rect", {
      x: 40, y: top, width: width - 80, height: 40 + rows * rowH,
      fill: "none", stroke: "#1F4E5F", "stroke-width": 2,
    }));
    for (let i = 0; i <= rows; i++) {
      const y = top + 40 + i * rowH;
      svg.append(el("line", { x1: 40, y1: y, x2: width - 40, y2: y, stroke: "#C8C2B6", "stroke-width": 1 }));
    }
  }
  const anchor = model.settings.align === "center" ? "middle" : "start";
  const leftX = model.settings.align === "center" ? width * 0.25 : 56;
  const rightX = model.settings.align === "center" ? width * 0.75 : mid + 16;
  addText(svg, leftX, top + 24, model.leftHeader || "Left", { size: 16, family, anchor, fill: "#1F4E5F" });
  addText(svg, rightX, top + 24, model.rightHeader || "Right", { size: 16, family, anchor, fill: "#1F4E5F" });
  for (let i = 0; i < rows; i++) {
    const y = top + 56 + i * rowH;
    if (left[i]) addText(svg, leftX, y, wrapText(left[i], 28), { size: 14, family, anchor, lineHeight: 16 });
    if (right[i]) addText(svg, rightX, y, wrapText(right[i], 24), { size: 14, family, anchor, lineHeight: 16 });
  }
}

export function drawRaci(host, model) {
  const roles = model.visibleRoles || [];
  const rows = model.rows || [];
  const colW = 120;
  const width = Math.max(800, 240 + roles.length * colW);
  const rowHeights = rows.map((row) => Math.max(52, 20 + wrapText(row.task || "—", 20).length * 16));
  const bodyH = rowHeights.reduce((sum, value) => sum + value, 0);
  const height = 180 + bodyH + (model.settings.legend !== false ? 80 : 24);
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 8;
  addText(svg, 24, top + 18, "Task", { size: 14, family, anchor: "start", fill: "#1F4E5F" });
  roles.forEach((role, index) => {
    addText(svg, 210 + index * colW + colW / 2, top + 18, wrapText(role.name, 12), { size: 13, family, lineHeight: 14 });
  });
  let cursor = top + 44;
  rows.forEach((row, r) => {
    const rowH = rowHeights[r];
    const y = cursor + rowH / 2;
    if (row.flag) {
      svg.append(el("rect", {
        class: "raci-flag",
        x: 12, y: cursor, width: width - 24, height: rowH - 4,
        fill: "#fff6f7", stroke: "#8E1B2C", "stroke-width": 2,
      }));
    }
    addText(svg, 24, y, wrapText(row.task || "—", 20), { size: 13, family, anchor: "start", lineHeight: 16 });
    roles.forEach((role, c) => {
      const cell = row.cells[role.index];
      const label = cell?.value || "";
      addText(svg, 210 + c * colW + colW / 2, y, label, { size: 16, family, fill: "#1B1A17" });
    });
    if (row.flag) addText(svg, width - 20, y, row.flag, { size: 12, family, anchor: "end", fill: "#8E1B2C" });
    cursor += rowH;
  });
  if (model.settings.legend !== false) {
    addText(svg, width / 2, height - 40, wrapText("R = Responsible. A = Accountable. C = Consulted. I = Informed. A/R = both A and R.", 42), {
      size: 13, family, lineHeight: 16,
    });
  }
}

export function drawComparison(host, model) {
  const items = model.items || [];
  const rows = model.rows || [];
  const colW = 150;
  const width = Math.max(800, 220 + items.length * colW);
  const rowHeights = rows.map((row) => {
    const lines = Math.max(
      wrapText(row.feature || "—", 16).length,
      ...row.display.map((cell) => wrapText(cell, 14).length),
    );
    return Math.max(52, 18 + lines * 16);
  });
  const bodyH = rowHeights.reduce((sum, value) => sum + value, 0);
  const height = 160 + bodyH + 24;
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 8;
  addText(svg, 24, top + 16, "Feature", { size: 14, family, anchor: "start", fill: "#1F4E5F" });
  items.forEach((item, index) => {
    addText(svg, 200 + index * colW + colW / 2, top + 16, wrapText(item, 14), { size: 14, family, lineHeight: 15 });
  });
  let cursor = top + 40;
  rows.forEach((row, r) => {
    const rowH = rowHeights[r];
    const y = cursor + rowH / 2;
    const highlight = (model.settings.highlightDiff && row.differs) || (model.highlights || []).includes(r);
    if (highlight) {
      svg.append(el("rect", {
        class: "compare-diff",
        x: 12, y: cursor, width: width - 24, height: rowH - 6,
        fill: "#F7F5F1", stroke: "#9A4F22", "stroke-width": 2,
      }));
    }
    addText(svg, 24, y, wrapText(row.feature || "—", 16), { size: 13, family, anchor: "start", lineHeight: 16 });
    row.display.forEach((cell, c) => {
      addText(svg, 200 + c * colW + colW / 2, y, wrapText(cell, 14), { size: 13, family, lineHeight: 16 });
    });
    if (highlight) addText(svg, width - 18, y, "Differs", { size: 12, family, anchor: "end", fill: "#9A4F22" });
    cursor += rowH;
  });
}

export function drawGauge(host, model) {
  const width = 800;
  const height = 560;
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const cx = 400;
  const cy = (model.sweep === 270 ? 300 : 340) + Math.max(0, head - 72);
  const r = 160;
  const sweep = model.sweep === 270 ? 270 : 180;
  const start = sweep === 180 ? Math.PI : Math.PI * 0.75;
  function polar(angleDegFromStart, radius) {
    const rad = start - (angleDegFromStart * Math.PI) / 180;
    return [cx + radius * Math.cos(rad), cy - radius * Math.sin(rad)];
  }
  if (model.bandsOn && model.bands?.length) {
    model.bands.forEach((band) => {
      const a0 = ((band.from - model.min) / (model.max - model.min)) * sweep;
      const a1 = ((band.to - model.min) / (model.max - model.min)) * sweep;
      const [x0, y0] = polar(a0, r);
      const [x1, y1] = polar(a1, r);
      const large = a1 - a0 > 180 ? 1 : 0;
      svg.append(el("path", {
        class: "gauge-band",
        d: `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`,
        fill: "none",
        stroke: band.color || "#1F4E5F",
        "stroke-width": 22,
      }));
    });
  } else {
    const [x0, y0] = polar(0, r);
    const [x1, y1] = polar(sweep, r);
    svg.append(el("path", {
      d: `M ${x0} ${y0} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${x1} ${y1}`,
      fill: "none", stroke: "#1F4E5F", "stroke-width": 22,
    }));
  }
  const angle = model.angle == null ? 0 : model.angle;
  const [nx, ny] = polar(angle, r - 28);
  svg.append(el("line", { class: "gauge-needle", x1: cx, y1: cy, x2: nx, y2: ny, stroke: "#9A4F22", "stroke-width": 4 }));
  svg.append(el("circle", { cx, cy, r: 8, fill: "#1F4E5F" }));
  if (model.targetAngle != null) {
    const [tx, ty] = polar(model.targetAngle, r + 8);
    const [tx2, ty2] = polar(model.targetAngle, r - 18);
    svg.append(el("line", { class: "gauge-target", x1: tx, y1: ty, x2: tx2, y2: ty2, stroke: "#1B1A17", "stroke-width": 3 }));
    addText(svg, tx, ty - 12, "Target", { size: 12, family });
  }
  const shown = `${formatGaugeNumber(model.value, model.decimals)}${model.unit ? ` ${model.unit}` : ""}`;
  addText(svg, cx, cy + 56, shown, { size: 28, family });
  addText(svg, polar(0, r)[0] - 8, polar(0, r)[1] + 28, formatGaugeNumber(model.min, model.decimals), { size: 13, family });
  addText(svg, polar(sweep, r)[0] + 8, polar(sweep, r)[1] + 28, formatGaugeNumber(model.max, model.decimals), { size: 13, family });
  if (model.status) addText(svg, cx, cy + 88, model.status, { size: 16, family, fill: "#8E1B2C" });
  if (model.settings.legend !== false && model.bandsOn) {
    model.bands.forEach((band, index) => {
      const x = 40 + (index % 3) * 250;
      const y = height - 56 + Math.floor(index / 3) * 22;
      svg.append(el("rect", { x, y: y - 8, width: 16, height: 16, fill: band.color || "#1F4E5F" }));
      addText(svg, x + 22, y, `${band.label} (${band.from}–${band.to})`, { size: 12, family, anchor: "start" });
    });
  }
}

export function drawRunChart(host, model) {
  const points = model.points || [];
  const width = Math.max(860, 160 + points.length * 78);
  const height = 560;
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const plot = { l: 78, t: head + 28, r: width - 120, b: height - 120 };
  const values = points.filter((point) => !point.missing).map((point) => point.value);
  const min = Math.min(0, ...values, model.overall ?? 0);
  const max = Math.max(1, ...values, model.overall ?? 1);
  const span = max - min || 1;
  const xOf = (index) => plot.l + ((plot.r - plot.l) * index) / Math.max(points.length - 1, 1);
  const yOf = (value) => plot.b - ((value - min) / span) * (plot.b - plot.t);
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  function drawCenter(from, to, center, label) {
    if (!Number.isFinite(center)) return;
    const y = yOf(center);
    svg.append(el("line", {
      class: "run-center",
      x1: xOf(from), y1: y, x2: xOf(to), y2: y,
      stroke: "#1F4E5F", "stroke-width": 1.5, "stroke-dasharray": "6 4",
    }));
    addText(svg, Math.min(xOf(to) + 6, width - 16), y - 12, `${label} ${center}`, { size: 12, family, anchor: "end", fill: "#1F4E5F" });
  }
  if (model.centerMode !== "off") {
    if (model.splitAt) {
      drawCenter(0, model.splitAt - 1, model.firstCenter, model.centerMode);
      drawCenter(model.splitAt, points.length - 1, model.secondCenter, model.centerMode);
    } else drawCenter(0, points.length - 1, model.overall, model.centerMode);
  }
  let segment = [];
  const flush = () => {
    if (segment.length > 1) {
      svg.append(el("polyline", {
        class: "run-line",
        fill: "none",
        stroke: "#9A4F22",
        "stroke-width": 2.5,
        points: segment.map(([x, y]) => `${x},${y}`).join(" "),
      }));
    }
    segment = [];
  };
  points.forEach((point, index) => {
    const x = xOf(index);
    addText(svg, x, plot.b + 24, wrapText(point.period, 8), { size: 12, family, lineHeight: 14 });
    if (point.missing) {
      flush();
      return;
    }
    const y = yOf(point.value);
    segment.push([x, y]);
    svg.append(el("circle", { class: "run-point", cx: x, cy: y, r: 5, fill: "#9A4F22" }));
    if (model.settings.showValues) addText(svg, x, y - 12, String(point.value), { size: 12, family });
    if (model.settings.showNotes !== false && point.note) {
      addText(svg, x, y + 18, wrapText(point.note, 12), { size: 12, family, fill: "#1F4E5F", lineHeight: 13 });
    }
  });
  flush();
  if (model.unit) addText(svg, plot.l, plot.t - 14, model.unit, { size: 13, family, anchor: "start" });
}

function layoutOrg(roots, orientation, collapsed) {
  const nodes = [];
  const gapX = orientation === "lr" ? 200 : 168;
  const gapY = orientation === "lr" ? 92 : 128;
  let cursor = 0;
  function walk(node, depth) {
    const hidden = collapsed.has(node.id);
    const kids = hidden ? [] : node.children || [];
    if (!kids.length) {
      const pos = cursor;
      cursor += 1;
      const x = orientation === "lr" ? 80 + depth * gapX : 80 + pos * gapX;
      const y = orientation === "lr" ? 80 + pos * gapY : 90 + depth * gapY;
      nodes.push({ ...node, x, y, hiddenKids: hidden && (node.children || []).length > 0 });
      return { min: pos, max: pos, x, y };
    }
    const placed = kids.map((child) => walk(child, depth + 1));
    const min = placed[0].min;
    const max = placed[placed.length - 1].max;
    const mid = (min + max) / 2;
    const x = orientation === "lr" ? 80 + depth * gapX : 80 + mid * gapX;
    const y = orientation === "lr" ? 80 + mid * gapY : 90 + depth * gapY;
    nodes.push({ ...node, x, y, hiddenKids: false });
    return { min, max, x, y };
  }
  roots.forEach((root) => {
    walk(root, 0);
    cursor += 0.4;
  });
  return nodes;
}

export function drawOrgChart(host, model) {
  const collapsed = new Set(model.collapsed || []);
  const placed = layoutOrg(model.roots || [], model.settings.orientation === "lr" ? "lr" : "tb", collapsed);
  const maxX = Math.max(800, ...placed.map((node) => node.x + 168));
  const legendH = 56;
  const maxY = Math.max(520, ...placed.map((node) => node.y + 110)) + legendH;
  const svg = startSvg(host, model, maxX, maxY);
  const family = fontOf(model.settings);
  heading(svg, model, maxX);
  const byId = new Map(placed.map((node) => [node.id, node]));
  for (const node of placed) {
    if (!node.reportsTo) continue;
    const parent = byId.get(node.reportsTo);
    if (!parent) continue;
    svg.append(el("line", {
      class: "org-link",
      x1: parent.x + 70, y1: parent.y + 64, x2: node.x + 70, y2: node.y,
      stroke: "#1F4E5F", "stroke-width": 1.5,
    }));
  }
  placed.forEach((node, index) => {
    const color = node.department ? paletteColor(model.settings.palette, Math.abs(hash(node.department))) : paletteColor(model.settings.palette, index);
    svg.append(el("rect", {
      class: "org-node",
      x: node.x, y: node.y, width: 140, height: 64, rx: 8,
      fill: color, stroke: "#1B1A17", "stroke-width": 1,
    }));
    addText(svg, node.x + 70, node.y + 24, wrapText(node.name, 16), { size: 13, family, fill: textOn(color), lineHeight: 15 });
    addText(svg, node.x + 70, node.y + 48, `ID ${node.id}`, { size: 12, family, fill: textOn(color) });
    if (node.hiddenKids) addText(svg, node.x + 70, node.y + 80, "Collapsed", { size: 12, family, fill: "#9A4F22" });
  });
  if (model.settings.legend !== false) {
    const departments = [...new Set(placed.map((node) => node.department).filter(Boolean))];
    departments.forEach((name, index) => {
      const x = 24 + (index % 4) * 180;
      const y = maxY - 28 + Math.floor(index / 4) * 18;
      addText(svg, x, y, name, { size: 12, family, anchor: "start" });
    });
  }
}

function hash(text) {
  let n = 0;
  for (const ch of String(text)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

export function drawSipoc(host, model) {
  const names = ["Suppliers", "Inputs", "Process", "Outputs", "Customers"];
  const width = 1280;
  const colW = 220;
  const gap = 28;
  const items = names.map((name) => (name === "Process" ? model.process : model.columns?.[name]) || []);
  const wrapped = items.map((list) => list.map((item) => wrapText(item, 22)));
  const itemHeights = wrapped.map((list) => list.map((lines) => Math.max(36, 12 + lines.length * 16)));
  const colBody = itemHeights.map((heights) => heights.reduce((sum, value) => sum + value, 0) || 36);
  const startY = (model.start || model.end ? 48 : 0);
  const defH = model.showDefinitions ? 56 : 8;
  const bodyH = Math.max(...colBody, 36);
  const height = 120 + startY + 36 + defH + bodyH + 28;
  const svg = startSvg(host, model, width, height);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const colTop = head + startY;
  if (model.start || model.end) {
    addText(svg, width / 2, head + 8, wrapText(`${model.start ? `Start: ${model.start}` : ""}${model.start && model.end ? "   " : ""}${model.end ? `End: ${model.end}` : ""}`, 56), { size: 13, family, lineHeight: 16 });
  }
  names.forEach((name, index) => {
    const x = 24 + index * (colW + gap);
    svg.append(el("rect", {
      class: "sipoc-col",
      x, y: colTop, width: colW, height: height - colTop - 16, rx: 8,
      fill: "#F7F5F1", stroke: "#1F4E5F", "stroke-width": 1.5,
    }));
    addText(svg, x + colW / 2, colTop + 22, name, { size: 16, family, fill: "#1F4E5F" });
    if (model.showDefinitions) {
      addText(svg, x + colW / 2, colTop + 46, wrapText(model.definitions?.[name] || "", 24), { size: 12, family, lineHeight: 14 });
    }
    const list = wrapped[index];
    let y = colTop + 36 + defH;
    if (!list.length) addText(svg, x + colW / 2, y + 12, "Add items", { size: 13, family, fill: "#9A4F22" });
    list.forEach((lines, i) => {
      addText(svg, x + 14, y + 14, lines, { size: 13, family, anchor: "start", lineHeight: 16 });
      y += itemHeights[index][i];
    });
    if (model.showArrows && index < names.length - 1) {
      const ax = x + colW + 6;
      const ay = colTop + 80;
      svg.append(el("polygon", {
        class: "sipoc-arrow",
        points: `${ax},${ay} ${ax + 16},${ay + 8} ${ax},${ay + 16}`,
        fill: "#9A4F22",
      }));
    }
  });
}

export function drawBatch1(tool, host, model) {
  if (tool === "pareto") return drawPareto(host, model);
  if (tool === "tchart") return drawTChart(host, model);
  if (tool === "raci") return drawRaci(host, model);
  if (tool === "comparison") return drawComparison(host, model);
  if (tool === "gauge") return drawGauge(host, model);
  if (tool === "runchart") return drawRunChart(host, model);
  if (tool === "orgchart") return drawOrgChart(host, model);
  return drawSipoc(host, model);
}
