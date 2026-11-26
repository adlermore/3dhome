import type { Opening, Plan, Pt, Room } from "./types";

export function signedArea(p: Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    a += p[i].x * p[j].y - p[j].x * p[i].y;
  }
  return a / 2;
}

export const polygonArea = (p: Pt[]) => Math.abs(signedArea(p));

export function centroid(p: Pt[]): Pt {
  const a = signedArea(p);
  if (Math.abs(a) < 1e-6) {
    return {
      x: p.reduce((s, q) => s + q.x, 0) / p.length,
      y: p.reduce((s, q) => s + q.y, 0) / p.length,
    };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    const f = p[i].x * p[j].y - p[j].x * p[i].y;
    cx += (p[i].x + p[j].x) * f;
    cy += (p[i].y + p[j].y) * f;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export function pointInPolygon(pt: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** The contour moved inward by `dist` (mitred corners) — e.g. the visible floor edge inside the walls. */
export function insetPolygon(poly: Pt[], dist: number): Pt[] {
  const n = poly.length;
  const sign = signedArea(poly) >= 0 ? 1 : -1;
  const normal = (i: number) => {
    const p = poly[(i + n) % n];
    const q = poly[(i + 1) % n];
    const L = Math.hypot(q.x - p.x, q.y - p.y) || 1e-9;
    return { x: (-(q.y - p.y) / L) * sign, y: ((q.x - p.x) / L) * sign };
  };
  return poly.map((p, i) => {
    const a = normal(i - 1);
    const b = normal(i);
    const k = dist / Math.max(0.25, 1 + a.x * b.x + a.y * b.y);
    return { x: p.x + (a.x + b.x) * k, y: p.y + (a.y + b.y) * k };
  });
}

export function planBounds(plan: Pick<Plan, "rooms">) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of plan.rooms)
    for (const p of r.polygon) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 1, maxY: 1 };
  return { minX, minY, maxX, maxY };
}

/* ── walls ──────────────────────────────────────────────────────────── */

/** Each room paints its own half of a shared wall; the outer shell is added where nothing adjoins. */
export const T_INNER = 0.07;
const T_OUTER = 0.13;
export const DOOR_TOP = 2.1;
export const SILL = 0.9;
export const WINDOW_TOP = 2.2;
const BASEBOARD_H = 0.08;
const BASEBOARD_T = 0.014;
export const EXTERIOR_COLOR = "#f1efea";
const TRIM_COLOR = "#f7f5f0";
const DOOR_COLOR = "#ece6da";
const GLASS_COLOR = "#cfe6f2";

export interface Cut {
  s: number;
  e: number;
  kind: "door" | "window";
  id: string;
}

export interface Edge {
  p: Pt;
  /** unit direction along the edge */
  d: Pt;
  /** unit normal pointing into the room */
  nrm: Pt;
  L: number;
  angle: number;
  cuts: Cut[];
  convexStart: boolean;
  convexEnd: boolean;
  reflexEnd: boolean;
}

/** A room's contour as wall runs, each with the openings that cut through it. */
export function roomEdges(room: Room, openings: Opening[]): Edge[] {
  const poly = room.polygon;
  const n = poly.length;
  if (n < 3) return [];
  const sign = signedArea(poly) >= 0 ? 1 : -1;
  const dir = (i: number) => {
    const p = poly[(i + n) % n];
    const q = poly[(i + 1 + n) % n];
    const L = Math.hypot(q.x - p.x, q.y - p.y) || 1e-9;
    return { x: (q.x - p.x) / L, y: (q.y - p.y) / L, L };
  };
  /** > 0 → convex corner at the START vertex of edge i */
  const turn = (i: number) => {
    const a = dir(i - 1);
    const b = dir(i);
    return (a.x * b.y - a.y * b.x) * sign;
  };

  const edges: Edge[] = [];
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const d = dir(i);
    if (d.L < 0.05) continue;
    const nrm = { x: -d.y * sign, y: d.x * sign };
    const cuts: Cut[] = [];
    for (const o of openings) {
      const dist = (pt: Pt) => Math.abs((pt.x - p.x) * nrm.x + (pt.y - p.y) * nrm.y);
      if (dist(o.a) > 0.35 || dist(o.b) > 0.35) continue;
      const ta = (o.a.x - p.x) * d.x + (o.a.y - p.y) * d.y;
      const tb = (o.b.x - p.x) * d.x + (o.b.y - p.y) * d.y;
      const s = Math.max(0.04, Math.min(ta, tb));
      const e = Math.min(d.L - 0.04, Math.max(ta, tb));
      if (e - s < 0.3) continue;
      cuts.push({ s, e, kind: o.kind, id: o.id });
    }
    cuts.sort((a, b) => a.s - b.s);
    edges.push({
      p,
      d: { x: d.x, y: d.y },
      nrm,
      L: d.L,
      angle: Math.atan2(-d.y, d.x),
      cuts,
      convexStart: turn(i) > 1e-6,
      convexEnd: turn(i + 1) > 1e-6,
      reflexEnd: turn(i + 1) < -1e-6,
    });
  }
  return edges;
}

