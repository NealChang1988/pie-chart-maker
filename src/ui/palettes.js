/** Chart colours. Adjacent swatches differ in lightness. Label text is chosen for contrast. */

export const FONT_STACKS = {
  sans: 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif',
  serif: 'Georgia, "Times New Roman", "Hiragino Mincho ProN", "Yu Mincho", serif',
  mono: 'ui-monospace, Menlo, Consolas, "Courier New", monospace',
};

export const PALETTES = {
  soft: ["#1B4F72", "#E09F3E", "#2F6F4E", "#7E5A9B", "#A3471A", "#2C6A94", "#5C4A3A", "#7DCEA0", "#A33B4A", "#D4C15A", "#1F6F6A", "#6B7C3A"],
  muted: ["#4C6A7A", "#C4A36A", "#6E8B74", "#6E5878", "#B07A62", "#7FA3B0", "#6E6258", "#A3B89A", "#A67C84", "#C2B48A", "#5E8A86", "#8A8F6A"],
  contrast: ["#0B1F33", "#F0A202", "#0E6B4F", "#F2E85C", "#7A1F3D", "#2F6FED", "#111111", "#F27D52", "#3E2A6E", "#B8F25C", "#083D3B", "#C9A227"],
};

const INK = "#1B1A17";
const PAPER = "#FFFFFF";

function channel(hex, i) {
  const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
  const r = channel(hex, 0);
  const g = channel(hex, 1);
  const b = channel(hex, 2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const L1 = luminance(a);
  const L2 = luminance(b);
  const hi = Math.max(L1, L2);
  const lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}

export function textOn(hex) {
  return contrast(hex, PAPER) >= contrast(hex, INK) ? PAPER : INK;
}

export function paletteColor(name, index) {
  const list = PALETTES[name] || PALETTES.soft;
  return list[index % list.length];
}
