import type { Lang } from "./i18n";
import { normalizePlan } from "./normalize";
import { furnish } from "./placement";
import type { Plan, Pt } from "./types";

const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const seg = (kind: "door" | "window", ax: number, ay: number, bx: number, by: number) => ({
  kind,
  a: { x: ax, y: ay },
  b: { x: bx, y: by },
});

const NAMES = {
  hy: ["Հյուրասենյակ", "Խոհանոց", "Ննջասենյակ", "Միջանցք", "Լոգասենյակ"],
  ru: ["Гостиная", "Кухня", "Спальня", "Прихожая", "Ванная"],
};

export function demoPlan(lang: Lang): Plan {
  const n = NAMES[lang];
  const plan = normalizePlan(
    {
      ceilingHeight: 2.7,
      rooms: [
        { name: n[0], type: "living", polygon: rect(0, 0, 5.4, 4.2) },
        { name: n[1], type: "kitchen", polygon: rect(5.4, 0, 9.6, 4.2) },
        { name: n[2], type: "bedroom", polygon: rect(0, 4.2, 4.2, 7.8) },
        { name: n[3], type: "hallway", polygon: rect(4.2, 4.2, 7.5, 7.8) },
        { name: n[4], type: "bathroom", polygon: rect(7.5, 4.2, 9.6, 7.8) },
      ],
      openings: [
        seg("window", 1.5, 0, 3.9, 0),
        seg("window", 6.6, 0, 8.4, 0),
        seg("window", 0, 5.2, 0, 6.8),
        seg("door", 5.4, 1.2, 5.4, 3.0),
        seg("door", 4.4, 4.2, 5.3, 4.2),
        seg("door", 5.9, 4.2, 6.8, 4.2),
        seg("door", 4.2, 5.5, 4.2, 6.4),
        seg("door", 7.5, 5.2, 7.5, 6.0),
        seg("door", 5.4, 7.8, 6.4, 7.8),
      ],
    },
    lang,
  );
  // The demo comes furnished, to show what the rooms can hold.
  let next = 0;
  plan.items = furnish(
    plan,
    plan.rooms.map((r) => r.id),
    () => `d${++next}`,
  );
  return plan;
}
