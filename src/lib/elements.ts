import type { ElementId, RoomType } from "./types";

type L = { hy: string; ru: string };

/**
 * What a part is made of. "main" takes the element's own colour (the one the
 * user can change) and "main2" a tone of it; the rest are fixed.
 */
export type MatId =
  | "main"
  | "main2"
  | "white"
  | "steel"
  | "chrome"
  | "black"
  | "dark"
  | "wood"
  | "linen"
  | "stone"
  | "glass"
  | "mirror"
  | "leaf"
  | "clay"
  | "shade";

export interface Part {
  g: "box" | "rbox" | "cyl" | "ball";
  /** Width, height, depth. A cylinder stands on its axis: [diameter, height, diameter]. */
  s: [number, number, number];
  /** Centre, in the element's own space: x across its width, y up from the floor, z out of its front. */
  p: [number, number, number];
  m: MatId;
  /** Edge radius of a rounded box. */
  r?: number;
  rot?: [number, number, number];
}

/** A box whose underside is at height y; `r` rounds its edges. */
const box = (m: MatId, w: number, h: number, d: number, x = 0, y = 0, z = 0, r?: number): Part => ({
  g: r ? "rbox" : "box",
  s: [w, h, d],
  p: [x, y + h / 2, z],
  m,
  r,
});
/** An upright cylinder whose underside is at height y; `dz` makes it oval. */
const cyl = (m: MatId, dia: number, h: number, x = 0, y = 0, z = 0, dz = dia): Part => ({
  g: "cyl",
  s: [dia, h, dz],
  p: [x, y + h / 2, z],
  m,
});
/** A cylinder lying front to back (a porthole, a knob), centred on x/y/z. */
const disc = (m: MatId, dia: number, len: number, x: number, y: number, z: number): Part => ({
  g: "cyl",
  s: [dia, len, dia],
  p: [x, y, z],
  m,
  rot: [Math.PI / 2, 0, 0],
});
/** A cylinder lying left to right (a rail), centred on x/y/z. */
const bar = (m: MatId, dia: number, len: number, x: number, y: number, z: number): Part => ({
  g: "cyl",
  s: [dia, len, dia],
  p: [x, y, z],
  m,
  rot: [0, 0, Math.PI / 2],
});
const ball = (m: MatId, w: number, h: number, d: number, x: number, y: number, z: number): Part => ({
  g: "ball",
  s: [w, h, d],
  p: [x, y, z],
  m,
});
/** The part and its mirror image left to right. */
const pair = (p: Part): Part[] => [p, { ...p, p: [-p.p[0], p.p[1], p.p[2]] }];
/** The part at all four corners ±x, ±z. */
const four = (p: Part): Part[] => [
  ...pair(p),
  ...pair({ ...p, p: [p.p[0], p.p[1], -p.p[2]] }),
];
const row = (xs: number[], make: (x: number) => Part): Part[] => xs.map(make);

export type ElementGroupId = "furniture" | "kitchen" | "bathroom" | "heating" | "lighting";

/** Remont.am catalogue departments the elements are sold in (`/catalog?dept=…`), under the site's own names. */
export const DEPTS = {
  furniture: { hy: "Կահույք և պահեստավորում", ru: "Мебель и хранение" },
  kitchen: { hy: "Խոհանոց և տեխնիկա", ru: "Кухня и техника" },
  plumbing: { hy: "Սանտեխնիկա", ru: "Сантехника" },
  bathroom: { hy: "Լոգասենյակ", ru: "Ванная комната" },
  heating: { hy: "Ջեռուցում և կլիմա", ru: "Отопление и климат" },
  lighting: { hy: "Լուսավորություն", ru: "Освещение" },
} satisfies Record<string, L>;
export type DeptId = keyof typeof DEPTS;

export const ELEMENT_GROUPS: { id: ElementGroupId; label: L; dept: DeptId }[] = [
  { id: "furniture", label: DEPTS.furniture, dept: "furniture" },
  { id: "kitchen", label: DEPTS.kitchen, dept: "kitchen" },
  { id: "bathroom", label: { hy: "Լոգասենյակ և սանտեխնիկա", ru: "Ванная и сантехника" }, dept: "plumbing" },
  { id: "heating", label: DEPTS.heating, dept: "heating" },
  { id: "lighting", label: DEPTS.lighting, dept: "lighting" },
];