export interface WallPiece {
  key: string;
  x: number;
  z: number;
  /** centre height */
  y: number;
  angle: number;
  length: number;
  height: number;
  thickness: number;
  color: string;
  /** trim = white joinery (baseboards, window and door frames, sills) */
  kind: "wall" | "glass" | "trim" | "door";
  /** top face is the cut plane of the wall → drawn like a section */
  capped: boolean;
  /** the room whose paint this piece carries (its own half of the wall), if any */
  owner: string | null;
}

export function buildWalls(plan: Pick<Plan, "rooms" | "openings">, wallHeight: number): WallPiece[] {
  const H = wallHeight;
  const pieces: WallPiece[] = [];
  const framed = new Set<string>();

  for (const room of plan.rooms) {
    roomEdges(room, plan.openings).forEach((edge, i) => {
      const { p, d, nrm, L, angle, cuts } = edge;
      const at = (t: number, off: number) => ({
        x: p.x + d.x * t + nrm.x * off,
        z: p.y + d.y * t + nrm.y * off,
      });
      const key = () => `${room.id}:${i}:${pieces.length}`;

      const box = (
        s: number,
        e: number,
        y0: number,
        y1: number,
        off: number,
        thickness: number,
        color: string,
        kind: WallPiece["kind"] = "wall",
      ) => {
        if (e - s < 0.005 || y1 - y0 < 0.005) return;
        const c = at((s + e) / 2, off);
        pieces.push({
          key: key(),
          x: c.x,
          z: c.z,
          y: (y0 + y1) / 2,
          angle,
          length: e - s,
          height: y1 - y0,
          thickness,
          color,
          kind,
          capped: kind === "wall" && y1 >= H - 1e-3,
          owner: kind === "wall" && color === room.wallColor && off > 0 ? room.id : null,
        });
      };

      /** A wall run with the openings cut out of it. */
      const run = (s: number, e: number, off: number, thickness: number, color: string) => {
        let cursor = s;
        for (const c of cuts) {
          const cs = Math.max(c.s, s);
          const ce = Math.min(c.e, e);
          if (ce - cs < 0.01) continue;
          if (cs > cursor) box(cursor, cs, 0, H, off, thickness, color);
          if (c.kind === "window") box(cs, ce, 0, Math.min(SILL, H), off, thickness, color);
          const top = c.kind === "window" ? WINDOW_TOP : DOOR_TOP;
          if (H > top) box(cs, ce, top, H, off, thickness, color);
          cursor = Math.max(cursor, ce);
        }
        if (e > cursor) box(cursor, e, 0, H, off, thickness, color);
      };

      const exteriorAt = (t: number) => {
        const probe = { x: p.x + d.x * t - nrm.x * 0.15, y: p.y + d.y * t - nrm.y * 0.15 };
        return !plan.rooms.some((r) => pointInPolygon(probe, r.polygon));
      };

      // Inner half, in the room's own colour. A reflex corner at the end vertex
      // leaves a square gap, which extending this run by its thickness fills.
      run(0, L + (edge.reflexEnd ? T_INNER : 0), T_INNER / 2, T_INNER, room.wallColor);

      // Outer shell only along stretches with no room on the other side.
      const step = 0.1;
      let span: [number, number] | null = null;
      const flush = () => {
        if (!span) return;
        let [s, e] = span;
        if (s <= 0.001 && edge.convexStart) s -= T_OUTER;
        if (e >= L - 0.001 && edge.convexEnd) e += T_OUTER;
        run(s, e, -T_OUTER / 2, T_OUTER, EXTERIOR_COLOR);
        span = null;
      };
      for (let t = step / 2; t < L; t += step) {
        if (exteriorAt(t)) {
          const s = Math.max(0, t - step / 2);
          const e = Math.min(L, t + step / 2);
          if (span) span[1] = e;
          else span = [s, e];
        } else flush();
      }
      flush();

      // Baseboard along the room side of the wall, broken at doors.
      {
        const bbH = Math.min(BASEBOARD_H, H);
        const off = T_INNER + BASEBOARD_T / 2;
        const end = L + (edge.reflexEnd ? T_INNER + BASEBOARD_T : 0);
        let cursor = 0;
        for (const c of cuts) {
          if (c.kind !== "door") continue;
          if (c.s > cursor) box(cursor, c.s, 0, bbH, off, BASEBOARD_T, TRIM_COLOR, "trim");
          cursor = Math.max(cursor, c.e);
        }
        if (end > cursor) box(cursor, end, 0, bbH, off, BASEBOARD_T, TRIM_COLOR, "trim");
      }

      // Joinery — once per opening, even when two rooms share it.
      for (const c of cuts) {
        if (framed.has(c.id)) continue;
        framed.add(c.id);
        const exterior = exteriorAt((c.s + c.e) / 2);
        const centre = exterior ? (T_INNER - T_OUTER) / 2 : 0;
        const depth = exterior ? T_INNER + T_OUTER : T_INNER * 2;
        const w = c.e - c.s;

        if (c.kind === "window") {
          const F = 0.05;
          const FD = 0.07;
          const full = H >= WINDOW_TOP;
          const top = Math.min(WINDOW_TOP, H);
          if (top > SILL + F) {
            box(c.s, c.e, SILL, SILL + F, centre, FD, TRIM_COLOR, "trim");
            if (full) box(c.s, c.e, WINDOW_TOP - F, WINDOW_TOP, centre, FD, TRIM_COLOR, "trim");
            box(c.s, c.s + F, SILL, top, centre, FD, TRIM_COLOR, "trim");
            box(c.e - F, c.e, SILL, top, centre, FD, TRIM_COLOR, "trim");
            const mullions = w > 2.4 ? 2 : w > 1.3 ? 1 : 0;
            for (let k = 1; k <= mullions; k++) {
              const t = c.s + (w * k) / (mullions + 1);
              box(t - 0.02, t + 0.02, SILL, top, centre, FD, TRIM_COLOR, "trim");
            }
            box(c.s + F, c.e - F, SILL + F, full ? WINDOW_TOP - F : top, centre, 0.012, GLASS_COLOR, "glass");
          }
          if (H > SILL) {
            // sill board, reaching a little into the room
            const inner = T_INNER + 0.045;
            const outer = centre - FD / 2;
            box(c.s - 0.03, c.e + 0.03, SILL - 0.02, SILL + 0.012, (inner + outer) / 2, inner - outer, TRIM_COLOR, "trim");
          }
        } else if (w <= 1.3) {
          // A hinged door: casing plus a leaf standing open into this room.
          const J = 0.04;
          const top = Math.min(DOOR_TOP, H);
          box(c.s, c.s + J, 0, top, centre, depth + 0.02, TRIM_COLOR, "trim");
          box(c.e - J, c.e, 0, top, centre, depth + 0.02, TRIM_COLOR, "trim");
          if (H >= DOOR_TOP) box(c.s, c.e, DOOR_TOP - J, DOOR_TOP, centre, depth + 0.02, TRIM_COLOR, "trim");

          const swing = (80 * Math.PI) / 180;
          const leaf = {
            x: d.x * Math.cos(swing) + nrm.x * Math.sin(swing),
            y: d.y * Math.cos(swing) + nrm.y * Math.sin(swing),
          };
          const hinge = at(c.s + J, centre);
          const lw = w - J * 2;
          const lh = Math.min(DOOR_TOP - J, H);
          pieces.push({
            key: key(),
            x: hinge.x + (leaf.x * lw) / 2,
            z: hinge.z + (leaf.y * lw) / 2,
            y: lh / 2,
            angle: Math.atan2(-leaf.y, leaf.x),
            length: lw,
            height: lh,
            thickness: 0.04,
            color: DOOR_COLOR,
            kind: "door",
            capped: false,
            owner: null,
          });
        }
        // wider openings are plain passages: no casing, no leaf
      }
    });
  }
  return pieces;
}
