import { DOOR_TOP, polygonArea, roomEdges, SILL, WINDOW_TOP } from "./geometry";
import { roomAt } from "./placement";
import { ELEMENT_IDS, type ElementId, type FloorMaterialId, type Plan, type Room } from "./types";

/** Flooring is bought with 10% extra for cuts and waste. */
export const FLOOR_RESERVE = 1.1;
/** Two coats at ~10 m² per litre, rounded up to half a litre. */
export const paintLitres = (wallArea: number) => Math.ceil(((wallArea * 2) / 10) * 2) / 2;

export interface RoomMetrics {
  area: number;
  perimeter: number;
  wallArea: number;
  baseboard: number;
}

export function roomMetrics(room: Room, plan: Plan): RoomMetrics {
  const H = plan.ceilingHeight;
  let perimeter = 0;
  let openings = 0;
  let doors = 0;
  for (const edge of roomEdges(room, plan.openings)) {
    perimeter += edge.L;
    for (const c of edge.cuts) {
      const w = c.e - c.s;
      if (c.kind === "door") {
        openings += w * Math.min(DOOR_TOP, H);
        doors += w;
      } else {
        openings += w * (WINDOW_TOP - SILL);
      }
    }
  }
  return {
    area: polygonArea(room.polygon),
    perimeter,
    wallArea: Math.max(0, perimeter * H - openings),
    baseboard: Math.max(0, perimeter - doors),
  };
}

export interface FloorLine {
  floor: FloorMaterialId;
  color: string;
  rooms: string[];
  area: number;
  qty: number;
}
export interface PaintLine {
  color: string;
  rooms: string[];
  area: number;
  litres: number;
}
export interface ItemLine {
  kind: ElementId;
  rooms: string[];
  count: number;
}
export interface Estimate {
  floors: FloorLine[];
  paints: PaintLine[];
  /** Furniture, appliances and fixtures, one line per kind, in catalogue order. */
  items: ItemLine[];
  baseboard: number;
  floorArea: number;
  wallArea: number;
}

/** Quantities grouped by identical finish, so one line is one thing to buy. */
export function estimate(plan: Plan): Estimate {
  const floors = new Map<string, FloorLine>();
  const paints = new Map<string, PaintLine>();
  let baseboard = 0;
  let floorArea = 0;
  let wallArea = 0;

  for (const room of plan.rooms) {
    const m = roomMetrics(room, plan);
    baseboard += m.baseboard;
    floorArea += m.area;
    wallArea += m.wallArea;

    const fk = `${room.floor}|${room.floorColor.toLowerCase()}`;
    const f = floors.get(fk) ?? { floor: room.floor, color: room.floorColor, rooms: [], area: 0, qty: 0 };
    f.rooms.push(room.name);
    f.area += m.area;
    floors.set(fk, f);

    const pk = room.wallColor.toLowerCase();
    const p = paints.get(pk) ?? { color: room.wallColor, rooms: [], area: 0, litres: 0 };
    p.rooms.push(room.name);
    p.area += m.wallArea;
    paints.set(pk, p);
  }

  const items = new Map<ElementId, ItemLine>();
  for (const item of plan.items) {
    const line = items.get(item.kind) ?? { kind: item.kind, rooms: [], count: 0 };
    line.count++;
    const room = roomAt(plan, item)?.name;
    if (room && !line.rooms.includes(room)) line.rooms.push(room);
    items.set(item.kind, line);
  }

  for (const f of floors.values()) f.qty = f.area * FLOOR_RESERVE;
  for (const p of paints.values()) p.litres = paintLitres(p.area);

  return {
    floors: [...floors.values()].sort((a, b) => b.area - a.area),
    paints: [...paints.values()].sort((a, b) => b.area - a.area),
    items: ELEMENT_IDS.flatMap((kind) => items.get(kind) ?? []),
    baseboard,
    floorArea,
    wallArea,
  };
}
