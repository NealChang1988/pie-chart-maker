/**
 * Chart drawings. Colours are presentation attributes so exports stay standalone.
 */

import { formatNumber, formatFixedTrim, roundDigits } from "../core/parse-numbers.js";
import { layoutWords } from "../core/wordcloud.js";
import { niceAxis } from "../core/ticks.js";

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

function mount(host, svg, model) {
  textScale = readableScale(host);
  const head = ((model.title ? 36 : 0) + (model.subtitle ? 26 : 0)) * textScale;
  const height = DRAW_H + head;
  svg.setAttribute("viewBox", `0 ${-head} ${DRAW_W} ${height}`);
  svg.setAttribute("height", String(Math.round(height)));
  svg.setAttribute("data-draw-h", String(Math.round(height)));
  host.replaceChildren(svg);
  host.classList.toggle("is-transparent", model.background === "transparent");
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
  let y = -head + 20 * textScale;
  if (model.title) {
    const node = text(DRAW_W / 2, y, model.title, { size: 22, family: model.fontFamily });
    node.setAttribute("class", "chart-title");
    svg.append(node);
    y += 32 * textScale;
  }
  if (model.subtitle) {
    const node = text(DRAW_W / 2, y, model.subtitle, { size: 16, family: model.fontFamily });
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
  let legend = model.legend || "none";
  if (legend === "right" && (host.clientWidth || DRAW_W) < 700) legend = "bottom";
  const cx = legend === "right" ? 280 : 400;
  const cy = legend === "bottom" ? 210 : 255;
  const radius = 168;
  const hole = Math.max(0, Math.min(80, Number(model.hole) || 0));
  const inner = radius * (hole / 100);
  const drawn = (model.slices || []).filter((slice) => slice.value > 0);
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
          mid: a0 + sweep / 2,
          dim: textSize(svg, outsideText, 14, model.fontFamily),
        });
      }
    }
    angle = a1;
  }

  placeOutsideLabels(svg, outside, cx, cy, radius, model.fontFamily);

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
      const startY = cy + radius + 36;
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
  dropCrowdedCallouts(svg);
  dropLabelsOutside(svg);
  return svg;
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

function placeOutsideLabels(svg, items, cx, cy, radius, family) {
  if (!items.length) return;
  const left = [];
  const right = [];
  for (const item of items) {
    (Math.cos(item.mid) >= 0 ? right : left).push(item);
  }
  const pack = (list, side) => {
    const sorted = list.slice().sort((a, b) => Math.sin(a.mid) - Math.sin(b.mid));
    const total = sorted.reduce((sum, item) => sum + item.dim.h, 0) + Math.max(0, sorted.length - 1) * 10;
    let y = cy - total / 2;
    return sorted.map((item) => {
      const cyLabel = y + item.dim.h / 2;
      y += item.dim.h + 10;
      const x = side === "right" ? cx + radius + 18 : cx - radius - 18;
      return { ...item, x, y: cyLabel, anchor: side === "right" ? "start" : "end" };
    });
  };
  for (const item of [...pack(left, "left"), ...pack(right, "right")]) {
    const [fx, fy] = polar(cx, cy, radius, item.mid);
    const group = el("g", { class: "pie-callout" });
    const leader = el("line", {
      class: "pie-leader",
      x1: fx, y1: fy, x2: item.x, y2: item.y,
      stroke: "#1B1A17", "stroke-width": 1,
    });
    const node = text(item.x, item.y, item.text, { anchor: item.anchor, size: 14, family });
    node.setAttribute("class", "pie-label pie-label-out");
    group.append(leader, node);
    svg.append(group);
  }
}

function dropCrowdedCallouts(svg) {
  const legend = [...svg.querySelectorAll(".pie-legend")].map((node) => node.getBBox());
  const labels = () => [...svg.querySelectorAll("text.pie-label")];
  let guard = 0;
  while (guard++ < 30) {
    const outside = [...svg.querySelectorAll("text.pie-label-out")];
    let removed = false;
    for (const node of outside) {
      const box = node.getBBox();
      const hitsLabel = labels().some((other) => other !== node && boxesOverlap(box, other.getBBox()));
      const hitsLegend = legend.some((area) => boxesOverlap(box, area));
      if (hitsLabel || hitsLegend) {
        node.parentElement?.remove();
        removed = true;
        break;
      }
    }
    if (!removed) break;
  }
}

