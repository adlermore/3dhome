import * as THREE from "three";
import { FLOORS } from "./materials";
import type { FloorMaterialId } from "./types";

const S = 512;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** amt < 0 → towards black, amt > 0 → towards white. */
function shade(hex: string, amt: number): string {
  const target = amt < 0 ? 0 : 255;
  const k = Math.min(1, Math.abs(amt));
  const [r, g, b] = rgb(hex).map((c) => Math.round(c + (target - c) * k));
  return `rgb(${r},${g},${b})`;
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

/** Runs a draw call at all 9 tile offsets so strokes wrap seamlessly. */
function wrapped(ctx: Ctx, draw: () => void) {
  for (const dx of [-S, 0, S])
    for (const dy of [-S, 0, S]) {
      ctx.save();
      ctx.translate(dx, dy);
      draw();
      ctx.restore();
    }
}

function planks(ctx: Ctx, color: string, rand: Rand, rows: number, variation: number) {
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * h;
    ctx.fillStyle = shade(color, (rand() - 0.5) * variation);
    ctx.fillRect(0, y, S, h);
    // grain
    for (let g = 0; g < 9; g++) {
      ctx.strokeStyle = `rgba(${rand() > 0.5 ? "0,0,0" : "255,255,255"},${0.03 + rand() * 0.05})`;
      ctx.lineWidth = 0.5 + rand() * 1.2;
      const gy = y + rand() * h;
      const wobble = (rand() - 0.5) * 5;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(S / 3, gy + wobble, (2 * S) / 3, gy - wobble, S, gy);
      ctx.stroke();
    }
    // plank end joint
    const jx = Math.floor(rand() * S);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(jx, y, 1.5, h);
    // row seam
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(0, y, S, 1.5);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, y + 1.5, S, 1);
  }
}

function parquet(ctx: Ctx, color: string, rand: Rand) {
  const cells = 4;
  const c = S / cells;
  const strips = 4;
  const w = c / strips;
  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      const horizontal = (i + j) % 2 === 0;
      for (let k = 0; k < strips; k++) {
        ctx.fillStyle = shade(color, (rand() - 0.5) * 0.3);
        const x = i * c + (horizontal ? 0 : k * w);
        const y = j * c + (horizontal ? k * w : 0);
        const sw = horizontal ? c : w;
        const sh = horizontal ? w : c;
        ctx.fillRect(x, y, sw, sh);
        ctx.strokeStyle = "rgba(0,0,0,0.25)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, sw - 1, sh - 1);
      }
    }
}

function tiles(ctx: Ctx, color: string, rand: Rand, n: number, checker: boolean) {
  const c = S / n;
  const alt = luminance(color) > 0.5 ? "#2c2c2e" : "#f1eee8";
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const base = checker && (i + j) % 2 === 1 ? alt : color;
      ctx.fillStyle = shade(base, (rand() - 0.5) * 0.06);
      ctx.fillRect(i * c, j * c, c, c);
    }
  ctx.fillStyle = luminance(color) > 0.35 ? "rgba(60,58,54,0.4)" : "rgba(230,230,230,0.3)";
  for (let i = 0; i < n; i++) {
    ctx.fillRect(i * c - 1, 0, 2, S);
    ctx.fillRect(0, i * c - 1, S, 2);
  }
  ctx.fillRect(S - 1, 0, 1, S);
  ctx.fillRect(0, S - 1, S, 1);
}

