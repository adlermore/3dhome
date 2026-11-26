import { polygonArea } from "./geometry";
import { DICT, type Lang } from "./i18n";
import { DEFAULT_FINISH, FLOORS } from "./materials";
import type { Opening, Plan, Pt, RoomType } from "./types";

export interface RawPlan {
  ceilingHeight?: number;
  rooms: { name: string; type: RoomType; polygon: Pt[] }[];
  openings: { kind: "door" | "window"; a: Pt; b: Pt }[];
}

const MERGE = 0.15;

/**
 * Cleans up a traced plan: vertices that almost coincide are welded to one
 * point (so neighbouring rooms really share walls), degenerate rooms are
 * dropped, and every room gets a default finish for its type.
 */
export function normalizePlan(raw: RawPlan, lang: Lang): Plan {
  const anchors: Pt[] = [];
  const weld = (p: Pt): Pt => {
    const q = { x: Math.round(p.x * 20) / 20, y: Math.round(p.y * 20) / 20 };
    const hit = anchors.find((a) => Math.hypot(a.x - q.x, a.y - q.y) < MERGE);
    if (hit) return { ...hit };
    anchors.push(q);
    return q;
  };

  const rooms = raw.rooms
    .map((r) => {
      const polygon: Pt[] = [];
      for (const p of r.polygon) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        const w = weld(p);
        const last = polygon[polygon.length - 1];
        if (!last || last.x !== w.x || last.y !== w.y) polygon.push(w);
      }
      if (polygon.length > 1) {
        const f = polygon[0];
        const l = polygon[polygon.length - 1];
        if (f.x === l.x && f.y === l.y) polygon.pop();
      }
      return { ...r, polygon };
    })
    .filter((r) => r.polygon.length >= 3 && polygonArea(r.polygon) > 0.3)
    .map((r, i) => {
      const finish = DEFAULT_FINISH[r.type] ?? DEFAULT_FINISH.other;
      return {
        id: `r${i + 1}`,
        // plans print the area next to the name ("Кухня 12,8 м²"); the app shows its own
        name: r.name?.replace(/[\s,–-]*\d+[.,]?\d*\s*(м|m|մ)\s*[²2]?\s*$/iu, "").trim() || `${DICT[lang].room} ${i + 1}`,
        type: r.type,
        polygon: r.polygon,
        floor: finish.floor,
        floorColor: FLOORS[finish.floor].color,
        wallColor: finish.wallColor,
      };
    });

  const openings: Opening[] = raw.openings
    .filter((o) => [o.a.x, o.a.y, o.b.x, o.b.y].every(Number.isFinite))
    .map((o, i) => ({ id: `o${i + 1}`, kind: o.kind, a: o.a, b: o.b }));

  const h = raw.ceilingHeight;
  return {
    rooms,
    openings,
    ceilingHeight: h && h >= 2.2 && h <= 4.5 ? h : 2.7,
    items: [],
  };
}