function dropLabelsOutside(svg) {
  const box = svg.viewBox.baseVal;
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  for (const node of [...svg.querySelectorAll("text.pie-label-out")]) {
    const b = node.getBBox();
    const inside = b.x >= box.x + 1 && b.y >= box.y + 1 && b.x + b.width <= right - 1 && b.y + b.height <= bottom - 1;
    if (!inside) node.parentElement?.remove();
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
      svg.append(text(x, plot.b + 18, formatFixedTrim(tick, 2), { size: 13, family }));
    } else {
      const y = yOf(tick, axis, plot);
      svg.append(el("line", { x1: plot.l, y1: y, x2: plot.r, y2: y, stroke: "#E2DDD4", "stroke-width": 1 }));
      svg.append(text(plot.l - 8, y, formatFixedTrim(tick, 2), { anchor: "end", size: 13, family }));
    }
  }
}

export function drawBar(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const horizontal = !!model.horizontal;
  const plot = plotBox(horizontal);
  const axis = model.axis;
  if (model.grid) drawGrid(svg, axis, plot, horizontal, model.fontFamily);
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
      const label = text(cx, plot.b + 22, row.name, { size: 14, family: model.fontFamily });
      if (String(row.name).length > 12) {
        label.setAttribute("transform", `rotate(-32 ${cx} ${plot.b + 22})`);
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
      svg.append(text(plot.l - 10, cy, row.name, { anchor: "end", size: 14, family: model.fontFamily }));
    }
  });
  if (model.axisX) svg.append(text((plot.l + plot.r) / 2, DRAW_H - 8, model.axisX, { size: 14, family: model.fontFamily }));
  if (model.axisY) svg.append(text(16, (plot.t + plot.b) / 2, model.axisY, { size: 14, family: model.fontFamily }));
  return svg;
}

export function drawLine(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const plot = plotBox(false);
  const axis = model.axis;
  if (model.grid) drawGrid(svg, axis, plot, false, model.fontFamily);
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  const n = model.labels?.length || 0;
  const xAt = (index) => (n <= 1 ? (plot.l + plot.r) / 2 : plot.l + (index * (plot.r - plot.l)) / (n - 1));
  model.labels?.forEach((label, index) => {
    const last = index === n - 1 && n > 1;
    const node = text(xAt(index), plot.b + 22, label, {
      size: 14,
      family: model.fontFamily,
      anchor: last ? "end" : "middle",
    });
    node.setAttribute("class", last ? "axis-label axis-label-last" : "axis-label");
    svg.append(node);
  });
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
  if (model.axisY) svg.append(text(16, (plot.t + plot.b) / 2, model.axisY, { size: 14, family: model.fontFamily }));
  if (model.axisX) svg.append(text((plot.l + plot.r) / 2, DRAW_H - 8, model.axisX, { size: 14, family: model.fontFamily }));
  return svg;
}

export function drawScatter(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const plot = { l: 64, t: 36, r: 760, b: 440 };
  if (model.grid) {
    drawGrid(svg, model.yAxis, plot, false, model.fontFamily);
  }
  for (const tick of model.xAxis.ticks) {
    svg.append(text(xOf(tick, model.xAxis, plot), plot.b + 20, formatFixedTrim(tick, 2), { size: 13, family: model.fontFamily }));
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
  if (model.axisX) svg.append(text((plot.l + plot.r) / 2, DRAW_H - 8, model.axisX, { size: 14, family: model.fontFamily }));
  if (model.axisY) svg.append(text(16, (plot.t + plot.b) / 2, model.axisY, { size: 14, family: model.fontFamily }));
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
  const plot = horizontal ? { l: 70, t: 40, r: 760, b: 450 } : { l: 70, t: 30, r: 760, b: 440 };
  if (!horizontal) {
    for (const tick of axis.ticks) {
      svg.append(text(plot.l - 8, yOf(tick, axis, plot), formatFixedTrim(tick, 2), { anchor: "end", size: 13, family: model.fontFamily }));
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
      svg.append(text(cx, plot.b + 22, group.name, { size: 14, family: model.fontFamily }));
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
  return svg;
}

export function drawHistogram(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const plot = { l: 64, t: 30, r: 760, b: 430 };
  const bins = model.bins || [];
  const maxCount = Math.max(1, ...bins.map((bin) => bin.count));
  const axis = niceAxis({ min: 0, max: maxCount, zeroBase: true });
  drawGrid(svg, axis, plot, false, model.fontFamily);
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
      const label = bin.equal ? formatNumber(bin.lo, model.locale, 2) : `${formatFixedTrim(bin.lo, 2)}–${formatFixedTrim(bin.hi, 2)}`;
      svg.append(text(x + width / 2, plot.b + 18, label, { size: 12, family: model.fontFamily }));
    }
  });
  return svg;
}

