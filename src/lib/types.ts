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

/** Things that stand in the rooms, grouped the way Remont.am's catalogue is. */
export const ELEMENT_IDS = [
  // furniture and storage
  "sofa",
  "armchair",
  "coffee",
  "tv",
  "bed",
  "bedside",
  "wardrobe",
  "desk",
  "shelf",
  "table",
  "chair",
  "rug",
  "plant",
  // kitchen and appliances
  "cabinet",
  "sink",
  "hob",
  "stove",
  "fridge",
  "hood",
  "wallcab",
  // bathroom and plumbing
  "bathtub",
  "shower",
  "toilet",
  "basin",
  "washer",
  "towelrail",
  // heating and climate
  "radiator",
  "boiler",
  "ac",
  // lighting
  "lamp",
  "sconce",
  "pendant",
] as const;
export type ElementId = (typeof ELEMENT_IDS)[number];

export interface Item {
  id: string;
  kind: ElementId;
  /** Centre of the footprint on the plan, metres. */
  x: number;
  y: number;
  /** Turn around the vertical axis, radians. At 0 the front faces down the drawing (+y). */
  rot: number;
  /** Main colour; the element's own default when absent. */
  color?: string;
}

export interface Plan {
  rooms: Room[];
  openings: Opening[];
  ceilingHeight: number;
  items: Item[];
}
