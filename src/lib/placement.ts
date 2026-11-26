import { ELEMENTS, liftOf, type ElementDef } from "./elements";
import {
  centroid,
  DOOR_TOP,
  pointInPolygon,
  polygonArea,
  roomEdges,
  SILL,
  T_INNER,
  WINDOW_TOP,
  type Edge,
} from "./geometry";
import type { ElementId, Item, Plan, Pt, Room, RoomType } from "./types";

export interface Pose {
  x: number;
  y: number;
  rot: number;
}

/** A room with its walls worked out — what placing things needs to know about it. */
export interface Frame {
  room: Room;
  edges: Edge[];
}

/** Air left between furniture and a wall, where the baseboard runs. */
const GAP = 0.02;
/** How near a wall a dragged piece has to come before it turns its back to it. */
const SNAP = 0.3;
/** Depth of the floor a door needs to swing and be walked through. */
const DOORWAY = 0.9;

export const roomFrames = (plan: Pick<Plan, "rooms" | "openings">): Frame[] =>
  plan.rooms.map((room) => ({ room, edges: roomEdges(room, plan.openings) }));

const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const from = (o: Pt, p: Pt): Pt => ({ x: p.x - o.x, y: p.y - o.y });

/** The turn that puts an element's back to a wall with inward normal `n`. */
const facing = (n: Pt) => Math.atan2(n.x, n.y);

/** An element's own axes drawn on the plan: across its width, and out of its front. */
const axes = (rot: number) => ({
  ax: { x: Math.cos(rot), y: -Math.sin(rot) },
  az: { x: Math.sin(rot), y: Math.cos(rot) },
});

/** Corners of a w × d footprint standing at `pose`. */
export function footprint(pose: Pose, w: number, d: number): Pt[] {
  const { ax, az } = axes(pose.rot);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => ({
    x: pose.x + (ax.x * i * w) / 2 + (az.x * j * d) / 2,
    y: pose.y + (ax.y * i * w) / 2 + (az.y * j * d) / 2,
  }));
}

export const roomAt = (plan: Pick<Plan, "rooms">, p: Pt): Room | undefined =>
  plan.rooms.find((r) => pointInPolygon(p, r.polygon));

/** Distance from a wall's centre line to the centre of an element standing against it. */
const reach = (def: ElementDef) => T_INNER + (def.place === "hung" ? 0.003 : GAP) + def.d / 2;

const onWall = (e: Edge, t: number, def: ElementDef): Pose => ({
  x: e.p.x + e.d.x * t + e.nrm.x * reach(def),
  y: e.p.y + e.d.y * t + e.nrm.y * reach(def),
  rot: facing(e.nrm),
});

/** Keeps an element clear of the walls at both ends of the one it stands on. */
function clampAlong(e: Edge, def: ElementDef, t: number) {
  const lo = T_INNER + GAP + def.w / 2;
  const hi = e.L - lo;
  return hi < lo ? e.L / 2 : Math.min(hi, Math.max(lo, t));
}

function distToEdge(p: Pt, e: Edge) {
  const v = from(e.p, p);
  const t = Math.min(e.L, Math.max(0, dot(v, e.d)));
  return Math.hypot(v.x - e.d.x * t, v.y - e.d.y * t);
}

/**
 * Where a dragged element goes when the cursor is at `target`. Near a wall it
 * turns its back to it and slides along; in the open it keeps its turn and is
 * held off the walls. Null when the cursor is nowhere near a room.
 */
