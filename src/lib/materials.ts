import type { FloorMaterialId, RoomType } from "./types";

type L = { hy: string; ru: string };

export interface FloorMaterial {
  id: FloorMaterialId;
  label: L;
  /** English description for the AI prompt. */
  en: string;
  color: string;
  /** How many metres one texture tile covers. */
  size: number;
  roughness: number;
  tints: string[];
}

export const FLOORS: Record<FloorMaterialId, FloorMaterial> = {
  oak: {
    id: "oak",
    label: { hy: "Կաղնի", ru: "Дуб" },
    en: "natural oak planks",
    color: "#c79a63",
    size: 1.2,
    roughness: 0.62,
    tints: ["#c79a63", "#dcb98a", "#b07f4a", "#9a8468", "#e6d6bd"],
  },
  walnut: {
    id: "walnut",
    label: { hy: "Ընկույզ", ru: "Орех" },
    en: "dark walnut planks",
    color: "#6b4630",
    size: 1.2,
    roughness: 0.55,
    tints: ["#6b4630", "#4f3323", "#855a3c", "#3a2a22", "#74533f"],
  },
  laminate: {
    id: "laminate",
    label: { hy: "Լամինատ", ru: "Ламинат" },
    en: "light uniform laminate planks",
    color: "#d9c7a8",
    size: 1.5,
    roughness: 0.5,
    tints: ["#d9c7a8", "#c9c2b6", "#b9a88c", "#e7dfd0", "#9c948a"],
  },
  parquet: {
    id: "parquet",
    label: { hy: "Մանրահատակ", ru: "Паркет" },
    en: "basket-weave parquet",
    color: "#b98850",
    size: 1.2,
    roughness: 0.5,
    tints: ["#b98850", "#d0a873", "#8f6238", "#6e4a2e", "#c9b89a"],
  },
  tile: {
    id: "tile",
    label: { hy: "Կերամոգրանիտ", ru: "Керамогранит" },
    en: "large 60 cm porcelain tiles",
    color: "#d8d4cc",
    size: 1.2,
    roughness: 0.35,
    tints: ["#d8d4cc", "#f0ede6", "#a8a6a1", "#6f6f70", "#cbbfa9"],
  },
  checker: {
    id: "checker",
    label: { hy: "Շախմատ", ru: "Шахматка" },
    en: "two-tone checkerboard tiles",
    color: "#efeae0",
    size: 1.2,
    roughness: 0.3,
    tints: ["#efeae0", "#d9c8ac", "#a9b49a", "#b5c7d3", "#c4714f"],
  },
  marble: {
    id: "marble",
    label: { hy: "Մարմար", ru: "Мрамор" },
    en: "veined polished marble",
    color: "#ece9e4",
    size: 1.2,
    roughness: 0.18,
    tints: ["#ece9e4", "#e3d9c8", "#cfd3d1", "#3b3d40", "#d9c7c0"],
  },
  concrete: {
    id: "concrete",
    label: { hy: "Միկրոցեմենտ", ru: "Микроцемент" },
    en: "seamless microcement / polished concrete",
    color: "#a9a7a2",
    size: 2,
    roughness: 0.8,
    tints: ["#a9a7a2", "#c8c5be", "#8a8884", "#6a6966", "#b8ab98"],
  },
  carpet: {
    id: "carpet",
    label: { hy: "Կովրոլին", ru: "Ковролин" },
    en: "wall-to-wall carpet",
    color: "#8d8f8a",
    size: 0.8,
    roughness: 1,
    tints: ["#8d8f8a", "#b9a48a", "#5b7691", "#7f8463", "#d3a9a0"],
  },
};

export const PAINTS: { name: L; hex: string }[] = [
  { name: { hy: "Ձյունաճերմակ", ru: "Белый снег" }, hex: "#f4f1ea" },
  { name: { hy: "Կտավ", ru: "Лён" }, hex: "#e8dfd0" },
  { name: { hy: "Ավազ", ru: "Песок" }, hex: "#d9c8ac" },
  { name: { hy: "Կապուչինո", ru: "Капучино" }, hex: "#b9a48a" },
  { name: { hy: "Տերակոտա", ru: "Терракота" }, hex: "#c4714f" },
  { name: { hy: "Փոշոտ վարդ", ru: "Пыльная роза" }, hex: "#d3a9a0" },
  { name: { hy: "Մանանեխ", ru: "Горчица" }, hex: "#c9a13f" },
  { name: { hy: "Եղեսպակ", ru: "Шалфей" }, hex: "#a9b49a" },
  { name: { hy: "Ձիթապտուղ", ru: "Олива" }, hex: "#7f8463" },
  { name: { hy: "Զմրուխտ", ru: "Изумруд" }, hex: "#2f5d50" },
  { name: { hy: "Երկինք", ru: "Небо" }, hex: "#b5c7d3" },
  { name: { hy: "Ջինս", ru: "Деним" }, hex: "#5b7691" },
  { name: { hy: "Կեսգիշեր", ru: "Полночь" }, hex: "#2b3a4d" },
  { name: { hy: "Նարդոս", ru: "Лаванда" }, hex: "#b9b3cf" },
  { name: { hy: "Բետոն", ru: "Бетон" }, hex: "#b3b1ab" },
  { name: { hy: "Գրաֆիտ", ru: "Графит" }, hex: "#4a4a4c" },
];

export const ROOM_TYPE_LABEL: Record<RoomType, L> = {
  living: { hy: "Հյուրասենյակ", ru: "Гостиная" },
  bedroom: { hy: "Ննջասենյակ", ru: "Спальня" },
  kitchen: { hy: "Խոհանոց", ru: "Кухня" },
  bathroom: { hy: "Սանհանգույց", ru: "Санузел" },
  hallway: { hy: "Միջանցք", ru: "Прихожая" },
  balcony: { hy: "Պատշգամբ", ru: "Балкон" },
  storage: { hy: "Պահեստ", ru: "Кладовая" },
  other: { hy: "Սենյակ", ru: "Помещение" },
};

export const DEFAULT_FINISH: Record<RoomType, { floor: FloorMaterialId; wallColor: string }> = {
  living: { floor: "oak", wallColor: "#f4f1ea" },
  bedroom: { floor: "laminate", wallColor: "#e8dfd0" },
  kitchen: { floor: "tile", wallColor: "#f4f1ea" },
  bathroom: { floor: "marble", wallColor: "#b5c7d3" },
  hallway: { floor: "tile", wallColor: "#e8dfd0" },
  balcony: { floor: "concrete", wallColor: "#f4f1ea" },
  storage: { floor: "laminate", wallColor: "#f4f1ea" },
  other: { floor: "oak", wallColor: "#f4f1ea" },
};

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;