export interface ElementDef {
  id: ElementId;
  group: ElementGroupId;
  label: L;
  dept: DeptId;
  /** Footprint width (along the wall) and depth, and height, in metres. */
  w: number;
  d: number;
  h: number;
  /** Height of the underside above the floor, for things hung on a wall; "ceiling" hangs it from the ceiling. */
  lift?: number | "ceiling";
  /** While dragged: `wall` turns its back to a wall it comes near, `hung` is always on one, `free` stands anywhere. */
  place: "wall" | "hung" | "free";
  /** Where it lands when added: packed along a wall from the corner, centred on a wall, or mid-room. */
  anchor: "corner" | "middle" | "centre";
  /** Goes above one of these when the room has it — a hood over the hob. */
  over?: ElementId[];
  /** Looks for a window to sit under first. */
  underWindow?: boolean;
  /** Elbow room kept free at each side when a place is being found for it. */
  clear?: number;
  /** Needs the wall above it as well — a hood goes there — so it never stands under a window. */
  wallAbove?: boolean;
  color: string;
  tints: string[];
  roughness?: number;
  metalness?: number;
  /** Room types it belongs in, most likely first. */
  rooms: RoomType[];
  parts: Part[];
}

const FABRIC = ["#9a958c", "#c9bfae", "#5b7691", "#7f8463", "#4a4a4c"];
const WOOD = ["#c79a63", "#dcb98a", "#8f6238", "#6b4630", "#efeadf"];
const FRONTS = ["#e9e4da", "#f4f1ea", "#a9b49a", "#5b7691", "#4a4a4c"];
const ENAMEL = ["#f3f2ee", "#d9dbdc", "#b9bcbf", "#4a4a4c", "#1e1e20"];
const METAL = ["#c6c9cb", "#f3f2ee", "#b08d57", "#4a4a4c", "#1e1e20"];

/** A kitchen base unit: plinth, carcass with two doors, worktop. */
const baseUnit = (w: number): Part[] => [
  box("dark", w, 0.1, 0.5, 0, 0, -0.03),
  box("main", w, 0.76, 0.56, 0, 0.1, -0.02),
  box("stone", w, 0.04, 0.6, 0, 0.86, 0),
];
/** A pair of doors on a front at depth z: the gap between them and two handles, at the top or the bottom edge. */
const doors = (y: number, h: number, z: number, handles: "top" | "bottom" = "top"): Part[] => [
  box("dark", 0.005, h, 0.006, 0, y, z),
  ...pair(box("steel", 0.012, 0.14, 0.02, 0.045, handles === "top" ? y + h - 0.2 : y + 0.05, z + 0.011)),
];
const burners = (y: number): Part[] => [
  ...four(cyl("steel", 0.12, 0.012, 0.14, y, 0.12)),
  ...four(cyl("black", 0.06, 0.016, 0.14, y, 0.12)),
];

