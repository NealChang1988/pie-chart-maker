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

function fitChars(maxChars) {
  return Math.max(4, Math.floor(maxChars / Math.max(textScale, 1)));
}

function fontPx(size) {
  return size * textScale;
}

function linePx(size) {
  return Math.ceil(fontPx(size) * 1.35);
}

function charsForWidth(widthPx, size) {
  return Math.max(4, Math.floor(widthPx / (fontPx(size) * 0.66)));
}

function wrapWidth(value, widthPx, size, factor = 0.66) {
  const chars = Math.max(4, Math.floor(widthPx / (fontPx(size) * factor)));
  return wrapText(value, chars);
}

function blockHeight(lines, size) {
  const count = Array.isArray(lines) ? Math.max(1, lines.length) : 1;
  return fontPx(size) + (count - 1) * linePx(size);
}

function measureText(svg, value, size, family) {
  const node = addText(svg, -4000, -4000, value, { size, family, anchor: "start" });
  const width = node.getBBox().width;
  node.remove();
  return width;
}

function wrapMeasured(svg, value, maxWidth, size, family) {
  const words = String(value ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let current = [];
  for (const word of words) {
    const next = [...current, word];
    if (current.length && (next.length > 4 || measureText(svg, next.join(" "), size, family) > maxWidth)) {
      lines.push(current);
      current = [word];
    } else current = next;
  }
  if (current.length) lines.push(current);
  const fits = (parts) => parts.length >= 2 && parts.length <= 4 && measureText(svg, parts.join(" "), size, family) <= maxWidth;
  let guard = 0;
  let changed = true;
  while (changed && guard < 16) {
    changed = false;
    guard += 1;
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].length !== 1) continue;
      const prev = lines[index - 1];
      const next = lines[index + 1];
      if (prev && prev.length >= 3 && fits([prev[prev.length - 1], ...lines[index]])) {
        lines[index] = [prev.pop(), ...lines[index]];
        changed = true;
      } else if (next && fits([...lines[index], next[0]])) {
        lines[index] = [...lines[index], next.shift()];
        if (!next.length) lines.splice(index + 1, 1);
        changed = true;
      }
    }
  }
  return lines.filter((line) => line.length).map((line) => line.join(" "));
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
      current = word;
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
      const tspan = el("tspan", { x, dy: index === 0 ? 0 : (opts.lineHeight || linePx(opts.size || 14)) });
      tspan.textContent = index < lines.length - 1 ? `${line} ` : line;
      node.append(tspan);
    });
  }
  svg.append(node);
  return node;
}

function startSvg(host, model, width, height) {
  textScale = readableScale(host, width);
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
  const y = 22 * textScale + 16;
  const node = addText(svg, width / 2, y, model.title, { size: 22, family, lineHeight: 24 * textScale });
  node.setAttribute("class", "chart-title");
  let used = node;
  const first = node.getBBox();
  if (first.x < 8 || first.x + first.width > width - 8) {
    node.remove();
    const lines = wrapText(model.title, charsForWidth(width - 48, 18));
    used = addText(svg, width / 2, y, lines, { size: 18, family, lineHeight: 20 * textScale });
    used.setAttribute("class", "chart-title");
  }
  const box = used.getBBox();
  return Math.max(72, box.y + box.height + 18);
}