function blotches(ctx: Ctx, rand: Rand, count: number, rMin: number, rMax: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = rMin + rand() * (rMax - rMin);
    const tone = rand() > 0.5 ? "255,255,255" : "0,0,0";
    wrapped(ctx, () => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${tone},${alpha})`);
      g.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
}

function marble(ctx: Ctx, color: string, rand: Rand) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, rand, 40, 40, 160, 0.05);
  const vein = luminance(color) > 0.4 ? "70,72,78" : "235,232,225";
  for (let v = 0; v < 8; v++) {
    let x = rand() * S;
    let y = rand() * S;
    let ang = rand() * Math.PI * 2;
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 55; s++) {
      ang += (rand() - 0.5) * 0.7;
      x += Math.cos(ang) * 11;
      y += Math.sin(ang) * 11;
      pts.push([x, y]);
    }
    const width = 0.5 + rand() * 1.8;
    const alpha = 0.12 + rand() * 0.25;
    wrapped(ctx, () => {
      ctx.strokeStyle = `rgba(${vein},${alpha})`;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    });
  }
  ctx.fillStyle = "rgba(60,58,54,0.22)";
  ctx.fillRect(0, 0, S, 1);
  ctx.fillRect(0, 0, 1, S);
  ctx.fillRect(0, S / 2, S, 1);
  ctx.fillRect(S / 2, 0, 1, S);
}

function concrete(ctx: Ctx, color: string, rand: Rand) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);
  blotches(ctx, rand, 220, 12, 90, 0.035);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? "0,0,0" : "255,255,255"},${rand() * 0.09})`;
    ctx.fillRect(rand() * S, rand() * S, 1.4, 1.4);
  }
}

function carpet(ctx: Ctx, color: string, rand: Rand) {
  const [r, g, b] = rgb(color);
  const img = ctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const n = (rand() - 0.5) * 46;
    img.data[i * 4] = r + n;
    img.data[i * 4 + 1] = g + n;
    img.data[i * 4 + 2] = b + n;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function draw(id: FloorMaterialId, color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  const rand = mulberry32(id.length * 7919 + 13);
  switch (id) {
    case "oak":
      planks(ctx, color, rand, 8, 0.28);
      break;
    case "walnut":
      planks(ctx, color, rand, 8, 0.34);
      break;
    case "laminate":
      planks(ctx, color, rand, 8, 0.12);
      break;
    case "parquet":
      parquet(ctx, color, rand);
      break;
    case "tile":
      tiles(ctx, color, rand, 2, false);
      break;
    case "checker":
      tiles(ctx, color, rand, 4, true);
      break;
    case "marble":
      marble(ctx, color, rand);
      break;
    case "concrete":
      concrete(ctx, color, rand);
      break;
    case "carpet":
      carpet(ctx, color, rand);
      break;
  }
  return canvas;
}

const canvases = new Map<string, HTMLCanvasElement>();
const textures = new Map<string, THREE.CanvasTexture>();
const previews = new Map<string, string>();

export const floorKey = (id: FloorMaterialId, color: string) => `${id}|${color.toLowerCase()}`;

/** One drawing per finish, shared by the 3D texture and the UI thumbnail. */
function canvasFor(id: FloorMaterialId, color: string): HTMLCanvasElement {
  const key = floorKey(id, color);
  let canvas = canvases.get(key);
  if (!canvas) {
    canvas = draw(id, color);
    if (canvases.size >= 48) canvases.delete(canvases.keys().next().value!);
    canvases.set(key, canvas);
  }
  return canvas;
}

export function getFloorTexture(id: FloorMaterialId, color: string): THREE.CanvasTexture {
  const key = floorKey(id, color);
  let tex = textures.get(key);
  if (!tex) {
    tex = new THREE.CanvasTexture(canvasFor(id, color));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    // Floor UVs are in metres, so repeat converts metres → texture tiles.
    const size = FLOORS[id].size;
    tex.repeat.set(1 / size, 1 / size);
    textures.set(key, tex);
  }
  return tex;
}

/** Frees textures no room uses any more (colour pickers create many). */
export function pruneFloorTextures(inUse: Set<string>) {
  for (const [key, tex] of textures) {
    if (!inUse.has(key)) {
      tex.dispose();
      textures.delete(key);
    }
  }
}

export function getFloorPreview(id: FloorMaterialId, color: string): string {
  const key = floorKey(id, color);
  let url = previews.get(key);
  if (!url) {
    const small = document.createElement("canvas");
    small.width = small.height = 192;
    small.getContext("2d")!.drawImage(canvasFor(id, color), 0, 0, 192, 192);
    url = small.toDataURL("image/jpeg", 0.86);
    if (previews.size > 120) previews.clear();
    previews.set(key, url);
  }
  return url;
}