export function dragPose(kind: ElementId, target: Pt, rot: number, frames: Frame[]): Pose | null {
  const def = ELEMENTS[kind];
  let frame = frames.find((f) => pointInPolygon(target, f.room.polygon));
  if (!frame) {
    // Just past a wall: keep following along it rather than stopping dead.
    let best = 1.5;
    for (const f of frames)
      for (const e of f.edges) {
        const dist = distToEdge(target, e);
        if (dist < best) {
          best = dist;
          frame = f;
        }
      }
    if (!frame) return null;
  }

  if (def.place !== "free") {
    // The wall whose snapped position is closest to where the cursor already is —
    // so a bed in a corner stays on its headboard wall, not the one beside it.
    const r = reach(def);
    let near: { e: Edge; t: number; off: number } | null = null;
    for (const e of frame.edges) {
      const v = from(e.p, target);
      const t = dot(v, e.d);
      if (t < -0.3 || t > e.L + 0.3) continue;
      const dist = dot(v, e.nrm);
      if (def.place === "wall" && dist > r + SNAP) continue;
      const off = Math.abs(dist - r);
      if (!near || off < near.off) near = { e, t, off };
    }
    if (near) return onWall(near.e, clampAlong(near.e, def, near.t), def);
    if (def.place === "hung") return null;
  }

  const { ax, az } = axes(rot);
  const p = { x: target.x, y: target.y };
  for (let pass = 0; pass < 2; pass++)
    for (const e of frame.edges) {
      const v = from(e.p, p);
      const t = dot(v, e.d);
      if (t < 0 || t > e.L) continue;
      const dist = dot(v, e.nrm);
      const need = (Math.abs(dot(ax, e.nrm)) * def.w) / 2 + (Math.abs(dot(az, e.nrm)) * def.d) / 2 + T_INNER + 0.01;
      if (dist < need && dist > -0.6) {
        p.x += e.nrm.x * (need - dist);
        p.y += e.nrm.y * (need - dist);
      }
    }
  return pointInPolygon(p, frame.room.polygon) ? { ...p, rot } : null;
}

/* ── finding room for things ─────────────────────────────────────────── */

/** A box on the plan with a height range: what two things are checked against each other as. */
interface Solid extends Pose {
  hw: number;
  hd: number;
  y0: number;
  y1: number;
}

function solidOf(pose: Pose, def: ElementDef, ceiling: number, clear = 0): Solid {
  const y0 = liftOf(def, ceiling);
  return { ...pose, hw: def.w / 2 + clear, hd: def.d / 2, y0, y1: y0 + def.h };
}

/** Separating axes for two turned boxes; things at different heights (a hood over a hob) never collide. */
function collide(a: Solid, b: Solid, slack = 0.012) {
  if (a.y1 <= b.y0 + slack || b.y1 <= a.y0 + slack) return false;
  const A = axes(a.rot);
  const B = axes(b.rot);
  const c = from(a, b);
  for (const n of [A.ax, A.az, B.ax, B.az]) {
    const ra = a.hw * Math.abs(dot(A.ax, n)) + a.hd * Math.abs(dot(A.az, n));
    const rb = b.hw * Math.abs(dot(B.ax, n)) + b.hd * Math.abs(dot(B.az, n));
    if (Math.abs(dot(c, n)) >= ra + rb - slack) return false;
  }
  return true;
}

interface Scene {
  frame: Frame;
  ceiling: number;
  /** Floor kept free in front of every door. */
  doorways: Solid[];
  others: { item: Item; solid: Solid }[];
}

function sceneOf(plan: Plan, room: Room, frame: Frame = { room, edges: roomEdges(room, plan.openings) }): Scene {
  const doorways: Solid[] = [];
  for (const e of frame.edges)
    for (const c of e.cuts) {
      if (c.kind !== "door") continue;
      const mid = (c.s + c.e) / 2;
      const off = T_INNER + DOORWAY / 2;
      doorways.push({
        x: e.p.x + e.d.x * mid + e.nrm.x * off,
        y: e.p.y + e.d.y * mid + e.nrm.y * off,
        rot: facing(e.nrm),
        hw: (c.e - c.s) / 2 + 0.05,
        hd: DOORWAY / 2,
        y0: 0,
        y1: DOOR_TOP,
      });
    }
  return {
    frame,
    ceiling: plan.ceilingHeight,
    doorways,
    others: plan.items.map((item) => ({ item, solid: solidOf(item, ELEMENTS[item.kind], plan.ceilingHeight) })),
  };
}