export function drawPareto(host, model) {
  const bars = model.bars || [];
  const width = Math.max(800, 140 + bars.length * 96);
  const svg = startSvg(host, model, width, 640);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const labelLines = bars.map((bar) => wrapWidth(bar.other ? "Other" : bar.name, 110, 12));
  const rotate = !!model.settings.rotateLabels;
  const longest = Math.max(1, ...labelLines.map((lines) => Math.max(...lines.map((line) => line.length))));
  const labelH = rotate
    ? Math.ceil(longest * fontPx(12) * 0.66 * 0.7) + 36
    : Math.max(1, ...labelLines.map((lines) => lines.length)) * linePx(12);
  const captionLines = wrapWidth("Bars show values. The line shows cumulative percent.", width - 48, 13);
  const captionH = model.settings.legend === false ? 16 : blockHeight(captionLines, 13) + 28;
  const height = head + 540 + labelH + captionH + (rotate ? 28 : 0);
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-h", String(height));
  const paretoBg = svg.querySelector(".chart-bg");
  if (paretoBg) paretoBg.setAttribute("height", String(height));
  const axisBand = linePx(13) + linePx(12) + 28;
  const plot = { l: 96, t: head + axisBand, r: width - 128, b: height - captionH - 24 - labelH };
  const maxVal = Math.max(1, ...bars.map((bar) => bar.value));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.r, y1: plot.t, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  addText(svg, plot.l, head + 8 + fontPx(13) / 2, "Value", { size: 13, family, anchor: "start" });
  addText(svg, plot.r, head + 8 + fontPx(13) / 2, "Cumulative %", { size: 13, family, anchor: "end" });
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
    const valueY = Math.max(head + linePx(13) + linePx(12), plot.b - h - linePx(12) / 2 - 4);
    addText(svg, cx, valueY, String(bar.value), { size: 12, family });
    const label = labelLines[index];
    if (rotate) {
      addText(svg, cx, plot.b + 18, label.join(" "), {
        size: 12, family, anchor: "end",
        transform: `rotate(-40 ${cx} ${plot.b + 18})`,
        lineHeight: linePx(12),
      });
    } else {
      addText(svg, cx, plot.b + 18 + fontPx(12) / 2, label, { size: 12, family, lineHeight: linePx(12) });
    }
    const cy = plot.b - ((plot.b - plot.t) * bar.cumulative) / 100;
    points.push([cx, cy]);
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
  bars.forEach((bar, index) => {
    const [cx, cy] = points[index];
    const pctText = `${Math.round(bar.cumulative)}%`;
    const labelX = Math.min(cx + 14, plot.r - 8 - pctText.length * fontPx(12) * 0.66);
    let labelY = cy - linePx(12) - 10;
    if (labelY < plot.t + linePx(12)) labelY = cy + linePx(12) + 12;
    const pct = addText(svg, labelX, labelY, pctText, { size: 12, family, fill: "#9A4F22", anchor: "start" });
    pct.dataset.paretoPct = "1";
    const placeHalo = () => {
      const box = pct.getBBox();
      const halo = el("rect", {
        class: "pareto-pct-halo",
        x: box.x - 3,
        y: box.y - 2,
        width: box.width + 6,
        height: box.height + 4,
        fill: "#ffffff",
      });
      svg.insertBefore(halo, pct);
      return halo;
    };
    let halo = placeHalo();
    const hitsLine = () => {
      const box = pct.getBBox();
      return points.some(([x, y], pointIndex) => {
        if (!pointIndex) return false;
        const [x0, y0] = points[pointIndex - 1];
        const steps = 8;
        for (let step = 0; step <= steps; step += 1) {
          const t = step / steps;
          const px = x0 + (x - x0) * t;
          const py = y0 + (y - y0) * t;
          if (px >= box.x - 2 && px <= box.x + box.width + 2 && py >= box.y - 2 && py <= box.y + box.height + 2) return true;
        }
        return false;
      });
    };
    let guard = 0;
    while (hitsLine() && guard < 8) {
      const nextY = Number(pct.getAttribute("y")) - (linePx(12) + 4);
      pct.setAttribute("y", String(Math.max(plot.t + linePx(12), nextY)));
      halo.remove();
      halo = placeHalo();
      guard += 1;
    }
  });
  if (model.settings.show80 !== false) {
    const y = plot.b - ((plot.b - plot.t) * 80) / 100;
    svg.append(el("line", {
      class: "pareto-80",
      x1: plot.l, y1: y, x2: plot.r, y2: y,
      stroke: "#1F4E5F", "stroke-width": 1.5, "stroke-dasharray": "6 4",
    }));
    const mark = addText(svg, plot.r - 10, y + linePx(12) + 8, "80%", { size: 12, family, anchor: "end", fill: "#1F4E5F" });
    const markBox = mark.getBBox();
    const badge = el("rect", {
      class: "pareto-80-badge",
      x: markBox.x - 4,
      y: markBox.y - 2,
      width: markBox.width + 8,
      height: markBox.height + 4,
      fill: "#ffffff",
      stroke: "#1F4E5F",
      "stroke-width": 1,
    });
    svg.insertBefore(badge, mark);
  }
  const pctNodes = [...svg.querySelectorAll("text")].filter((node) => node.dataset.paretoPct === "1");
  pctNodes.forEach((node, index) => {
    if (!index) return;
    const prev = pctNodes[index - 1].getBBox();
    const box = node.getBBox();
    const overlapX = Math.min(prev.x + prev.width, box.x + box.width) - Math.max(prev.x, box.x);
    const overlapY = Math.min(prev.y + prev.height, box.y + box.height) - Math.max(prev.y, box.y);
    if (overlapX > 0 && overlapY > 0) {
      const shift = overlapY + 6;
      node.setAttribute("y", String(Number(node.getAttribute("y")) - shift));
      const halo = node.previousSibling;
      if (halo && halo.tagName === "rect") halo.setAttribute("y", String(Number(halo.getAttribute("y")) - shift));
    }
  });
  if (model.settings.legend !== false) {
    addText(svg, width / 2, height - captionH + fontPx(13) / 2 + 6, captionLines, { size: 13, family, lineHeight: linePx(13) });
  }
}