function placeBubbleName(svg, spec) {
  const dim = textSize(svg, spec.name, 13, spec.family);
  const inside = dim.w <= spec.r * 1.65 && dim.h <= spec.r * 1.45;
  let x = spec.cx;
  let y = spec.cy;
  let anchor = "middle";
  let fill = spec.ink;
  if (!inside) {
    fill = "#1B1A17";
    const right = spec.cx + spec.r + 8;
    if (right + dim.w <= DRAW_W - 8) {
      x = right;
      anchor = "start";
    } else {
      x = spec.cx - spec.r - 8;
      anchor = "end";
    }
  }
  const placed = [...svg.querySelectorAll("text.bubble-label")].map((node) => node.getBBox());
  for (let guard = 0; guard < 16; guard++) {
    const node = text(x, y, spec.name, { fill, size: 13, family: spec.family, anchor });
    svg.append(node);
    let box = node.getBBox();
    const vb = svg.viewBox.baseVal;
    let dx = 0;
    let dy = 0;
    if (box.x < vb.x + 2) dx = vb.x + 2 - box.x;
    if (box.x + box.width > vb.x + vb.width - 2) dx = (vb.x + vb.width - 2) - (box.x + box.width);
    if (box.y < vb.y + 2) dy = vb.y + 2 - box.y;
    if (box.y + box.height > vb.y + vb.height - 2) dy = (vb.y + vb.height - 2) - (box.y + box.height);
    if (dx || dy) {
      node.remove();
      x += dx;
      y += dy;
      continue;
    }
    const hit = placed.find((prev) => boxesOverlap(box, prev));
    if (hit) {
      node.remove();
      y += Math.max(hit.height, box.height) + 6;
      continue;
    }
    node.setAttribute("class", "bubble-label");
    return;
  }
}

export function drawBubble(host, model) {
  const svg = createChartSvg();
  mount(host, svg, model);
  const plot = { l: 70, t: 36, r: 760, b: 450 };
  if (model.grid) drawGrid(svg, model.yAxis, plot, false, model.fontFamily);
  for (const tick of model.xAxis.ticks) {
    svg.append(text(xOf(tick, model.xAxis, plot), plot.b + 20, formatFixedTrim(tick, 2), { size: 13, family: model.fontFamily }));
  }
  svg.append(el("line", { x1: plot.l, y1: plot.b, x2: plot.r, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  svg.append(el("line", { x1: plot.l, y1: plot.t, x2: plot.l, y2: plot.b, stroke: "#1B1A17", "stroke-width": 1.5 }));
  model.points.forEach((point, index) => {
    const circle = el("circle", {
      class: "bubble",
      cx: xOf(point.x, model.xAxis, plot),
      cy: yOf(point.y, model.yAxis, plot),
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
        cx: xOf(point.x, model.xAxis, plot),
        cy: yOf(point.y, model.yAxis, plot),
        r: point.radius,
        ink: point.ink,
        family: model.fontFamily,
      });
    }
    void index;
  });
  if (model.axisX) svg.append(text((plot.l + plot.r) / 2, DRAW_H - 8, model.axisX, { size: 14, family: model.fontFamily }));
  if (model.axisY) svg.append(text(16, (plot.t + plot.b) / 2, model.axisY, { size: 14, family: model.fontFamily }));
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
