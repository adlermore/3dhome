import type { FloorMaterialId, RoomType } from "./types";

type L = { hy: string; ru: string };
export interface PresetFinish {
  floor: FloorMaterialId;
  floorColor: string;
  wallColor: string;
}
export interface Preset {
  id: string;
  name: L;
  /** Used for any room type the preset doesn't single out. */
  base: PresetFinish;
  rooms: Partial<Record<RoomType, PresetFinish>>;
}

const f = (floor: FloorMaterialId, floorColor: string, wallColor: string): PresetFinish => ({
  floor,
  floorColor,
  wallColor,
});

/** Curated whole-apartment finishes: one click, every room. */
export const PRESETS: Preset[] = [
  {
    id: "scandi",
    name: { hy: "Սկանդինավյան", ru: "Скандинавский" },
    base: f("oak", "#dcb98a", "#f4f1ea"),
    rooms: {
      bedroom: f("laminate", "#e7dfd0", "#e8dfd0"),
      kitchen: f("tile", "#f0ede6", "#f4f1ea"),
      bathroom: f("tile", "#d8d4cc", "#b5c7d3"),
      balcony: f("concrete", "#c8c5be", "#f4f1ea"),
    },
  },
  {
    id: "japandi",
    name: { hy: "Ջապանդի", ru: "Джапанди" },
    base: f("oak", "#c79a63", "#e8dfd0"),
    rooms: {
      bedroom: f("oak", "#b07f4a", "#a9b49a"),
      kitchen: f("tile", "#cbbfa9", "#e8dfd0"),
      bathroom: f("concrete", "#b8ab98", "#d9c8ac"),
      hallway: f("oak", "#c79a63", "#d9c8ac"),
    },
  },
  {
    id: "loft",
    name: { hy: "Լոֆթ", ru: "Лофт" },
    base: f("concrete", "#8a8884", "#b3b1ab"),
    rooms: {
      living: f("walnut", "#6b4630", "#b3b1ab"),
      bedroom: f("walnut", "#4f3323", "#4a4a4c"),
      kitchen: f("concrete", "#a9a7a2", "#c4714f"),
      bathroom: f("tile", "#6f6f70", "#b3b1ab"),
    },
  },
  {
    id: "classic",
    name: { hy: "Դասական", ru: "Классика" },
    base: f("parquet", "#b98850", "#e8dfd0"),
    rooms: {
      bedroom: f("parquet", "#8f6238", "#d3a9a0"),
      kitchen: f("checker", "#efeae0", "#f4f1ea"),
      bathroom: f("marble", "#ece9e4", "#d9c8ac"),
      hallway: f("marble", "#e3d9c8", "#e8dfd0"),
    },
  },
  {
    id: "dark",
    name: { hy: "Մուգ մոդեռն", ru: "Тёмный модерн" },
    base: f("walnut", "#3a2a22", "#4a4a4c"),
    rooms: {
      living: f("walnut", "#3a2a22", "#2f5d50"),
      bedroom: f("walnut", "#4f3323", "#2b3a4d"),
      kitchen: f("tile", "#6f6f70", "#b3b1ab"),
      bathroom: f("marble", "#3b3d40", "#b3b1ab"),
      hallway: f("tile", "#a8a6a1", "#4a4a4c"),
    },
  },
  {
    id: "mediterranean",
    name: { hy: "Միջերկրածովյան", ru: "Средиземноморье" },
    base: f("tile", "#cbbfa9", "#f4f1ea"),
    rooms: {
      living: f("tile", "#cbbfa9", "#d9c8ac"),
      bedroom: f("oak", "#dcb98a", "#b5c7d3"),
      kitchen: f("checker", "#c4714f", "#f4f1ea"),
      bathroom: f("checker", "#b5c7d3", "#f4f1ea"),
      hallway: f("tile", "#cbbfa9", "#c9a13f"),
    },
  },
];

export const presetFinish = (preset: Preset, type: RoomType): PresetFinish => preset.rooms[type] ?? preset.base;