export function drawTChart(host, model) {
  const left = model.left || [];
  const right = model.right || [];
  const rows = Math.max(left.length, right.length, 1);
  const width = 800;
  const svg = startSvg(host, model, width, 220);
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 12;
  const leftLines = Array.from({ length: rows }, (_, i) => wrapWidth(left[i] || "", 300, 14));
  const rightLines = Array.from({ length: rows }, (_, i) => wrapWidth(right[i] || "", 300, 14));
  const lineH = linePx(14);
  const rowHeights = Array.from({ length: rows }, (_, i) => Math.max(lineH + 16, 20 + Math.max(left[i] ? leftLines[i].length : 1, right[i] ? rightLines[i].length : 1) * lineH));
  const bodyH = rowHeights.reduce((sum, value) => sum + value, 0);
  const headerH = linePx(16) + 16;
  const height = top + headerH + bodyH + 24;
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-h", String(height));
  const bg = svg.querySelector(".chart-bg");
  if (bg) bg.setAttribute("height", String(height));
  const mid = width / 2;
  svg.append(el("line", { class: "t-top", x1: 40, y1: top, x2: width - 40, y2: top, stroke: "#1F4E5F", "stroke-width": 3 }));
  svg.append(el("line", { class: "t-mid", x1: mid, y1: top, x2: mid, y2: top + headerH + bodyH, stroke: "#1F4E5F", "stroke-width": 3 }));
  if (model.settings.lineStyle === "grid") {
    svg.append(el("rect", {
      x: 40, y: top, width: width - 80, height: headerH + bodyH,
      fill: "none", stroke: "#1F4E5F", "stroke-width": 2,
    }));
    let gridY = top + headerH;
    svg.append(el("line", { x1: 40, y1: gridY, x2: width - 40, y2: gridY, stroke: "#C8C2B6", "stroke-width": 1 }));
    for (const rowH of rowHeights) {
      gridY += rowH;
      svg.append(el("line", { x1: 40, y1: gridY, x2: width - 40, y2: gridY, stroke: "#C8C2B6", "stroke-width": 1 }));
    }
  }
  const anchor = model.settings.align === "center" ? "middle" : "start";
  const leftX = model.settings.align === "center" ? width * 0.25 : 56;
  const rightX = model.settings.align === "center" ? width * 0.75 : mid + 16;
  addText(svg, leftX, top + headerH / 2, model.leftHeader || "Left", { size: 16, family, anchor, fill: "#1F4E5F" });
  addText(svg, rightX, top + headerH / 2, model.rightHeader || "Right", { size: 16, family, anchor, fill: "#1F4E5F" });
  let cursor = top + headerH;
  for (let i = 0; i < rows; i++) {
    const y = cursor + 10 + fontPx(14) / 2;
    if (left[i]) addText(svg, leftX, y, leftLines[i], { size: 14, family, anchor, lineHeight: lineH });
    if (right[i]) addText(svg, rightX, y, rightLines[i], { size: 14, family, anchor, lineHeight: lineH });
    cursor += rowHeights[i];
  }
}

