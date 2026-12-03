import type { SealTemplate } from "@/types";
import type { SealConfig, TextConfig } from "@/types/seal";
import { isSealScriptFont, resolveSealScriptText } from "@/utils/sealScript";

export function drawSeal(ctx: CanvasRenderingContext2D, seal: SealTemplate, icon?: HTMLImageElement) {
  const { config } = seal;
  if (seal.type === "imported") {
    if (icon) ctx.drawImage(icon, 0, 0, config.width, config.height);
    return;
  }
  const center = {
    x: config.width / 2,
    y: config.height / 2,
  };
  const isYin = config.carvingStyle === "yin";
  const frameStyle = config.frameStyle ?? "single";
  const minSide = Math.min(config.width, config.height);

  // 根据形状绘制边框或阴刻实心底
  ctx.save();
  ctx.strokeStyle = config.borderColor;
  ctx.fillStyle = config.borderColor;
  ctx.lineWidth = config.borderWidth;

  if (isYin) {
    drawYinBase(ctx, seal.type, center, config, frameStyle, minSide);
  } else {
    ctx.beginPath();
    switch (seal.type) {
      case "circle":
        drawCircleBorder(ctx, center, config);
        break;
      case "oval":
        drawOvalBorder(ctx, center, config);
        break;
      case "square":
        drawSquareBorder(ctx, center, config);
        break;
      case "rectangle":
        drawRectangleBorder(ctx, center, config);
        break;
      case "triangle":
        drawTriangleBorder(ctx, center, config);
        break;
      case "custom":
        drawCustomBorder(ctx, center, config);
        break;
      default:
        drawCircleBorder(ctx, center, config);
    }
    ctx.stroke();

    if ((seal.type === "square" || seal.type === "rectangle") && (frameStyle === "outerBorder" || frameStyle === "grid")) {
      const innerStroke = Math.max(1.5, config.borderWidth * 0.42);
      const inset = config.borderWidth + Math.max(3, innerStroke * 1.4);
      const w = (seal.type === "square" ? minSide : config.width) - inset * 2;
      const h = (seal.type === "square" ? minSide : config.height) - inset * 2;
      if (w > 4 && h > 4) {
        ctx.beginPath();
        ctx.lineWidth = innerStroke;
        ctx.rect(center.x - w / 2, center.y - h / 2, w, h);
        ctx.stroke();
      }
    }
  }

  if (!isYin && seal.type === "circle" && config.innerRing) {
    ctx.beginPath();
    ctx.lineWidth = Math.max(1, config.borderWidth * 0.65);
    ctx.arc(center.x, center.y, Math.min(center.x, center.y) * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const curved = seal.type === "circle" || seal.type === "oval";
  const iconVisible = config.centerIcon === "star" || (config.centerIcon === "custom" && icon);
  const iconCenter = { x: center.x + (config.iconOffsetX ?? 0), y: center.y + (config.iconOffsetY ?? 0) };
  const layers = getTextLayers(config, curved).filter(layer => layer.content);
  const rows = layers.filter(layer => layer.style.layout === "line" || layer.style.layout === "grid" || layer.style.layout === "vertical" || layer.style.layout === "column");
  const gapRatio = seal.type === "circle" && config.dateBand ? 0.12 : 0.02;
  const gap = Math.max(4, Math.min(config.width, config.height) * gapRatio);
  const rowHeight = (layer: typeof layers[number]) => {
    const length = Array.from(layer.content).length;
    const columns = Math.ceil(Math.sqrt(length));
    const vertical = layer.style.layout === "vertical" || layer.style.layout === "column";
    if (layer.style.layout === "column") return length * layer.style.fontSize + (length - 1) * (layer.style.wordSpacing ?? 0);
    const lines = vertical ? columns : layer.style.layout === "grid" ? Math.ceil(length / columns) : 1;
    return lines * layer.style.fontSize + (lines - 1) * ((vertical ? layer.style.wordSpacing : layer.style.lineSpacing) ?? 0);
  };
  const blockHeight = rows.reduce((sum, row) => sum + rowHeight(row) + gap, -gap);
  let cursor = iconVisible ? iconCenter.y + config.centerIconSize / 2 + gap : center.y - blockHeight / 2;
  if (seal.type === "triangle") cursor += config.height * (config.inverted ? -1 : 1) / 6;

  const textColor = isYin ? "#000000" : config.color;
  if (isYin) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
  }

  // 古印界格线
  if (frameStyle === "grid" && (seal.type === "square" || seal.type === "rectangle") && layers.length > 0) {
    drawClassicalGrid(ctx, seal.type, center, config, layers[0], isYin ? "#000000" : config.borderColor, minSide);
  }

  for (const layer of layers) {
    const rawContent = layer.content;
    const style = layer.style;
    const content = isSealScriptFont(style.fontFamily) ? resolveSealScriptText(rawContent) : rawContent;
    const position = { x: center.x + (style.offsetX ?? 0), y: center.y };
    if (style.layout === "upperArc" || style.layout === "lowerArc") {
      drawTextOnArc(ctx, content, position, getTextRadii(seal.type, config, style), style, style.layout === "upperArc", textColor);
      continue;
    }
    const height = rowHeight(layer);
    const y = cursor + height / 2 + style.offsetY;
    let width = (seal.type === "square" ? Math.min(config.width, config.height) : config.width) - config.borderWidth * 3 - 12;
    if (seal.type === "triangle") {
      const narrowEdge = config.inverted ? config.height - y - height / 2 : y - height / 2;
      width *= Math.max(0.05, (narrowEdge - config.borderWidth) / (config.height - 2 * config.borderWidth));
    }
    drawRows(ctx, content, position.x, y, style, textColor, Math.max(1, width));
    cursor += height + gap;
    if ((seal.type === "triangle" || (seal.type === "circle" && config.dateBand)) && config.dividers && layer !== rows[rows.length - 1]) {
      const y = cursor - gap / 2;
      const fraction = (y - config.borderWidth) / (config.height - 2 * config.borderWidth);
      const radius = Math.min(center.x, center.y) - config.borderWidth;
      const halfWidth = seal.type === "circle"
        ? Math.sqrt(Math.max(0, radius ** 2 - (y - center.y) ** 2))
        : (center.x - config.borderWidth) * (config.inverted ? 1 - fraction : fraction);
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = isYin ? "#000000" : config.borderColor;
      ctx.lineWidth = Math.max(1, config.borderWidth / 2);
      ctx.moveTo(center.x - halfWidth, y);
      ctx.lineTo(center.x + halfWidth, y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 中心图案
  if (config.centerIcon === "star") {
    drawStar(ctx, iconCenter, config.centerIconSize / 2, textColor);
  } else if (config.centerIcon === "custom" && config.customIcon) {
    if (icon) ctx.drawImage(icon, iconCenter.x - config.centerIconSize / 2, iconCenter.y - config.centerIconSize / 2, config.centerIconSize, config.centerIconSize);
  }

  if (isYin) {
    ctx.restore();
  }
}

function drawYinBase(
  ctx: CanvasRenderingContext2D,
  shape: string,
  center: { x: number; y: number },
  config: SealConfig,
  frameStyle: "single" | "outerBorder" | "grid",
  minSide: number,
) {
  const hasOuter = frameStyle === "outerBorder" || frameStyle === "grid";
  const thinOuter = Math.max(2, Math.min(config.borderWidth * 0.62, minSide * 0.026));
  const gap = Math.max(2.4, thinOuter * 1.05);

  if (shape === "circle" || shape === "custom") {
    const outerRadius = minSide / 2 - 2;
    if (hasOuter) {
      ctx.beginPath();
      ctx.lineWidth = thinOuter;
      ctx.arc(center.x, center.y, outerRadius - thinOuter / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(center.x, center.y, Math.max(1, outerRadius - thinOuter - gap), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(center.x, center.y, outerRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (shape === "oval") {
    const rx = config.width / 2 - 2;
    const ry = config.height / 2 - 2;
    if (hasOuter) {
      ctx.beginPath();
      ctx.lineWidth = thinOuter;
      ctx.ellipse(center.x, center.y, rx - thinOuter / 2, ry - thinOuter / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, Math.max(1, rx - thinOuter - gap), Math.max(1, ry - thinOuter - gap), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (shape === "triangle") {
    ctx.beginPath();
    drawTriangleBorder(ctx, center, config);
    ctx.fill();
    return;
  }

  // square or rectangle
  const boxW = (shape === "square" ? minSide : config.width) - 4;
  const boxH = (shape === "square" ? minSide : config.height) - 4;
  if (hasOuter) {
    ctx.lineWidth = thinOuter;
    ctx.strokeRect(
      center.x - boxW / 2 + thinOuter / 2,
      center.y - boxH / 2 + thinOuter / 2,
      boxW - thinOuter,
      boxH - thinOuter,
    );
    const innerInset = thinOuter + gap;
    ctx.fillRect(
      center.x - boxW / 2 + innerInset,
      center.y - boxH / 2 + innerInset,
      Math.max(1, boxW - innerInset * 2),
      Math.max(1, boxH - innerInset * 2),
    );
  } else {
    ctx.fillRect(center.x - boxW / 2, center.y - boxH / 2, boxW, boxH);
  }
}

function drawClassicalGrid(
  ctx: CanvasRenderingContext2D,
  shape: string,
  center: { x: number; y: number },
  config: SealConfig,
  layer: { content: string; style: TextConfig },
  strokeColor: string,
  minSide: number,
) {
  const len = Array.from(layer.content).length;
  if (len <= 1) return;
  const layout = layer.style.layout ?? "line";
  const rows = layout === "column" ? len : layout === "vertical" ? Math.ceil(Math.sqrt(len)) : layout === "grid" ? Math.ceil(len / Math.ceil(Math.sqrt(len))) : 1;
  const cols = layout === "column" ? 1 : layout === "vertical" ? Math.ceil(len / rows) : layout === "grid" ? Math.ceil(Math.sqrt(len)) : len;
  if (cols <= 1 && rows <= 1) return;

  const inset = config.carvingStyle === "yin"
    ? Math.max(4, minSide * 0.03)
    : config.borderWidth + Math.max(3, config.borderWidth * 0.6);
  const w = (shape === "square" ? minSide : config.width) - inset * 2;
  const h = (shape === "square" ? minSide : config.height) - inset * 2;
  const left = center.x - w / 2;
  const top = center.y - h / 2;

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.5, minSide * 0.012);
  for (let c = 1; c < cols; c++) {
    const x = left + (w * c) / cols;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + h);
    ctx.stroke();
  }
  if (rows === 2 && cols === 2) {
    const y = top + h / 2;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + w, y);
    ctx.stroke();
  }
  ctx.restore();
}

// 绘制圆形边框
function drawCircleBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  const radius = Math.min(config.width, config.height) / 2 - config.borderWidth;
  ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
}

// 绘制椭圆形边框
function drawOvalBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  const radiusX = (config.width / 2) - config.borderWidth;
  const radiusY = (config.height / 2) - config.borderWidth;

  ctx.ellipse(center.x, center.y, radiusX, radiusY, 0, 0, Math.PI * 2);
}

// 绘制正方形边框
function drawSquareBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  const size = Math.min(config.width, config.height) - config.borderWidth * 2;
  const x = center.x - size / 2;
  const y = center.y - size / 2;

  ctx.rect(x, y, size, size);
}

// 绘制矩形边框
function drawRectangleBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  const width = config.width - config.borderWidth * 2;
  const height = config.height - config.borderWidth * 2;
  const x = center.x - width / 2;
  const y = center.y - height / 2;

  ctx.rect(x, y, width, height);
}

// 绘制三角形边框
function drawTriangleBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  const top = config.borderWidth;
  const bottom = config.height - top;
  const base = config.inverted ? top : bottom;
  ctx.moveTo(center.x, config.inverted ? bottom : top);
  ctx.lineTo(config.width - top, base);
  ctx.lineTo(top, base);
  ctx.closePath();
}

// 绘制自定义边框（默认圆形）
function drawCustomBorder(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, config: SealConfig) {
  drawCircleBorder(ctx, center, config);
}

// 文字中心线向边框内缩半个字号，避免被画布边缘裁切。
function getTextRadii(shape: string, config: SealConfig, text: TextConfig) {
  const inset = config.borderWidth * 1.5 + text.fontSize / 2 + (text.inset ?? 8);
  const minRadius = Math.min(config.width, config.height) / 2;
  return {
    x: Math.max(1, (shape === "oval" ? config.width / 2 : minRadius) - inset),
    y: Math.max(1, (shape === "oval" ? config.height / 2 : minRadius) - inset),
  };
}

export function getTextLayers(config: SealConfig, curved: boolean) {
  const small: TextConfig = { fontFamily: "Arial", fontSize: 16, offsetY: 0 };
  const fields = [
    { key: "mainText", content: config.mainText, style: config.mainTextConfig, layout: curved ? "upperArc" : "line" },
    { key: "subText", content: config.subText, style: config.subTextConfig, layout: curved && !config.code ? "lowerArc" : "line" },
    { key: "code", content: config.code ?? "", style: config.codeConfig ?? small, layout: curved ? "lowerArc" : "line" },
    { key: "date", content: config.date ?? "", style: config.dateConfig ?? small, layout: "line" },
  ] as const;
  const ordered = config.dateBand ? [fields[0], fields[3], fields[1], fields[2]] : fields;
  return ordered.map(field => ({
    ...field,
    style: { ...field.style,
      offsetY: !field.style.layout && field.key === "date" && field.style.offsetY === 30 ? 0 :
        !field.style.layout && field.key === "code" && curved ? 0 : field.style.offsetY,
      layout: (curved || field.style.layout === "grid" || field.style.layout === "vertical" || field.style.layout === "column" ? field.style.layout : undefined) ?? field.layout },
  }));
}

function drawRows(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: TextConfig, color: string, maxWidth: number) {
  ctx.save();
  ctx.font = `${style.fontSize}px ${style.fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = Array.from(text);
  if (style.layout === "vertical" || style.layout === "column") {
    const rows = style.layout === "column" ? chars.length : Math.ceil(Math.sqrt(chars.length));
    const columns = Math.ceil(chars.length / rows);
    const stepX = style.fontSize + (style.lineSpacing ?? 0);
    const stepY = style.fontSize + (style.wordSpacing ?? 0);
    const scale = Math.min(1, maxWidth / ((columns - 1) * stepX + style.fontSize));
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    chars.forEach((char, index) => {
      const column = Math.floor(index / rows);
      ctx.fillText(char, ((columns - 1) / 2 - column) * stepX, (index % rows - (rows - 1) / 2) * stepY);
    });
    ctx.restore();
    return;
  }
  const columns = style.layout === "grid" ? Math.ceil(Math.sqrt(chars.length)) : chars.length;
  const count = Math.ceil(chars.length / columns);
  for (let row = 0; row < count; row++) {
    const line = chars.slice(row * columns, (row + 1) * columns);
    const spacing = style.wordSpacing ?? 0;
    const widths = line.map(char => ctx.measureText(char).width);
    const width = widths.reduce((sum, w) => sum + w, 0) + (line.length - 1) * spacing;
    const scale = Math.min(1, maxWidth / Math.max(1, width));
    const baseline = y + (row - (count - 1) / 2) * (style.fontSize + (style.lineSpacing ?? 0));
    ctx.save();
    ctx.translate(x, baseline);
    ctx.scale(scale, scale);
    let cursor = -width / 2;
    line.forEach((char, index) => {
      ctx.fillText(char, cursor + widths[index] / 2, 0);
      cursor += widths[index] + spacing;
    });
    ctx.restore();
  }
  ctx.restore();
}

function drawTextOnArc(
  ctx: CanvasRenderingContext2D,
  text: string,
  center: { x: number; y: number },
  radii: { x: number; y: number },
  config: {
    fontFamily: string;
    fontSize: number;
    spacing?: number;
    wordSpacing?: number;
    offsetY: number;
  },
  isUpperArc: boolean,
  color: string,
) {
  const chars = [...text];
  const spacing = (config.spacing ?? 2) + (config.wordSpacing ?? 0);

  ctx.save();
  const fontFamily = config.fontFamily;
  ctx.font = `${config.fontSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Use the actual glyph widths: CJK characters are often much wider than
  // Latin characters, so a fixed 0.6em estimate makes adjacent glyphs overlap.
  const widths = chars.map(char => ctx.measureText(char).width);
  // Sample one half-ellipse by arc length so wide ovals keep even glyph spacing.
  const steps = 120;
  const distances = [0];
  for (let i = 1; i <= steps; i++) {
    const mid = (i - 0.5) * Math.PI / steps;
    distances.push(distances[i - 1] + Math.hypot(radii.x * Math.sin(mid), radii.y * Math.cos(mid)) * Math.PI / steps);
  }
  const length = distances[steps];
  const run = widths.reduce((sum, width) => sum + width, 0) + Math.max(0, chars.length - 1) * spacing;
  const scale = Math.min(1, length / Math.max(1, run));
  let cursor = (length - run * scale) / 2;
  let indexOnPath = 1;
  chars.forEach((char, index) => {
    const distance = cursor + widths[index] * scale / 2;
    while (indexOnPath < steps && distances[indexOnPath] < distance) indexOnPath++;
    const fraction = (distance - distances[indexOnPath - 1]) / (distances[indexOnPath] - distances[indexOnPath - 1]);
    const phase = (indexOnPath - 1 + fraction) * Math.PI / steps;
    const angle = isUpperArc ? Math.PI + phase : Math.PI - phase;
    cursor += (widths[index] + spacing) * scale;
    const x = center.x + radii.x * Math.cos(angle);
    const y = center.y + radii.y * Math.sin(angle) + config.offsetY;

    ctx.save();
    ctx.translate(x, y);
    const tangent = Math.atan2(radii.y * Math.cos(angle), -radii.x * Math.sin(angle));
    ctx.rotate(tangent + (isUpperArc ? 0 : Math.PI));
    if (scale < 1) ctx.scale(scale, scale);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  center: { x: number; y: number },
  radius: number,
  color: string,
) {
  const spikes = 5;
  const step = Math.PI / spikes;
  let rotation = -Math.PI / 2;

  ctx.save();
  ctx.beginPath();
  ctx.translate(center.x, center.y);
  ctx.moveTo(0, 0 - radius);

  for (let i = 0; i < spikes; i++) {
    const x = Math.cos(rotation) * radius;
    const y = Math.sin(rotation) * radius;
    ctx.lineTo(x, y);
    rotation += step;

    const innerX = Math.cos(rotation) * (radius / 2);
    const innerY = Math.sin(rotation) * (radius / 2);
    ctx.lineTo(innerX, innerY);
    rotation += step;
  }

  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function createPrng(seedText: string) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h >>> 0) || 0x5ea1cafe;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DISTRESSED_MASK_CACHE_MAX = 32;
const distressedMaskCache = new Map<string, HTMLCanvasElement>();

function getOrCreateDistressedMask(width: number, height: number, seedText: string): HTMLCanvasElement | null {
  const cacheKey = `${width}x${height}:${seedText}`;
  const cached = distressedMaskCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order
    distressedMaskCache.delete(cacheKey);
    distressedMaskCache.set(cacheKey, cached);
    return cached;
  }

  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const mctx = mask.getContext("2d");
  if (!mctx) return null;

  mctx.fillStyle = "#ffffff";
  mctx.fillRect(0, 0, width, height);
  mctx.globalCompositeOperation = "destination-out";

  const rand = createPrng(seedText);
  const area = width * height;
  const minSide = Math.min(width, height);

  // 1. Soft mottled ink-density variation
  const mottles = Math.min(180, Math.max(55, Math.floor(area / 1500)));
  for (let i = 0; i < mottles; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rx = (0.008 + rand() * 0.022) * minSide;
    const ry = rx * (0.55 + rand() * 0.9);
    const alpha = 0.06 + rand() * 0.14;
    mctx.fillStyle = `rgba(0,0,0,${alpha})`;
    mctx.beginPath();
    mctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    mctx.fill();
  }

  // 2. Fine dry-ink paper fiber pinholes
  const specks = Math.min(800, Math.max(220, Math.floor(area / 320)));
  for (let i = 0; i < specks; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = (0.002 + rand() * 0.0048) * minSide;
    const alpha = 0.45 + rand() * 0.55;
    mctx.fillStyle = `rgba(0,0,0,${alpha})`;
    mctx.beginPath();
    mctx.ellipse(cx, cy, r, r * (0.6 + rand() * 0.9), 0, 0, Math.PI * 2);
    mctx.fill();
  }

  // 3. Subtle perimeter wear chips
  for (let i = 0; i < 24; i++) {
    const side = i % 4;
    const t = 0.06 + rand() * 0.88;
    const px = side === 0 || side === 1 ? t * width : side === 2 ? rand() * minSide * 0.02 : width - rand() * minSide * 0.02;
    const py = side === 2 || side === 3 ? t * height : side === 0 ? rand() * minSide * 0.02 : height - rand() * minSide * 0.02;
    const cw = (0.008 + rand() * 0.016) * minSide;
    const ch = (0.006 + rand() * 0.012) * minSide;
    mctx.fillStyle = `rgba(0,0,0,${0.7 + rand() * 0.3})`;
    mctx.beginPath();
    mctx.ellipse(px, py, cw / 2, ch / 2, 0, 0, Math.PI * 2);
    mctx.fill();
  }

  if (distressedMaskCache.size >= DISTRESSED_MASK_CACHE_MAX) {
    const oldestKey = distressedMaskCache.keys().next().value;
    if (oldestKey !== undefined) distressedMaskCache.delete(oldestKey);
  }
  distressedMaskCache.set(cacheKey, mask);
  return mask;
}

function applyDistressedMask(ctx: CanvasRenderingContext2D, width: number, height: number, seedText: string) {
  const mask = getOrCreateDistressedMask(width, height, seedText);
  if (!mask) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
}

let sealScriptFontPromise: Promise<unknown> | null = null;
function ensureSealScriptFontLoaded(): Promise<unknown> {
  if (typeof document === "undefined" || !document.fonts?.load) {
    return Promise.resolve();
  }
  if (!sealScriptFontPromise) {
    sealScriptFontPromise = document.fonts.load('36px "EBAS"').catch(() => {
      sealScriptFontPromise = null;
    });
  }
  return sealScriptFontPromise;
}

const IMAGE_CACHE_MAX = 24;
const imageElementCache = new Map<string, Promise<HTMLImageElement>>();

function loadCachedImage(src: string): Promise<HTMLImageElement> {
  const existing = imageElementCache.get(src);
  if (existing) {
    imageElementCache.delete(src);
    imageElementCache.set(src, existing);
    return existing;
  }

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageElementCache.delete(src);
      reject(new Error("无法加载印章图片"));
    };
    img.src = src;
  });

  if (imageElementCache.size >= IMAGE_CACHE_MAX) {
    const oldestKey = imageElementCache.keys().next().value;
    if (oldestKey !== undefined) imageElementCache.delete(oldestKey);
  }
  imageElementCache.set(src, promise);
  return promise;
}

export async function renderSealToCanvas(seal: SealTemplate, scale = 2): Promise<HTMLCanvasElement> {
  const usesSealScript = [
    seal.config.mainTextConfig?.fontFamily,
    seal.config.subTextConfig?.fontFamily,
    seal.config.codeConfig?.fontFamily,
    seal.config.dateConfig?.fontFamily,
  ].some((font) => font && isSealScriptFont(font));

  if (usesSealScript) {
    await ensureSealScriptFontLoaded();
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(seal.config.width * scale));
  canvas.height = Math.max(1, Math.round(seal.config.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建印章画布");
  let icon: HTMLImageElement | undefined;
  const imageSource = seal.type === "imported" ? seal.config.importedImage :
    seal.config.centerIcon === "custom" ? seal.config.customIcon : undefined;
  if (imageSource) {
    icon = await loadCachedImage(imageSource);
  }
  ctx.scale(scale, scale);
  drawSeal(ctx, seal, icon);
  if (seal.config.distressed && seal.type !== "imported") {
    applyDistressedMask(ctx, canvas.width, canvas.height, `${seal.config.mainText}${seal.config.code ?? ""}`);
  }
  return canvas;
}

const DATA_URL_CACHE_MAX = 48;
const sealDataUrlCache = new Map<string, Promise<string>>();

function getSealRenderCacheKey(seal: SealTemplate, scale: number): string {
  return `${scale}:${seal.type}:${JSON.stringify(seal.config)}`;
}

export async function sealToDataUrl(seal: SealTemplate, options: { scale?: number } = {}) {
  const scale = options.scale ?? 1;
  const cacheKey = getSealRenderCacheKey(seal, scale);
  const cached = sealDataUrlCache.get(cacheKey);
  if (cached) {
    sealDataUrlCache.delete(cacheKey);
    sealDataUrlCache.set(cacheKey, cached);
    return cached;
  }

  const promise = renderSealToCanvas(seal, scale)
    .then((canvas) => canvas.toDataURL("image/png"))
    .catch((err) => {
      sealDataUrlCache.delete(cacheKey);
      throw err;
    });

  if (sealDataUrlCache.size >= DATA_URL_CACHE_MAX) {
    const oldestKey = sealDataUrlCache.keys().next().value;
    if (oldestKey !== undefined) sealDataUrlCache.delete(oldestKey);
  }
  sealDataUrlCache.set(cacheKey, promise);
  return promise;
}