/** Whether the element can stand at `pose`: inside the room, off its walls and doorways, clear of the rest. */
function fits(pose: Pose, def: ElementDef, sc: Scene, ignore?: string) {
  const poly = sc.frame.room.polygon;
  if (!pointInPolygon(pose, poly)) return false;
  if (!footprint(pose, def.w - 0.02, def.d - 0.02).every((p) => pointInPolygon(p, poly))) return false;

  const { ax, az } = axes(pose.rot);
  for (const e of sc.frame.edges) {
    const v = from(e.p, pose);
    const t = dot(v, e.d);
    if (t < 0 || t > e.L) continue;
    const ext = (Math.abs(dot(ax, e.nrm)) * def.w) / 2 + (Math.abs(dot(az, e.nrm)) * def.d) / 2;
    if (dot(v, e.nrm) < ext + T_INNER - 0.005) return false;
  }

  const solid = solidOf(pose, def, sc.ceiling, def.clear);
  if (sc.doorways.some((z) => collide(solid, z))) return false;
  // A rug lies under whatever stands on it.
  if (def.id === "rug") return true;
  return !sc.others.some((o) => o.item.kind !== "rug" && o.item.id !== ignore && collide(solid, o.solid));
}

/** Stretches of a wall an element can't stand along: doors always, windows when it would cover them. */
function blockedRuns(e: Edge, def: ElementDef, lift: number): [number, number][] {
  const top = def.wallAbove ? WINDOW_TOP : lift + def.h;
  return e.cuts
    .filter((c) => (c.kind === "door" ? lift < DOOR_TOP : top > SILL + 0.02 && lift < WINDOW_TOP))
    .map((c) => [c.s - 0.04, c.e + 0.04]);
}

/** Whether an element at `pose`, its back to a wall, would cover a door or window in that wall. */
function coversOpening(pose: Pose, def: ElementDef, sc: Scene) {
  const lift = liftOf(def, sc.ceiling);
  for (const e of sc.frame.edges) {
    const v = from(e.p, pose);
    if (Math.abs(dot(v, e.nrm) - reach(def)) > 0.06) continue;
    const t = dot(v, e.d);
    if (blockedRuns(e, def, lift).some(([s, en]) => t + def.w / 2 > s && t - def.w / 2 < en)) return true;
  }
  return false;
}

/**
 * Places along the walls, best wall first — the one with the longest clear
 * stretch. "corner" walks each wall from its start, so units added one after
 * another line up into a run, and it goes first to a wall where its own kind
 * already stands (kitchen to kitchen); "middle" starts from the centre of the stretch.
 */
function wallSpots(sc: Scene, def: ElementDef, order: "corner" | "middle", only?: (e: Edge) => boolean): Pose[] {
  const lift = liftOf(def, sc.ceiling);
  const lo = T_INNER + GAP + def.w / 2;
  const hasMates = (e: Edge) =>
    order === "corner" &&
    sc.others.some(({ item }) => {
      const other = ELEMENTS[item.kind];
      if (other.group !== def.group) return false;
      const v = from(e.p, item);
      const t = dot(v, e.d);
      return t >= 0 && t <= e.L && Math.abs(dot(v, e.nrm) - reach(other)) < 0.06;
    });
  const ranked = sc.frame.edges
    .filter((e) => !only || only(e))
    .map((e) => {
      const blocked = blockedRuns(e, def, lift);
      let run: [number, number] = [0, 0];
      let cursor = T_INNER + GAP;
      const take = (s: number, en: number) => {
        if (en - s > run[1] - run[0]) run = [s, en];
      };
      for (const [s, en] of blocked) {
        take(cursor, s);
        cursor = Math.max(cursor, en);
      }
      take(cursor, e.L - T_INNER - GAP);
      return { e, blocked, run, mates: hasMates(e) ? 1 : 0 };
    })
    .filter((x) => x.run[1] - x.run[0] >= def.w - 1e-6)
    .sort((a, b) => b.mates - a.mates || b.run[1] - b.run[0] - (a.run[1] - a.run[0]));

  const out: Pose[] = [];
  for (const { e, blocked, run } of ranked) {
    const ts: number[] = [];
    for (let t = lo; t <= e.L - lo + 1e-6; t += 0.05) ts.push(t);
    if (order === "middle") {
      const mid = (run[0] + run[1]) / 2;
      ts.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    }
    for (const t of ts)
      if (!blocked.some(([s, en]) => t + def.w / 2 > s && t - def.w / 2 < en)) out.push(onWall(e, t, def));
  }
  return out;
}