export function drawRaci(host, model) {
  const roles = model.visibleRoles || [];
  const rows = model.rows || [];
  const longestRole = Math.max(6, ...roles.map((role) => String(role.name || "").replace(/\s+/g, "").length));
  const width = Math.max(980, 260 + roles.length * 190);
  const svg = startSvg(host, model, width, 220);
  const colW = Math.max(150, (width - 280) / Math.max(roles.length, 1));
  const taskCol = 230;
  const taskLines = rows.map((row) => wrapWidth(row.task || "—", taskCol - 36, 13));
  const roleLines = roles.map((role) => wrapWidth(role.name, colW - 24, 13));
  const rowHeights = taskLines.map((lines) => 36 + Math.max(1, lines.length) * linePx(13) + linePx(16));
  const bodyH = rowHeights.reduce((sum, value) => sum + value, 0);
  const legend = wrapWidth("R = Responsible. A = Accountable. C = Consulted. I = Informed. A/R = both A and R.", width - 48, 13);
  const legendLines = model.settings.legend === false ? 0 : legend.length;
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 20 * textScale;
  const narrowHost = typeof window !== "undefined" && window.innerWidth < 640;
  let headerH = narrowHost
    ? 24 + Math.max(...roles.map((role) => String(role.name || "").length), 4) * fontPx(13) * 1.15
    : 36 + Math.max(2, ...roleLines.map((lines) => lines.length), 1) * linePx(14);
  const height = top + headerH + bodyH + (legendLines ? 28 + legendLines * linePx(13) : 24);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-w", String(width));
  svg.setAttribute("data-draw-h", String(height));
  const raciBg = svg.querySelector(".chart-bg");
  if (raciBg) {
    raciBg.setAttribute("width", String(width));
    raciBg.setAttribute("height", String(height));
  }
  addText(svg, 24, top + headerH / 2, "Task", { size: 14, family, anchor: "start", fill: "#1F4E5F" });
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  let headerBottom = top + headerH;
  roles.forEach((role, index) => {
    const x = taskCol + index * colW + colW / 2;
    if (narrow) {
      const node = addText(svg, x, top + 8, role.name, { size: 13, family, anchor: "start" });
      node.setAttribute("writing-mode", "vertical-rl");
      headerBottom = Math.max(headerBottom, node.getBBox().y + node.getBBox().height + 12);
    } else {
      addText(svg, x, top + 12 + fontPx(13) / 2, roleLines[index], { size: 13, family, lineHeight: linePx(13) });
    }
  });
  headerH = headerBottom - top;
  let cursor = headerBottom;
  const grownH = cursor + rowHeights.reduce((sum, value) => sum + value, 0) + (legendLines ? 28 + legendLines * linePx(13) : 24);
  svg.setAttribute("height", String(grownH));
  svg.setAttribute("viewBox", `0 0 ${width} ${grownH}`);
  svg.setAttribute("data-draw-h", String(grownH));
  if (raciBg) raciBg.setAttribute("height", String(grownH));
  rows.forEach((row, r) => {
    const rowH = rowHeights[r];
    const y = cursor + 10 + fontPx(13) / 2;
    if (row.flag) {
      svg.append(el("rect", {
        class: "raci-flag",
        x: 12, y: cursor, width: width - 24, height: rowH - 4,
        fill: "#fff6f7", stroke: "#8E1B2C", "stroke-width": 2,
      }));
    }
    addText(svg, 24, y, taskLines[r], { size: 13, family, anchor: "start", lineHeight: linePx(13) });
    roles.forEach((role, c) => {
      const cell = row.cells[role.index];
      const label = cell?.value || "";
      addText(svg, taskCol + c * colW + colW / 2, y, label, { size: 16, family, fill: "#1B1A17" });
    });
    if (row.flag) addText(svg, width - 20, y, row.flag, { size: 12, family, anchor: "end", fill: "#8E1B2C" });
    cursor += rowH;
  });
  if (model.settings.legend !== false) {
    addText(svg, width / 2, cursor + 16 + fontPx(13) / 2, legend, {
      size: 13, family, lineHeight: linePx(13),
    });
  }
}

export function drawComparison(host, model) {
  const items = model.items || [];
  const rows = model.rows || [];
  const colW = 150;
  const width = Math.max(800, 220 + items.length * colW);
  const svg = startSvg(host, model, width, 220);
  const lineH = linePx(13);
  const wrappedRows = rows.map((row) => ({
    feature: wrapWidth(row.feature || "—", 160, 13),
    display: row.display.map((cell) => wrapWidth(cell, colW - 20, 13)),
  }));
  const itemLines = items.map((item) => wrapWidth(item, colW - 16, 14));
  const rowHeights = wrappedRows.map((row) => {
    const lines = Math.max(row.feature.length, ...row.display.map((cell) => cell.length), 1);
    return 20 + lines * lineH;
  });
  const bodyH = rowHeights.reduce((sum, value) => sum + value, 0);
  const height = 160 + bodyH + 24;
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-h", String(height));
  const bg = svg.querySelector(".chart-bg");
  if (bg) bg.setAttribute("height", String(height));
  const family = fontOf(model.settings);
  const top = heading(svg, model, width) + 8;
  const headerH = 16 + Math.max(1, ...itemLines.map((lines) => lines.length)) * linePx(14);
  const needH = top + headerH + bodyH + 28;
  svg.setAttribute("height", String(needH));
  svg.setAttribute("viewBox", `0 0 ${width} ${needH}`);
  svg.setAttribute("data-draw-h", String(needH));
  if (bg) bg.setAttribute("height", String(needH));
  addText(svg, 24, top + headerH / 2, "Feature", { size: 14, family, anchor: "start", fill: "#1F4E5F" });
  items.forEach((item, index) => {
    addText(svg, 200 + index * colW + colW / 2, top + 8 + fontPx(14) / 2, itemLines[index], { size: 14, family, lineHeight: linePx(14) });
  });
  let cursor = top + headerH;
  rows.forEach((row, r) => {
    const rowH = rowHeights[r];
    const y = cursor + 10 + fontPx(13) / 2;
    const highlight = (model.settings.highlightDiff && row.differs) || (model.highlights || []).includes(r);
    if (highlight) {
      svg.append(el("rect", {
        class: "compare-diff",
        x: 12, y: cursor, width: width - 24, height: rowH - 6,
        fill: "#F7F5F1", stroke: "#9A4F22", "stroke-width": 2,
      }));
    }
    addText(svg, 24, y, wrappedRows[r].feature, { size: 13, family, anchor: "start", lineHeight: lineH });
    wrappedRows[r].display.forEach((cell, c) => {
      addText(svg, 200 + c * colW + colW / 2, y, cell, { size: 13, family, lineHeight: lineH });
    });
    if (highlight) addText(svg, width - 18, cursor + rowH / 2, "Differs", { size: 12, family, anchor: "end", fill: "#9A4F22" });
    cursor += rowH;
  });
}

