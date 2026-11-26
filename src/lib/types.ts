export type Pt = { x: number; y: number };

export const FLOOR_IDS = [
  "oak",
  "walnut",
  "laminate",
  "parquet",
  "tile",
  "checker",
  "marble",
  "concrete",
  "carpet",
] as const;
export type FloorMaterialId = (typeof FLOOR_IDS)[number];

export const ROOM_TYPES = [
  "living",
  "bedroom",
  "kitchen",
  "bathroom",
  "hallway",
  "balcony",
  "storage",
  "other",
] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  /** Contour along wall centerlines, metres. x → right, y → down (as on the drawing). */
  polygon: Pt[];
  floor: FloorMaterialId;
  floorColor: string;
  wallColor: string;
}

export interface Opening {
  id: string;
  kind: "door" | "window";
  a: Pt;
  b: Pt;
}

export interface Plan {
  rooms: Room[];
  openings: Opening[];
  ceilingHeight: number;
}