/** The middle of the room, then rings around it, squared up with its longest wall. */
function centreSpots(sc: Scene): Pose[] {
  const { room, edges } = sc.frame;
  const rot = edges.length ? facing(edges.reduce((a, b) => (b.L > a.L ? b : a)).nrm) : 0;
  const c = centroid(room.polygon);
  const out: Pose[] = [{ ...c, rot }];
  for (let r = 0.25; r <= 3; r += 0.25)
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, rot });
    }
  return out;
}

/** Above its base unit, flush to the same wall — a hood over the hob, a wall cabinet over a base one. */
function spotOver(def: ElementDef, sc: Scene): Pose | null {
  if (!def.over) return null;
  for (const { item } of sc.others) {
    if (!def.over.includes(item.kind) || !pointInPolygon(item, sc.frame.room.polygon)) continue;
    const base = ELEMENTS[item.kind];
    const back = base.d / 2 + GAP - 0.003 - def.d / 2;
    const { az } = axes(item.rot);
    const pose = { x: item.x - az.x * back, y: item.y - az.y * back, rot: item.rot };
    const solid = solidOf(pose, def, sc.ceiling);
    if (!coversOpening(pose, def, sc) && !sc.others.some((o) => collide(solid, o.solid))) return pose;
  }
  return null;
}

function spotUnderWindow(def: ElementDef, sc: Scene): Pose | null {
  for (const e of sc.frame.edges)
    for (const c of e.cuts) {
      if (c.kind !== "window" || c.e - c.s < def.w - 0.3) continue;
      const pose = onWall(e, clampAlong(e, def, (c.s + c.e) / 2), def);
      if (fits(pose, def, sc)) return pose;
    }
  return null;
}

function findSpot(def: ElementDef, sc: Scene): Pose | null {
  const special = spotOver(def, sc) ?? (def.underWindow ? spotUnderWindow(def, sc) : null);
  if (special) return special;
  const spots = def.anchor === "centre" ? centreSpots(sc) : wallSpots(sc, def, def.anchor);
  return spots.find((p) => fits(p, def, sc)) ?? null;
}

/** Where an element added from the library lands in a room. */
export function autoPlace(plan: Plan, kind: ElementId, room: Room): Pose {
  const def = ELEMENTS[kind];
  const sc = sceneOf(plan, room);
  const found = findSpot(def, sc);
  if (found) return found;
  // A full room: put it down anyway — against a wall if it must hang, else in the middle — to be moved by hand.
  if (def.place === "hung") {
    const wall = wallSpots(sc, def, def.anchor === "middle" ? "middle" : "corner")[0];
    if (wall) return wall;
    const e = sc.frame.edges[0];
    if (e) return onWall(e, e.L / 2, def);
  }
  return centreSpots(sc)[0];
}

/** The room a new element goes to: the selected one, the selected element's, or the likeliest by type. */
export function targetRoom(plan: Plan, kind: ElementId, roomId: string | null, itemId: string | null): Room | undefined {
  const picked = plan.rooms.find((r) => r.id === roomId);
  if (picked) return picked;
  const item = plan.items.find((i) => i.id === itemId);
  const beside = item && roomAt(plan, item);
  if (beside) return beside;
  const bySize = [...plan.rooms].sort((a, b) => polygonArea(b.polygon) - polygonArea(a.polygon));
  for (const type of ELEMENTS[kind].rooms) {
    const hit = bySize.find((r) => r.type === type);
    if (hit) return hit;
  }
  return bySize[0];
}

