import { toast } from "sonner";
import { demoPlan } from "./demo-plan";
import { polygonArea } from "./geometry";
import { DICT } from "./i18n";
import { presetFinish, type Preset } from "./presets";
import { useStudio } from "./store";
import type { Plan, Room } from "./types";

/** Downscales in the browser so uploads stay small and within the API's image limits. */
async function toDataUrl(file: File, max = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.88);
}

async function post<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "");
  return data as T;
}

const st = () => useStudio.getState();
const t = () => DICT[st().lang];
const errText = (e: unknown) => (e instanceof Error && e.message ? e.message : t().errGeneric);
const undoAction = () => ({ label: t().undo, onClick: () => st().undo() });

export async function pickPlanFile(file?: File | null) {
  if (!file) return;
  try {
    st().set({ planImage: await toDataUrl(file) });
  } catch {
    toast.error(t().errFile);
  }
}

export async function addRefFiles(files: FileList | null) {
  if (!files) return;
  const urls: string[] = [];
  let failed = false;
  for (const f of Array.from(files).slice(0, 4 - st().refs.length)) {
    try {
      urls.push(await toDataUrl(f, 1200));
    } catch {
      failed = true;
    }
  }
  if (failed) toast.error(t().errFile);
  st().set({ refs: [...st().refs, ...urls].slice(0, 4) });
}

export function openDemo() {
  st().setPlan(demoPlan(st().lang));
  st().set({ planNotes: null, planImage: null });
}

export function newProject() {
  cancelAnalyze();
  st().setPlan(null);
  st().set({ planImage: null, planNotes: null, refs: [] });
}

let planRequest: AbortController | null = null;

export function cancelAnalyze() {
  planRequest?.abort();
}

export async function analyzePlan() {
  const { planImage, busy, lang } = st();
  if (!planImage || busy) return;
  planRequest = new AbortController();
  st().set({ busy: "plan" });
  try {
    const data = await post<{ plan: Plan; notes: string }>(
      "/api/analyze-plan",
      { image: planImage, lang },
      planRequest.signal,
    );
    st().setPlan(data.plan);
    st().set({ planNotes: data.notes });
    toast.success(t().planReady, { description: data.notes });
  } catch (e) {
    if (planRequest.signal.aborted) toast(t().canceled);
    else toast.error(errText(e));
  } finally {
    planRequest = null;
    st().set({ busy: null });
  }
}

export async function analyzeStyle() {
  const { plan, refs, busy, lang } = st();
  if (!plan || refs.length === 0 || busy) return;
  st().set({ busy: "style" });
  try {
    const data = await post<{
      styleName: string;
      summary: string;
      rooms: ({ id: string } & Partial<Room>)[];
    }>("/api/analyze-style", {
      lang,
      images: refs,
      rooms: plan.rooms.map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        area: +polygonArea(r.polygon).toFixed(1),
      })),
    });
    st().applyFinishes(data.rooms);
    st().set({ style: { name: data.styleName, summary: data.summary } });
    toast.success(data.styleName, { description: data.summary, action: undoAction() });
  } catch (e) {
    toast.error(errText(e));
  } finally {
    st().set({ busy: null });
  }
}

export function applyPreset(preset: Preset) {
  const { plan, lang } = st();
  if (!plan) return;
  st().applyFinishes(plan.rooms.map((r) => ({ id: r.id, ...presetFinish(preset, r.type) })));
  st().set({ style: null });
  toast.success(`${t().styleApplied}: ${preset.name[lang]}`, { action: undoAction() });
}

export function applyToAll(patch: Parameters<ReturnType<typeof st>["updateAll"]>[0]) {
  st().updateAll(patch);
  toast.success(t().appliedAll, { action: undoAction() });
}