const DEFS: ElementDef[] = [
  /* ── furniture and storage ─────────────────────────────────────────── */
  {
    id: "sofa",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Բազմոց", ru: "Диван" },
    w: 2.1,
    d: 0.92,
    h: 0.82,
    place: "wall",
    anchor: "middle",
    color: "#9a958c",
    tints: FABRIC,
    roughness: 0.95,
    rooms: ["living"],
    parts: [
      ...four(cyl("dark", 0.05, 0.08, 0.96, 0, 0.37)),
      box("main", 2.1, 0.3, 0.9, 0, 0.08, 0, 0.05),
      ...pair(box("main", 0.22, 0.54, 0.9, 0.94, 0.08, 0, 0.07)),
      box("main", 1.68, 0.44, 0.24, 0, 0.36, -0.33, 0.08),
      ...pair(box("main2", 0.82, 0.15, 0.64, 0.415, 0.36, 0.11, 0.05)),
      ...pair(box("main2", 0.8, 0.3, 0.16, 0.415, 0.5, -0.14, 0.07)),
    ],
  },
  {
    id: "armchair",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Բազկաթոռ", ru: "Кресло" },
    w: 0.9,
    d: 0.88,
    h: 0.8,
    place: "wall",
    anchor: "corner",
    color: "#c9bfae",
    tints: FABRIC,
    roughness: 0.95,
    rooms: ["living", "bedroom"],
    parts: [
      ...four(cyl("dark", 0.05, 0.08, 0.38, 0, 0.37)),
      box("main", 0.9, 0.3, 0.86, 0, 0.08, 0, 0.05),
      ...pair(box("main", 0.18, 0.5, 0.86, 0.36, 0.08, 0, 0.07)),
      box("main", 0.54, 0.44, 0.22, 0, 0.36, -0.32, 0.08),
      box("main2", 0.52, 0.15, 0.62, 0, 0.36, 0.1, 0.05),
      box("main2", 0.5, 0.28, 0.15, 0, 0.5, -0.14, 0.07),
    ],
  },
  {
    id: "coffee",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Սուրճի սեղան", ru: "Журнальный стол" },
    w: 1,
    d: 0.55,
    h: 0.4,
    place: "free",
    anchor: "centre",
    color: "#8f6238",
    tints: WOOD,
    roughness: 0.55,
    rooms: ["living"],
    parts: [
      box("main", 1, 0.035, 0.55, 0, 0.365, 0, 0.012),
      box("main", 0.88, 0.02, 0.43, 0, 0.12, 0),
      ...four(box("dark", 0.03, 0.365, 0.03, 0.46, 0, 0.235)),
    ],
  },
  {
    id: "tv",
    group: "furniture",
    dept: "furniture",
    label: { hy: "TV տակդիր", ru: "ТВ-тумба" },
    w: 1.6,
    d: 0.42,
    h: 1.26,
    place: "wall",
    anchor: "middle",
    color: "#efeadf",
    tints: WOOD,
    roughness: 0.55,
    rooms: ["living", "bedroom"],
    parts: [
      ...four(cyl("dark", 0.035, 0.1, 0.72, 0, 0.15)),
      box("main", 1.6, 0.36, 0.42, 0, 0.1, 0, 0.012),
      ...pair(box("dark", 0.006, 0.32, 0.006, 0.267, 0.12, 0.209)),
      box("black", 0.46, 0.012, 0.2, 0, 0.46, -0.04),
      box("black", 0.08, 0.09, 0.03, 0, 0.472, -0.06),
      box("black", 1.24, 0.72, 0.035, 0, 0.54, -0.06, 0.012),
    ],
  },
  {
    id: "bed",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Երկտեղանի մահճակալ", ru: "Двуспальная кровать" },
    w: 1.72,
    d: 2.12,
    h: 0.96,
    place: "wall",
    anchor: "middle",
    color: "#b9a48a",
    tints: ["#b9a48a", "#9a958c", "#5b7691", "#7f8463", "#4a4a4c"],
    roughness: 0.95,
    rooms: ["bedroom"],
    parts: [
      ...four(box("dark", 0.06, 0.06, 0.06, 0.78, 0, 0.96)),
      box("main", 1.72, 0.26, 2.04, 0, 0.06, 0.04, 0.03),
      box("main", 1.72, 0.96, 0.09, 0, 0, -1.015, 0.03),
      box("linen", 1.6, 0.2, 1.96, 0, 0.32, 0.04, 0.07),
      ...pair(box("white", 0.62, 0.11, 0.4, 0.4, 0.52, -0.66, 0.05)),
      box("main2", 1.64, 0.05, 1.25, 0, 0.5, 0.415, 0.025),
    ],
  },
  {
    id: "bedside",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Մահճակալի պահարան", ru: "Прикроватная тумба" },
    w: 0.45,
    d: 0.4,
    h: 0.84,
    place: "wall",
    anchor: "corner",
    color: "#dcb98a",
    tints: WOOD,
    roughness: 0.55,
    rooms: ["bedroom"],
    parts: [
      ...four(cyl("dark", 0.03, 0.1, 0.19, 0, 0.165)),
      box("main", 0.45, 0.38, 0.4, 0, 0.1, 0, 0.012),
      box("dark", 0.41, 0.005, 0.006, 0, 0.288, 0.199),
      box("steel", 0.07, 0.012, 0.014, 0, 0.375, 0.205),
      box("steel", 0.07, 0.012, 0.014, 0, 0.2, 0.205),
      cyl("dark", 0.1, 0.015, 0, 0.48, 0),
      cyl("steel", 0.014, 0.18, 0, 0.495, 0),
      cyl("shade", 0.18, 0.15, 0, 0.67, 0),
    ],
  },
  {
    id: "wardrobe",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Հագուստի պահարան", ru: "Шкаф" },
    w: 1.6,
    d: 0.6,
    h: 2.2,
    place: "wall",
    anchor: "corner",
    color: "#efeadf",
    tints: ["#efeadf", "#dcb98a", "#8f6238", "#a9b49a", "#4a4a4c"],
    roughness: 0.6,
    rooms: ["bedroom", "hallway"],
    parts: [
      box("dark", 1.56, 0.06, 0.56, 0, 0, -0.01),
      box("main", 1.6, 2.14, 0.6, 0, 0.06, 0, 0.008),
      ...pair(box("dark", 0.006, 2.1, 0.006, 0.267, 0.08, 0.299)),
      ...row([-0.31, -0.225, 0.31], (x) => box("steel", 0.014, 0.32, 0.022, x, 0.95, 0.31)),
    ],
  },
  {
    id: "desk",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Գրասեղան", ru: "Письменный стол" },
    w: 1.2,
    d: 0.6,
    h: 0.75,
    place: "wall",
    anchor: "corner",
    color: "#c79a63",
    tints: WOOD,
    roughness: 0.55,
    rooms: ["bedroom", "other", "living"],
    parts: [
      box("main", 1.2, 0.035, 0.6, 0, 0.715, 0, 0.012),
      box("dark", 0.035, 0.715, 0.035, -0.56, 0, 0.26),
      box("dark", 0.035, 0.715, 0.035, -0.56, 0, -0.26),
      box("dark", 0.34, 0.06, 0.5, 0.39, 0, 0),
      box("main", 0.38, 0.655, 0.54, 0.39, 0.06, 0, 0.008),
      box("dark", 0.34, 0.005, 0.006, 0.39, 0.28, 0.269),
      box("dark", 0.34, 0.005, 0.006, 0.39, 0.5, 0.269),
    ],
  },
  {
    id: "shelf",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Գրադարակ", ru: "Стеллаж" },
    w: 0.9,
    d: 0.32,
    h: 1.9,
    place: "wall",
    anchor: "corner",
    color: "#dcb98a",
    tints: WOOD,
    roughness: 0.55,
    rooms: ["living", "other", "storage", "bedroom"],
    parts: [
      ...pair(box("main", 0.025, 1.9, 0.32, 0.4375, 0, 0)),
      box("main2", 0.85, 1.84, 0.012, 0, 0.04, -0.154),
      ...[0.04, 0.41, 0.78, 1.15, 1.52, 1.875].map((y) => box("main", 0.85, 0.025, 0.3, 0, y, 0.004)),
      box("clay", 0.2, 0.24, 0.19, -0.27, 0.435, 0.02),
      box("linen", 0.14, 0.2, 0.19, -0.08, 0.435, 0.02),
      box("dark", 0.26, 0.22, 0.19, 0.2, 0.805, 0.02),
      box("leaf", 0.16, 0.25, 0.19, -0.29, 1.175, 0.02),
      box("linen", 0.22, 0.19, 0.19, -0.08, 1.175, 0.02),
      box("steel", 0.18, 0.2, 0.19, 0.25, 1.545, 0.02),
    ],
  },
  {
    id: "table",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Ճաշասեղան", ru: "Обеденный стол" },
    w: 1.4,
    d: 0.8,
    h: 0.75,
    place: "free",
    anchor: "centre",
    color: "#c79a63",
    tints: WOOD,
    roughness: 0.5,
    rooms: ["kitchen", "living"],
    parts: [
      box("main", 1.4, 0.04, 0.8, 0, 0.71, 0, 0.014),
      ...four(box("main2", 0.055, 0.71, 0.055, 0.63, 0, 0.33)),
    ],
  },
  {
    id: "chair",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Աթոռ", ru: "Стул" },
    w: 0.44,
    d: 0.48,
    h: 0.86,
    place: "free",
    anchor: "centre",
    color: "#7f8463",
    tints: FABRIC,
    roughness: 0.9,
    rooms: ["kitchen", "living"],
    parts: [
      ...four(box("wood", 0.03, 0.43, 0.03, 0.19, 0, 0.2)),
      box("main", 0.44, 0.05, 0.44, 0, 0.43, 0.02, 0.02),
      box("main", 0.42, 0.38, 0.035, 0, 0.48, -0.215, 0.015),
    ],
  },
  {
    id: "rug",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Գորգ", ru: "Ковёр" },
    w: 2,
    d: 1.4,
    h: 0.02,
    place: "free",
    anchor: "centre",
    color: "#c9bfae",
    tints: ["#c9bfae", "#9a958c", "#5b7691", "#a9b49a", "#b9785a"],
    roughness: 1,
    rooms: ["living", "bedroom"],
    parts: [box("main", 2, 0.012, 1.4), box("main2", 1.72, 0.004, 1.12, 0, 0.012, 0)],
  },
  {
    id: "plant",
    group: "furniture",
    dept: "furniture",
    label: { hy: "Բույս", ru: "Растение" },
    w: 0.5,
    d: 0.5,
    h: 1.3,
    place: "free",
    anchor: "corner",
    color: "#efeadf",
    tints: ["#efeadf", "#b9785a", "#9a958c", "#4a4a4c", "#5b7691"],
    roughness: 0.7,
    rooms: ["living", "balcony", "bedroom"],
    parts: [
      cyl("main", 0.3, 0.3),
      cyl("dark", 0.26, 0.012, 0, 0.294, 0),
      cyl("wood", 0.03, 0.4, 0, 0.3, 0),
      ball("leaf", 0.56, 0.6, 0.56, 0, 0.92, 0),
      ball("leaf", 0.36, 0.38, 0.36, 0.14, 1.11, 0.08),
      ball("leaf", 0.32, 0.32, 0.32, -0.15, 0.7, -0.1),
    ],
  },

  /* ── kitchen and appliances ────────────────────────────────────────── */
  {
    id: "cabinet",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Խոհանոցի պահարան", ru: "Кухонная тумба" },
    w: 0.6,
    d: 0.6,
    h: 0.9,
    place: "wall",
    anchor: "corner",
    color: "#e9e4da",
    tints: FRONTS,
    roughness: 0.5,
    rooms: ["kitchen"],
    parts: [...baseUnit(0.6), ...doors(0.12, 0.72, 0.259)],
  },
  {
    id: "sink",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Խոհանոցի լվացարան", ru: "Мойка со смесителем" },
    w: 0.8,
    d: 0.6,
    h: 0.9,
    place: "wall",
    anchor: "corner",
    color: "#e9e4da",
    tints: FRONTS,
    roughness: 0.5,
    rooms: ["kitchen"],
    parts: [
      ...baseUnit(0.8),
      ...doors(0.12, 0.72, 0.259),
      box("steel", 0.5, 0.006, 0.4, 0, 0.9, 0.03),
      box("dark", 0.42, 0.004, 0.32, 0, 0.906, 0.03),
      cyl("chrome", 0.03, 0.26, 0, 0.9, -0.22),
      box("chrome", 0.024, 0.024, 0.18, 0, 1.136, -0.14),
    ],
  },
  {
    id: "hob",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Գազօջախ և ջեռոց", ru: "Панель и духовка" },
    w: 0.6,
    d: 0.6,
    h: 0.9,
    place: "wall",
    anchor: "corner",
    wallAbove: true,
    color: "#e9e4da",
    tints: FRONTS,
    roughness: 0.5,
    rooms: ["kitchen"],
    parts: [
      ...baseUnit(0.6),
      box("black", 0.56, 0.008, 0.5, 0, 0.9, 0),
      ...burners(0.908),
      box("black", 0.54, 0.5, 0.012, 0, 0.2, 0.262),
      box("steel", 0.44, 0.018, 0.03, 0, 0.72, 0.275),
      box("steel", 0.54, 0.06, 0.012, 0, 0.775, 0.262),
    ],
  },
  {
    id: "stove",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Գազօջախ", ru: "Газовая плита" },
    w: 0.6,
    d: 0.6,
    h: 0.88,
    place: "wall",
    anchor: "corner",
    wallAbove: true,
    color: "#f3f2ee",
    tints: ENAMEL,
    roughness: 0.35,
    rooms: ["kitchen"],
    parts: [
      box("main", 0.6, 0.83, 0.58, 0, 0.02, -0.01, 0.012),
      box("main", 0.6, 0.03, 0.03, 0, 0.85, -0.285),
      box("black", 0.58, 0.012, 0.54, 0, 0.85, 0),
      ...burners(0.862),
      box("black", 0.5, 0.44, 0.012, 0, 0.16, 0.282),
      box("steel", 0.46, 0.018, 0.03, 0, 0.64, 0.295),
      ...row([-0.18, -0.06, 0.06, 0.18], (x) => disc("steel", 0.035, 0.02, x, 0.76, 0.288)),
    ],
  },
  {
    id: "fridge",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Սառնարան", ru: "Холодильник" },
    w: 0.6,
    d: 0.66,
    h: 1.85,
    place: "wall",
    anchor: "corner",
    color: "#d9dbdc",
    tints: ENAMEL,
    roughness: 0.38,
    metalness: 0.25,
    rooms: ["kitchen"],
    parts: [
      box("main", 0.6, 1.83, 0.6, 0, 0.02, -0.03, 0.015),
      box("main", 0.59, 1.1, 0.045, 0, 0.03, 0.2925, 0.012),
      box("main", 0.59, 0.68, 0.045, 0, 1.15, 0.2925, 0.012),
      box("steel", 0.02, 0.36, 0.03, -0.245, 0.72, 0.33),
      box("steel", 0.02, 0.3, 0.03, -0.245, 1.2, 0.33),
    ],
  },
  {
    id: "hood",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Օդաքարշ", ru: "Вытяжка" },
    w: 0.6,
    d: 0.48,
    h: 0.62,
    lift: 1.5,
    place: "hung",
    anchor: "corner",
    over: ["hob", "stove"],
    color: "#c6c9cb",
    tints: METAL,
    roughness: 0.35,
    metalness: 0.8,
    rooms: ["kitchen"],
    parts: [box("main", 0.6, 0.06, 0.48, 0, 0, 0, 0.012), box("main", 0.26, 0.56, 0.24, 0, 0.06, -0.12)],
  },
  {
    id: "wallcab",
    group: "kitchen",
    dept: "kitchen",
    label: { hy: "Կախովի պահարան", ru: "Навесной шкаф" },
    w: 0.6,
    d: 0.35,
    h: 0.72,
    lift: 1.42,
    place: "hung",
    anchor: "corner",
    over: ["cabinet", "sink"],
    color: "#e9e4da",
    tints: FRONTS,
    roughness: 0.5,
    rooms: ["kitchen"],
    parts: [box("main", 0.6, 0.72, 0.35, 0, 0, 0, 0.008), ...doors(0.02, 0.68, 0.174, "bottom")],
  },

  /* ── bathroom and plumbing ─────────────────────────────────────────── */
  {
    id: "bathtub",
    group: "bathroom",
    dept: "plumbing",
    label: { hy: "Լոգարան", ru: "Ванна" },
    w: 1.7,
    d: 0.75,
    h: 0.6,
    place: "wall",
    anchor: "corner",
    color: "#f4f3ef",
    tints: ["#f4f3ef", "#e8dfd0", "#cfd3d1", "#4a4a4c", "#1e1e20"],
    roughness: 0.25,
    rooms: ["bathroom"],
    parts: [
      box("main", 1.7, 0.6, 0.08, 0, 0, 0.335, 0.035),
      box("main", 1.7, 0.6, 0.08, 0, 0, -0.335, 0.035),
      ...pair(box("main", 0.08, 0.6, 0.6, 0.81, 0, 0, 0.035)),
      box("main", 1.56, 0.16, 0.6),
      cyl("chrome", 0.03, 0.12, -0.81, 0.6, 0),
      box("chrome", 0.1, 0.024, 0.03, -0.76, 0.7, 0),
    ],
  },
  {
    id: "shower",
    group: "bathroom",
    dept: "plumbing",
    label: { hy: "Ցնցուղի խցիկ", ru: "Душевая кабина" },
    w: 0.9,
    d: 0.9,
    h: 2,
    place: "wall",
    anchor: "corner",
    color: "#c6c9cb",
    tints: METAL,
    roughness: 0.35,
    metalness: 0.8,
    rooms: ["bathroom"],
    parts: [
      box("white", 0.9, 0.08, 0.9, 0, 0, 0, 0.025),
      box("glass", 0.86, 1.9, 0.012, 0, 0.08, 0.44),
      ...pair(box("glass", 0.012, 1.9, 0.86, 0.44, 0.08, 0)),
      ...pair(box("main", 0.022, 1.92, 0.022, 0.44, 0.08, 0.44)),
      box("main", 0.9, 0.022, 0.022, 0, 1.978, 0.44),
      ...pair(box("main", 0.022, 0.022, 0.88, 0.44, 1.978, 0)),
      cyl("chrome", 0.022, 1.6, 0, 0.4, -0.4),
      box("chrome", 0.02, 0.02, 0.2, 0, 1.98, -0.31),
      cyl("chrome", 0.2, 0.02, 0, 1.955, -0.2),
    ],
  },
  {
    id: "toilet",
    group: "bathroom",
    dept: "plumbing",
    label: { hy: "Զուգարանակոնք", ru: "Унитаз" },
    w: 0.38,
    d: 0.68,
    h: 0.82,
    place: "wall",
    anchor: "corner",
    clear: 0.15,
    color: "#f4f3ef",
    tints: ["#f4f3ef", "#e8dfd0", "#cfd3d1", "#4a4a4c", "#1e1e20"],
    roughness: 0.22,
    rooms: ["bathroom"],
    parts: [
      box("main", 0.36, 0.36, 0.17, 0, 0.42, -0.255, 0.03),
      box("main", 0.37, 0.03, 0.18, 0, 0.775, -0.255, 0.012),
      cyl("chrome", 0.04, 0.008, 0, 0.805, -0.255),
      box("main", 0.22, 0.38, 0.4, 0, 0, -0.02, 0.07),
      cyl("main", 0.36, 0.08, 0, 0.34, 0.1, 0.46),
      cyl("main2", 0.37, 0.022, 0, 0.42, 0.1, 0.47),
    ],
  },
  {
    id: "basin",
    group: "bathroom",
    dept: "plumbing",
    label: { hy: "Լվացարան պահարանով", ru: "Раковина с тумбой" },
    w: 0.6,
    d: 0.46,
    h: 0.86,
    place: "wall",
    anchor: "corner",
    clear: 0.06,
    color: "#dcb98a",
    tints: ["#dcb98a", "#efeadf", "#8f6238", "#a9b49a", "#4a4a4c"],
    roughness: 0.55,
    rooms: ["bathroom"],
    parts: [
      box("main", 0.58, 0.5, 0.42, 0, 0.28, -0.02, 0.012),
      box("steel", 0.1, 0.012, 0.014, 0, 0.66, 0.197),
      box("white", 0.6, 0.08, 0.46, 0, 0.78, 0, 0.025),
      cyl("stone", 0.36, 0.006, 0, 0.857, 0.03, 0.25),
      cyl("chrome", 0.028, 0.12, 0, 0.86, -0.16),
      box("chrome", 0.022, 0.022, 0.12, 0, 0.96, -0.11),
      box("mirror", 0.56, 0.7, 0.02, 0, 1.15, -0.215),
    ],
  },
  {
    id: "washer",
    group: "bathroom",
    dept: "bathroom",
    label: { hy: "Լվացքի մեքենա", ru: "Стиральная машина" },
    w: 0.6,
    d: 0.56,
    h: 0.85,
    place: "wall",
    anchor: "corner",
    color: "#f3f2ee",
    tints: ENAMEL,
    roughness: 0.35,
    rooms: ["bathroom", "kitchen"],
    parts: [
      box("main", 0.6, 0.85, 0.54, 0, 0, -0.01, 0.02),
      disc("steel", 0.36, 0.03, 0, 0.4, 0.262),
      disc("black", 0.27, 0.036, 0, 0.4, 0.264),
      box("dark", 0.56, 0.09, 0.008, 0, 0.74, 0.262),
      disc("steel", 0.05, 0.024, 0.2, 0.785, 0.268),
    ],
  },
  {
    id: "towelrail",
    group: "bathroom",
    dept: "plumbing",
    label: { hy: "Սրբիչի չորանոց", ru: "Полотенцесушитель" },
    w: 0.5,
    d: 0.1,
    h: 0.8,
    lift: 0.9,
    place: "hung",
    anchor: "corner",
    color: "#e3e6e8",
    tints: ["#e3e6e8", "#f3f2ee", "#b08d57", "#4a4a4c", "#1e1e20"],
    roughness: 0.15,
    metalness: 1,
    rooms: ["bathroom"],
    parts: [
      ...pair(cyl("main", 0.024, 0.8, 0.24, 0, 0)),
      ...[0.08, 0.22, 0.36, 0.5, 0.64, 0.74].map((y) => bar("main", 0.018, 0.48, 0, y, 0)),
      box("linen", 0.36, 0.3, 0.03, 0, 0.36, 0.025, 0.012),
    ],
  },

  /* ── heating and climate ───────────────────────────────────────────── */
  {
    id: "radiator",
    group: "heating",
    dept: "heating",
    label: { hy: "Ջեռուցման մարտկոց", ru: "Радиатор" },
    w: 1,
    d: 0.1,
    h: 0.56,
    lift: 0.12,
    place: "hung",
    anchor: "middle",
    underWindow: true,
    color: "#f3f2ee",
    tints: ENAMEL,
    roughness: 0.35,
    rooms: ["living", "bedroom", "kitchen"],
    parts: [
      ...Array.from({ length: 10 }, (_, i) => box("main", 0.085, 0.56, 0.085, -0.45 + i * 0.1, 0, 0, 0.025)),
      bar("main", 0.04, 0.98, 0, 0.06, 0),
      bar("main", 0.04, 0.98, 0, 0.5, 0),
    ],
  },
  {
    id: "boiler",
    group: "heating",
    dept: "heating",
    label: { hy: "Ջեռուցման կաթսա", ru: "Отопительный котёл" },
    w: 0.44,
    d: 0.32,
    h: 0.84,
    lift: 1.1,
    place: "hung",
    anchor: "corner",
    color: "#f3f2ee",
    tints: ENAMEL,
    roughness: 0.35,
    rooms: ["kitchen", "bathroom", "storage"],
    parts: [
      box("main", 0.44, 0.7, 0.32, 0, 0.14, 0, 0.03),
      box("dark", 0.2, 0.07, 0.006, 0, 0.2, 0.16),
      ...row([-0.12, 0, 0.12], (x) => cyl("chrome", 0.022, 0.14, x, 0, -0.04)),
    ],
  },
  {
    id: "ac",
    group: "heating",
    dept: "heating",
    label: { hy: "Օդորակիչ", ru: "Кондиционер" },
    w: 0.86,
    d: 0.2,
    h: 0.28,
    lift: 2.08,
    place: "hung",
    anchor: "middle",
    color: "#f3f2ee",
    tints: ENAMEL,
    roughness: 0.35,
    rooms: ["living", "bedroom"],
    parts: [box("main", 0.86, 0.28, 0.2, 0, 0, 0, 0.06), box("dark", 0.7, 0.014, 0.03, 0, 0.035, 0.088)],
  },

  /* ── lighting ──────────────────────────────────────────────────────── */
  {
    id: "lamp",
    group: "lighting",
    dept: "lighting",
    label: { hy: "Հատակի լուսատու", ru: "Торшер" },
    w: 0.4,
    d: 0.4,
    h: 1.6,
    place: "free",
    anchor: "corner",
    color: "#3a3b3d",
    tints: ["#3a3b3d", "#b08d57", "#c6c9cb", "#f3f2ee", "#1e1e20"],
    roughness: 0.45,
    metalness: 0.5,
    rooms: ["living", "bedroom"],
    parts: [cyl("main", 0.28, 0.02), cyl("main", 0.022, 1.3, 0, 0.02, 0), cyl("shade", 0.38, 0.28, 0, 1.32, 0)],
  },
  {
    id: "sconce",
    group: "lighting",
    dept: "lighting",
    label: { hy: "Պատի լուսատու", ru: "Бра" },
    w: 0.16,
    d: 0.18,
    h: 0.3,
    lift: 1.55,
    place: "hung",
    anchor: "middle",
    color: "#b08d57",
    tints: ["#b08d57", "#3a3b3d", "#c6c9cb", "#f3f2ee", "#1e1e20"],
    roughness: 0.4,
    metalness: 0.7,
    rooms: ["bedroom", "hallway", "living"],
    parts: [
      disc("main", 0.09, 0.016, 0, 0.12, -0.082),
      box("main", 0.016, 0.016, 0.1, 0, 0.112, -0.03),
      cyl("main", 0.016, 0.05, 0, 0.12, 0.02),
      cyl("main", 0.05, 0.012, 0, 0.165, 0.02),
      cyl("shade", 0.13, 0.12, 0, 0.177, 0.02),
    ],
  },
  {
    id: "pendant",
    group: "lighting",
    dept: "lighting",
    label: { hy: "Կախովի լուսատու", ru: "Подвесной светильник" },
    w: 0.44,
    d: 0.44,
    h: 0.9,
    lift: "ceiling",
    place: "free",
    anchor: "centre",
    color: "#3a3b3d",
    tints: ["#3a3b3d", "#b08d57", "#c6c9cb", "#f3f2ee", "#1e1e20"],
    roughness: 0.45,
    metalness: 0.5,
    rooms: ["kitchen", "living", "bedroom"],
    parts: [cyl("main", 0.1, 0.025, 0, 0.875, 0), cyl("dark", 0.008, 0.62, 0, 0.26, 0), cyl("shade", 0.44, 0.26)],
  },
];

export const ELEMENTS = Object.fromEntries(DEFS.map((d) => [d.id, d])) as Record<ElementId, ElementDef>;

/** Underside of an element above the floor, for a given ceiling. */
export const liftOf = (def: ElementDef, ceilingHeight: number) =>
  def.lift === "ceiling" ? Math.max(1.6, ceilingHeight - def.h) : (def.lift ?? 0);