/** A copy goes next to the original when there's room, otherwise wherever the room has a place. */
export function duplicatePose(plan: Plan, item: Item): Pose {
  const def = ELEMENTS[item.kind];
  const room = roomAt(plan, item) ?? targetRoom(plan, item.kind, null, null);
  if (!room) return { x: item.x + def.w, y: item.y, rot: item.rot };
  const sc = sceneOf(plan, room);
  const { ax } = axes(item.rot);
  for (const side of [1, -1]) {
    const step = side * (def.w + 0.02);
    const pose = { x: item.x + ax.x * step, y: item.y + ax.y * step, rot: item.rot };
    if (fits(pose, def, sc)) return pose;
  }
  return findSpot(def, sc) ?? { x: item.x + ax.x * 0.3, y: item.y + ax.y * 0.3, rot: item.rot };
}

/* ── furnishing a room in one go ─────────────────────────────────────── */

type Step =
  | ElementId
  /** Units that belong in one line along a wall — a kitchen run. */
  | { run: ElementId[] }
  | {
      kind: ElementId;
      /** front — before the anchor; beside — at its sides, on the same wall; around — seats at a table; facing — on the wall opposite. */
      rel: "front" | "beside" | "around" | "facing";
      of: ElementId;
      gap?: number;
      n?: number;
    };

/** What usually stands in a room of each type, in the order it is put down. */
const SETS: Partial<Record<RoomType, (area: number) => Step[]>> = {
  living: () => [
    "sofa",
    { kind: "tv", rel: "facing", of: "sofa" },
    { kind: "coffee", rel: "front", of: "sofa", gap: 0.4 },
    { kind: "rug", rel: "front", of: "sofa", gap: -0.25 },
    { kind: "plant", rel: "beside", of: "sofa" },
    { kind: "lamp", rel: "beside", of: "sofa" },
    { kind: "shelf", rel: "beside", of: "tv" },
  ],
  bedroom: () => ["bed", { kind: "bedside", rel: "beside", of: "bed", n: 2 }, "wardrobe", "radiator"],
  kitchen: (area) => [
    { run: ["fridge", "cabinet", "hob", "cabinet", "sink"] },
    "hood",
    "wallcab",
    "wallcab",
    "radiator",
    ...(area >= 9 ? (["table", { kind: "chair", rel: "around", of: "table", n: 4 }, "pendant"] as Step[]) : []),
  ],
  bathroom: (area) => [{ run: [area >= 4.5 ? "bathtub" : "shower", "toilet", "basin"] }, "washer", "towelrail"],
  hallway: () => ["wardrobe"],
  balcony: () => ["plant"],
  storage: () => ["shelf"],
};

/**
 * Lines the units up along one wall. Every wall is tried in turn; the one that
 * takes the most of them wins, and among equals the tightest line — so a run
 * isn't split by a window the hob can't stand under when another wall is clear.
 */
function lineUp(kinds: ElementId[], plan: Plan, room: Room): (Pose | null)[] {
  const frame = { room, edges: roomEdges(room, plan.openings) };
  let best: { poses: (Pose | null)[]; count: number; span: number } | null = null;
  for (const wall of frame.edges) {
    const trial: Item[] = [];
    const along: number[] = [];
    const poses = kinds.map((kind, i) => {
      const def = ELEMENTS[kind];
      const sc = sceneOf({ ...plan, items: [...plan.items, ...trial] }, room, frame);
      const pose = wallSpots(sc, def, "corner", (e) => e === wall).find((p) => fits(p, def, sc)) ?? null;
      if (pose) {
        trial.push({ id: `trial${i}`, kind, ...pose });
        const t = dot(from(wall.p, pose), wall.d);
        along.push(t - def.w / 2, t + def.w / 2);
      }
      return pose;
    });
    const count = trial.length;
    const span = count ? Math.max(...along) - Math.min(...along) : 0;
    if (!best || count > best.count || (count === best.count && span < best.span - 1e-6)) best = { poses, count, span };
  }
  return best?.poses ?? kinds.map(() => null);
}