export function drawGauge(host, model) {
  const width = 800;
  const svg = startSvg(host, model, width, 640);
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
  const minLabel = formatGaugeNumber(model.min, model.decimals);
  const maxLabel = formatGaugeNumber(model.max, model.decimals);
  const [minX, minY] = polar(0, r);
  const [maxX, maxY] = polar(sweep, r);
  addText(svg, minX - 10, minY + linePx(13) + 8, minLabel, { size: 13, family, anchor: "end" });
  addText(svg, maxX + 10, maxY + linePx(13) + 8, maxLabel, { size: 13, family, anchor: "start" });
  const valueLines = wrapWidth(shown, 280, 22);
  const valueTop = Math.max(minY, maxY) + linePx(13) + 28;
  addText(svg, cx, valueTop + fontPx(22) / 2, valueLines, { size: 22, family, lineHeight: linePx(22) });
  let below = valueTop + blockHeight(valueLines, 22) + 28;
  if (model.status) {
    addText(svg, cx, below + fontPx(16) / 2, model.status, { size: 16, family, fill: "#8E1B2C" });
    below += linePx(16) + 12;
  }
  const legendRows = model.settings.legend !== false && model.bandsOn ? Math.ceil((model.bands?.length || 0) / 2) : 0;
  const height = below + legendRows * (linePx(12) + 10) + 28;
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-h", String(height));
  const gaugeBg = svg.querySelector(".chart-bg");
  if (gaugeBg) gaugeBg.setAttribute("height", String(height));
  if (model.settings.legend !== false && model.bandsOn) {
    model.bands.forEach((band, index) => {
      const x = 48 + (index % 2) * 370;
      const y = below + 12 + Math.floor(index / 2) * (linePx(12) + 10);
      svg.append(el("rect", { x, y: y - 8, width: 16, height: 16, fill: band.color || "#1F4E5F" }));
      addText(svg, x + 22, y, wrapWidth(`${band.label} (${band.from}–${band.to})`, 320, 12), { size: 12, family, anchor: "start", lineHeight: linePx(12) });
    });
  }
}

function plotSpan(width, count) {
  const left = 120;
  const right = width - 120;
  return (right - left) / Math.max(count - 1, 1);
}

export function drawRunChart(host, model) {
  const points = model.points || [];
  const longestWord = Math.max(4, ...points.map((point) => Math.max(0, ...String(point.period || "W").split(/\s+/).map((word) => word.length))));
  const width = Math.max(1280, 320 + points.length * 160);
  const svg = startSvg(host, model, width, 560);
  const slot = Math.max(36, ((plotSpan(width, points.length)) - 6));
  const periodLines = points.map((point) => wrapWidth(point.period, slot * 0.78, 12));
  const rotatePeriods = false;
  const labelH = Math.max(1, ...periodLines.map((lines) => lines.length)) * linePx(12) * 2 + 28;
  const height = 780 + labelH + linePx(12) * 4;
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-h", String(height));
  const runBg = svg.querySelector(".chart-bg");
  if (runBg) runBg.setAttribute("height", String(height));
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const edge = Math.max(150, longestWord * fontPx(12) * 0.45 + 16);
  const noteBand = linePx(12) * 3 + 36;
  const plot = { l: edge, t: head + 24 + linePx(13) * 2, r: width - edge, b: height - noteBand - labelH };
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
    if (rotatePeriods) {
      addText(svg, x, plot.b + 16, periodLines[index], {
        size: 12, family, anchor: "end", lineHeight: linePx(12),
        transform: `rotate(-40 ${x} ${plot.b + 16})`,
      });
    } else {
      const rowShift = index % 2 === 1 ? Math.max(1, ...periodLines.map((lines) => lines.length)) * linePx(12) + 8 : 0;
      addText(svg, x, plot.b + 14 + fontPx(12) / 2 + rowShift, periodLines[index], { size: 12, family, lineHeight: linePx(12) });
    }
    if (point.missing) {
      flush();
      return;
    }
    const y = yOf(point.value);
    segment.push([x, y]);
    svg.append(el("circle", { class: "run-point", cx: x, cy: y, r: 5, fill: "#9A4F22" }));
    if (model.settings.showValues) addText(svg, x, y - 12, String(point.value), { size: 12, family });
    if (model.settings.showNotes !== false && point.note) {
      addText(svg, x, plot.b + labelH + linePx(12), wrapWidth(point.note, Math.max(slot, 90), 12), { size: 12, family, fill: "#1F4E5F", lineHeight: linePx(12) });
    }
  });
  flush();
  if (model.centerMode !== "off") {
    const centers = model.splitAt
      ? [[model.firstCenter, model.centerMode], [model.secondCenter, model.centerMode]]
      : [[model.overall, model.centerMode]];
    centers.forEach(([center, label]) => {
      if (!Number.isFinite(center)) return;
      const y = yOf(center);
      const centerLabel = addText(svg, Math.min(width - 8, plot.r + 8), y - linePx(12) - 8, `${label} ${center}`, {
        size: 12, family, anchor: "start", fill: "#1F4E5F",
      });
      const centerBox = centerLabel.getBBox();
      if (centerBox.x + centerBox.width > width - 4) {
        centerLabel.setAttribute("x", String(width - 6));
        centerLabel.setAttribute("text-anchor", "end");
      }
      const placed = centerLabel.getBBox();
      svg.insertBefore(el("rect", {
        class: "run-center-halo",
        x: placed.x - 4,
        y: placed.y - 2,
        width: placed.width + 8,
        height: placed.height + 4,
        fill: "#ffffff",
      }), centerLabel);
    });
  }
  if (model.unit) addText(svg, plot.r, plot.t - linePx(13) - 4, model.unit, { size: 13, family, anchor: "end" });
}

