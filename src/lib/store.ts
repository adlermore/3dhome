import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DICT, type Dict, type Lang } from "./i18n";
import type { Plan, Room } from "./types";

export type Finish = Partial<Pick<Room, "floor" | "floorColor" | "wallColor" | "name" | "type">>;

interface StudioState {
  lang: Lang;
  plan: Plan | null;
  selectedId: string | null;
  hoveredId: string | null;
  view: "3d" | "top";
  /** bumped to re-run the camera move for the current view */
  viewNonce: number;
  walls: "full" | "cut";
  labels: boolean;
  autoRotate: boolean;
  // session-only
  planImage: string | null;
  refs: string[];
  busy: null | "plan" | "style";
  planNotes: string | null;
  style: { name: string; summary: string } | null;
  dialog: null | "estimate" | "reset";
  past: Plan[];
  future: Plan[];

  set: (patch: Partial<StudioState>) => void;
  setPlan: (plan: Plan | null) => void;
  select: (id: string | null) => void;
  updateRoom: (id: string, patch: Finish) => void;
  updateAll: (patch: Finish) => void;
  applyFinishes: (items: ({ id: string } & Finish)[]) => void;
  setCeiling: (height: number) => void;
  undo: () => void;
  redo: () => void;
}

const HISTORY = 60;
/** Rapid edits of the same thing (dragging a colour picker, typing a name) are one undo step. */
let lastEdit = { key: "", at: 0 };

const mapRooms = (plan: Plan, fn: (r: Room) => Room): Plan => ({ ...plan, rooms: plan.rooms.map(fn) });

export const useStudio = create<StudioState>()(
  persist(
    (set) => {
      const edit = (key: string, fn: (plan: Plan) => Plan) =>
        set((s) => {
          if (!s.plan) return s;
          const now = Date.now();
          const merge = key === lastEdit.key && now - lastEdit.at < 800;
          lastEdit = { key, at: now };
          return {
            plan: fn(s.plan),
            past: merge ? s.past : [...s.past.slice(-(HISTORY - 1)), s.plan],
            future: [],
          };
        });

      return {
        lang: "hy",
        plan: null,
        selectedId: null,
        hoveredId: null,
        view: "3d",
        viewNonce: 0,
        walls: "full",
        labels: true,
        autoRotate: false,
        planImage: null,
        refs: [],
        busy: null,
        planNotes: null,
        style: null,
        dialog: null,
        past: [],
        future: [],

        set: (patch) => set(patch),
        setPlan: (plan) => {
          lastEdit = { key: "", at: 0 };
          set({
            plan,
            selectedId: null,
            hoveredId: null,
            view: "3d",
            past: [],
            future: [],
            style: null,
          });
        },
        select: (selectedId) => set({ selectedId }),
        updateRoom: (id, patch) =>
          edit(`${id}:${Object.keys(patch).sort().join()}`, (plan) =>
            mapRooms(plan, (r) => (r.id === id ? { ...r, ...patch } : r)),
          ),
        updateAll: (patch) =>
          edit(`all:${Object.keys(patch).sort().join()}`, (plan) => mapRooms(plan, (r) => ({ ...r, ...patch }))),
        applyFinishes: (items) =>
          edit(`batch:${Date.now()}`, (plan) =>
            mapRooms(plan, (r) => {
              const hit = items.find((i) => i.id === r.id);
              return hit ? { ...r, ...hit } : r;
            }),
          ),
        setCeiling: (ceilingHeight) => edit("ceiling", (plan) => ({ ...plan, ceilingHeight })),
        undo: () =>
          set((s) => {
            if (!s.plan || s.past.length === 0) return s;
            lastEdit = { key: "", at: 0 };
            return {
              plan: s.past[s.past.length - 1],
              past: s.past.slice(0, -1),
              future: [s.plan, ...s.future],
            };
          }),
        redo: () =>
          set((s) => {
            if (!s.plan || s.future.length === 0) return s;
            lastEdit = { key: "", at: 0 };
            return {
              plan: s.future[0],
              past: [...s.past, s.plan],
              future: s.future.slice(1),
            };
          }),
      };
    },
    {
      name: "remont-3d-studio",
      partialize: (s) => ({
        lang: s.lang,
        plan: s.plan,
        walls: s.walls,
        labels: s.labels,
        planNotes: s.planNotes,
      }),
    },
  ),
);

export function useT(): Dict {
  return DICT[useStudio((s) => s.lang)];
}