function related(step: Exclude<Step, ElementId | { run: ElementId[] }>, anchor: Item, def: ElementDef, sc: Scene): Pose[] {
  const a = ELEMENTS[anchor.kind];
  const { ax, az } = axes(anchor.rot);
  const at = (i: number, j: number, rot = anchor.rot): Pose => ({
    x: anchor.x + ax.x * i + az.x * j,
    y: anchor.y + ax.y * i + az.y * j,
    rot,
  });
  switch (step.rel) {
    case "front":
      return [at(0, a.d / 2 + (step.gap ?? 0.4) + def.d / 2)];
    case "beside": {
      const i = a.w / 2 + 0.05 + def.w / 2;
      const j = -(a.d - def.d) / 2;
      return [at(i, j), at(-i, j)];
    }
    case "around": {
      // tucked a hand's width under the table, turned to face it
      const i = a.w / 4;
      const j = a.d / 2 - 0.1 + def.d / 2;
      return [at(i, j, anchor.rot + Math.PI), at(-i, j, anchor.rot + Math.PI), at(i, -j), at(-i, -j)];
    }
    case "facing": {
      // on a wall that looks back at the anchor, as squarely in front of it as the wall allows
      const across = (p: Pose) => Math.abs(dot(from(anchor, p), ax));
      return wallSpots(sc, def, "middle", (e) => dot(e.nrm, az) < -0.7).sort((p, q) => across(p) - across(q));
    }
  }
}

/**
 * Furnishes the given rooms by their type. Rooms that already have something
 * in them are left alone; a piece that finds no place is skipped.
 */
export function furnish(plan: Plan, roomIds: string[], uid: () => string): Item[] {
  const added: Item[] = [];
  for (const room of plan.rooms) {
    if (!roomIds.includes(room.id)) continue;
    if (plan.items.some((i) => pointInPolygon(i, room.polygon))) continue;
    const steps = SETS[room.type]?.(polygonArea(room.polygon));
    if (!steps) continue;

    const mine: Item[] = [];
    const put = (kind: ElementId, pose: Pose) => {
      const item = { id: uid(), kind, ...pose };
      mine.push(item);
      added.push(item);
    };
    for (const step of steps) {
      const scene = () => sceneOf({ ...plan, items: [...plan.items, ...added] }, room);
      if (typeof step !== "string" && "run" in step) {
        const poses = lineUp(step.run, { ...plan, items: [...plan.items, ...added] }, room);
        step.run.forEach((kind, i) => {
          // what the chosen wall had no room for goes wherever the room does
          const pose = poses[i] ?? findSpot(ELEMENTS[kind], scene());
          if (pose) put(kind, pose);
        });
        continue;
      }
      const kind = typeof step === "string" ? step : step.kind;
      const def = ELEMENTS[kind];

      if (typeof step === "string") {
        // A radiator belongs under a window or nowhere.
        const pose = def.underWindow ? spotUnderWindow(def, scene()) : findSpot(def, scene());
        if (pose) put(kind, pose);
        continue;
      }
      const anchor = mine.findLast((i) => i.kind === step.of);
      if (!anchor) continue;
      let left = step.n ?? 1;
      for (const pose of related(step, anchor, def, scene())) {
        if (left === 0) break;
        if (!fits(pose, def, scene(), step.rel === "around" ? anchor.id : undefined)) continue;
        put(kind, pose);
        left--;
      }
      if (left > 0 && step.rel === "facing") {
        const pose = findSpot(def, scene());
        if (pose) put(kind, pose);
      }
    }
  }
  return added;
}