function layoutOrg(roots, orientation, collapsed) {
  const nodes = [];
  const gapX = orientation === "lr" ? 220 : 180;
  const gapY = orientation === "lr" ? 110 : 148;
  let cursor = 0;
  function walk(node, depth) {
    const hidden = collapsed.has(node.id);
    const kids = hidden ? [] : node.children || [];
    if (!kids.length) {
      const pos = cursor;
      cursor += 1;
      const x = orientation === "lr" ? 80 + depth * gapX : 80 + pos * gapX;
      const y = orientation === "lr" ? 80 + pos * gapY : 90 + depth * gapY;
      nodes.push({
        ...node, x, y,
        hiddenKids: hidden && (node.children || []).length > 0,
        hiddenCount: hidden ? (node.children || []).length : 0,
        hasKids: (node.children || []).length > 0,
      });
      return { min: pos, max: pos, x, y };
    }
    const placed = kids.map((child) => walk(child, depth + 1));
    const min = placed[0].min;
    const max = placed[placed.length - 1].max;
    const mid = (min + max) / 2;
    const x = orientation === "lr" ? 80 + depth * gapX : 80 + mid * gapX;
    const y = orientation === "lr" ? 80 + mid * gapY : 90 + depth * gapY;
    nodes.push({ ...node, x, y, hiddenKids: false, hiddenCount: 0, hasKids: true });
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
  const orientation = model.settings.orientation === "lr" ? "lr" : "tb";
  const placed = layoutOrg(model.roots || [], orientation, collapsed);
  const svg = startSvg(host, model, 800, 520);
  const family = fontOf(model.settings);
  const head = heading(svg, model, 800);
  placed.forEach((node) => {
    const lines = wrapWidth(node.name, 150, 13);
    node.lines = lines;
    node.boxW = Math.max(168, 28 + Math.max(...lines.map((line) => line.length)) * fontPx(13) * 0.66);
    node.boxH = 16 + blockHeight(lines, 13) + 10 + linePx(12) + 12 + (node.hiddenKids ? linePx(12) + 14 : 0);
    node.depth = 0;
  });
  const byParent = new Map(placed.map((node) => [node.id, node]));
  placed.forEach((node) => {
    let depth = 0;
    let walk = node;
    const seen = new Set();
    while (walk?.reportsTo && byParent.has(walk.reportsTo) && !seen.has(walk.id)) {
      seen.add(walk.id);
      walk = byParent.get(walk.reportsTo);
      depth += 1;
    }
    node.depth = depth;
  });
  const depths = [...new Set(placed.map((node) => node.depth))].sort((a, b) => a - b);
  if (orientation === "tb") {
    let y = head + 24;
    for (const depth of depths) {
      const level = placed.filter((node) => node.depth === depth);
      const maxW = Math.max(...level.map((node) => node.boxW));
      level.sort((a, b) => a.x - b.x);
      level.forEach((node, index) => {
        node.x = 36 + index * (maxW + 28);
        node.y = y;
      });
      y += Math.max(...level.map((node) => node.boxH)) + 36;
    }
  } else {
    let x = 36;
    for (const depth of depths) {
      const level = placed.filter((node) => node.depth === depth);
      const maxW = Math.max(...level.map((node) => node.boxW));
      level.sort((a, b) => a.y - b.y);
      let y = head + 24;
      level.forEach((node) => {
        node.x = x;
        node.y = y;
        y += node.boxH + 56;
      });
      x += maxW + 88;
    }
  }
  const departments = [...new Set(placed.map((node) => node.department).filter(Boolean))];
  const legendH = model.settings.legend === false ? 16 : 28 + Math.ceil(Math.max(departments.length, 1) / 3) * (linePx(12) + 10);
  const grownX = Math.max(800, ...placed.map((node) => node.x + node.boxW + 36));
  const grownY = Math.max(520, ...placed.map((node) => node.y + node.boxH + 28)) + legendH;
  svg.querySelectorAll("text.chart-title, text.chart-title tspan").forEach((node) => {
    node.setAttribute("x", String(grownX / 2));
  });
  svg.setAttribute("width", String(grownX));
  svg.setAttribute("height", String(grownY));
  svg.setAttribute("viewBox", `0 0 ${grownX} ${grownY}`);
  svg.setAttribute("data-draw-w", String(grownX));
  svg.setAttribute("data-draw-h", String(grownY));
  const orgBg = svg.querySelector(".chart-bg");
  if (orgBg) {
    orgBg.setAttribute("width", String(grownX));
    orgBg.setAttribute("height", String(grownY));
  }
  const byId = new Map(placed.map((node) => [node.id, node]));
  for (const node of placed) {
    if (!node.reportsTo) continue;
    const parent = byId.get(node.reportsTo);
    if (!parent) continue;
    if (orientation === "lr") {
      const x1 = parent.x + parent.boxW;
      const y1 = parent.y + parent.boxH / 2;
      const x2 = node.x;
      const y2 = node.y + node.boxH / 2;
      const mid = (x1 + x2) / 2;
      svg.append(el("polyline", {
        class: "org-link",
        fill: "none",
        points: `${x1},${y1} ${mid},${y1} ${mid},${y2} ${x2},${y2}`,
        stroke: "#1F4E5F",
        "stroke-width": 2,
      }));
    } else {
      svg.append(el("line", {
        class: "org-link",
        x1: parent.x + parent.boxW / 2, y1: parent.y + parent.boxH, x2: node.x + node.boxW / 2, y2: node.y,
        stroke: "#1F4E5F", "stroke-width": 1.5,
      }));
    }
  }
  placed.forEach((node, index) => {
    const deptIndex = node.department ? Math.max(0, departments.indexOf(node.department)) : index;
    const color = paletteColor(model.settings.palette, deptIndex);
    const lines = node.lines;
    const boxW = node.boxW;
    const boxH = node.boxH;
    const group = el("g", {
      class: "org-node",
      "data-org-id": node.id,
      "data-org-parent": node.hasKids ? "1" : "0",
    });
    group.append(el("rect", {
      x: node.x, y: node.y, width: boxW, height: boxH, rx: 8,
      fill: color, stroke: "#1B1A17", "stroke-width": 1,
    }));
    svg.append(group);
    addText(group, node.x + boxW / 2, node.y + 12 + fontPx(13) / 2, lines, { size: 13, family, fill: textOn(color), lineHeight: linePx(13) });
    const idY = node.y + 16 + blockHeight(lines, 13) + 10 + fontPx(12) / 2;
    addText(group, node.x + boxW / 2, idY, `ID ${node.id}`, { size: 12, family, fill: textOn(color) });
    if (node.hiddenKids) {
      const badgeY = node.y + boxH - 8 - fontPx(12) / 2;
      const badge = addText(group, node.x + boxW / 2, badgeY, `+${node.hiddenCount}`, { size: 12, family, fill: "#1B1A17" });
      badge.setAttribute("class", "org-collapse-badge");
      const badgeBox = badge.getBBox();
      group.insertBefore(el("rect", {
        class: "org-collapse-pill",
        x: badgeBox.x - 6,
        y: badgeBox.y - 2,
        width: badgeBox.width + 12,
        height: badgeBox.height + 4,
        rx: 8,
        fill: "#ffffff",
        stroke: "#9A4F22",
        "stroke-width": 1,
      }), badge);
    }
  });
  if (model.settings.legend !== false) {
    departments.forEach((name, index) => {
      const x = 24 + (index % 3) * 220;
      const y = grownY - legendH + 22 + Math.floor(index / 3) * (linePx(12) + 10);
      const color = paletteColor(model.settings.palette, index);
      svg.append(el("rect", {
        class: "org-swatch",
        x, y: y - 8, width: 16, height: 16, fill: color, stroke: "#1B1A17", "stroke-width": 1,
      }));
      addText(svg, x + 22, y, name, { size: 12, family, anchor: "start" });
    });
  }
}

export function drawSipoc(host, model) {
  const names = ["Suppliers", "Inputs", "Process", "Outputs", "Customers"];
  const displayW = Number(host?.dataset?.cssWidth) || host?.clientWidth || 800;
  const stacked = displayW < 520;
  const colW = stacked ? 760 : 340;
  const gap = 36;
  const width = stacked ? 800 : 40 + names.length * colW + (names.length - 1) * gap + 48;
  const items = names.map((name) => (name === "Process" ? model.process : model.columns?.[name]) || []);
  const svg = startSvg(host, model, width, 360);
  const family = fontOf(model.settings);
  const head = heading(svg, model, width);
  const titleNode = svg.querySelector("text.chart-title");
  const titleBottom = titleNode ? titleNode.getBBox().y + titleNode.getBBox().height : head;
  const inner = (colW - 28);
  const wrapped = items.map((list) => list.map((item) => wrapWidth(item, inner * 0.92, 13)));
  const defs = names.map((name) => (model.showDefinitions ? wrapMeasured(svg, model.definitions?.[name] || "", colW - 20, 11.2, family) : []));
  const startText = `${model.start ? `Start: ${model.start}` : ""}${model.start && model.end ? "   " : ""}${model.end ? `End: ${model.end}` : ""}`;
  const startLines = startText ? wrapWidth(startText, (width - 64) * 0.78, 13) : [];
  let colTop = titleBottom + 20;
  if (startLines.length) {
    const startNode = addText(svg, width / 2, titleBottom + 16 + fontPx(13), startLines, { size: 13, family, lineHeight: linePx(13), baseline: "alphabetic" });
    colTop = startNode.getBBox().y + startNode.getBBox().height + 20;
  }
  const itemGap = 14;
  const bottoms = [];
  const tops = [];
  let stackY = colTop;
  names.forEach((name, index) => {
    const x = stacked ? 20 : 16 + index * (colW + gap);
    const blockTop = stacked ? stackY : colTop;
    tops.push(blockTop);
    const header = addText(svg, x + colW / 2, blockTop + 12 + fontPx(13), name, { size: 13, family, fill: "#1F4E5F", baseline: "alphabetic" });
    let y = header.getBBox().y + header.getBBox().height + 16;
    if (model.showDefinitions) {
      const def = addText(svg, x + colW / 2, y + fontPx(11.2), defs[index], { size: 11.2, family, lineHeight: linePx(11.2), baseline: "alphabetic" });
      y = def.getBBox().y + def.getBBox().height + 16;
    }
    const list = wrapped[index];
    if (!list.length) {
      const empty = addText(svg, x + colW / 2, y + fontPx(13), "Add items", { size: 13, family, fill: "#9A4F22", baseline: "alphabetic" });
      y = empty.getBBox().y + empty.getBBox().height + 12;
    }
    list.forEach((lines) => {
      const node = addText(svg, x + 14, y + fontPx(13), lines, { size: 13, family, anchor: "start", lineHeight: linePx(13), baseline: "alphabetic" });
      y = node.getBBox().y + node.getBBox().height + itemGap;
    });
    bottoms.push(y + 12);
    if (stacked) stackY = y + 28;
    if (model.showArrows && index < names.length - 1) {
      const ax = stacked ? width / 2 - 8 : x + colW + 8;
      const ay = stacked ? y + 4 : blockTop + 18;
      svg.append(el("polygon", {
        class: "sipoc-arrow",
        points: stacked
          ? `${ax},${ay} ${ax + 16},${ay} ${ax + 8},${ay + 14}`
          : `${ax},${ay} ${ax + 18},${ay + 8} ${ax},${ay + 16}`,
        fill: "#9A4F22",
      }));
    }
  });
  const height = Math.max(...bottoms) + 20;
  names.forEach((name, index) => {
    const x = stacked ? 20 : 16 + index * (colW + gap);
    const rect = el("rect", {
      class: "sipoc-col",
      x, y: tops[index], width: colW, height: bottoms[index] - tops[index], rx: 8,
      fill: "#F7F5F1", stroke: "#1F4E5F", "stroke-width": 1.5,
    });
    svg.insertBefore(rect, svg.querySelector("text"));
  });
  svg.setAttribute("height", String(height));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("data-draw-w", String(width));
  svg.setAttribute("data-draw-h", String(height));
  const sipocBg = svg.querySelector(".chart-bg");
  if (sipocBg) {
    sipocBg.setAttribute("width", String(width));
    sipocBg.setAttribute("height", String(height));
  }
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
