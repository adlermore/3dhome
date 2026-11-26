"use client";

import { Check, ExternalLink, FilePlus2, ImageUp, Plus, RefreshCw, ScanLine, Sparkles, WandSparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  addElement,
  addRefFiles,
  analyzePlan,
  analyzeStyle,
  applyPreset,
  furnishRooms,
  pickPlanFile,
} from "@/lib/actions";
import { getElementThumb } from "@/lib/element-mesh";
import { DEPTS, ELEMENT_GROUPS, ELEMENTS, type ElementDef } from "@/lib/elements";
import { polygonArea } from "@/lib/geometry";
import { deptUrl, dims, num } from "@/lib/i18n";
import { FLOORS, PAINTS } from "@/lib/materials";
import { roomAt } from "@/lib/placement";
import { presetFinish, PRESETS, type Preset } from "@/lib/presets";
import { useStudio, useT } from "@/lib/store";
import { getFloorPreview } from "@/lib/textures";
import { ELEMENT_IDS, type Plan } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AnalyzeProgress } from "./onboarding";
import { FieldLabel, PlanSvg, Tip } from "./shared";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function RoomsTab({ plan }: { plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const selectedId = useStudio((s) => s.selectedId);
  const hoveredId = useStudio((s) => s.hoveredId);
  const select = useStudio((s) => s.select);
  const set = useStudio((s) => s.set);
  const total = plan.rooms.reduce((s, r) => s + polygonArea(r.polygon), 0);

  return (
    <>
      <ScrollArea className="min-h-0 flex-1">
        <ul className="space-y-0.5 p-2">
          {plan.rooms.map((r) => {
            const active = r.id === selectedId;
            const paint = PAINTS.find((p) => same(p.hex, r.wallColor))?.name[lang] ?? r.wallColor.toUpperCase();
            return (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => select(active ? null : r.id)}
                  onMouseEnter={() => set({ hoveredId: r.id })}
                  onMouseLeave={() => set({ hoveredId: null })}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    active ? "bg-secondary" : "hover:bg-muted",
                    !active && r.id === hoveredId && "bg-muted",
                  )}
                >
                  {/* a tiny swatch of the room: floor texture with a strip of wall paint */}
                  <span
                    className="relative size-9 shrink-0 overflow-hidden rounded-md border border-foreground/10 bg-cover"
                    style={{ backgroundImage: `url(${getFloorPreview(r.floor, r.floorColor)})` }}
                  >
                    <span
                      className="absolute inset-y-0 right-0 w-[38%] border-l border-foreground/10"
                      style={{ background: r.wallColor }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {FLOORS[r.floor].label[lang]} · {paint}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {num(polygonArea(r.polygon))} {t.sqm}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
      <div className="flex items-baseline justify-between border-t px-4 py-3 text-sm">
        <span className="text-muted-foreground">{t.total}</span>
        <span className="font-semibold tabular-nums">
          {num(total)} {t.sqm}
        </span>
      </div>
    </>
  );
}

/** An element in the library: its picture and name; a click stands it in a room. */
function ElementCard({ def }: { def: ElementDef }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const thumb = getElementThumb(def.id);
  const name = def.label[lang];
  return (
    <Tip label={`${name} · ${dims(def.w, def.d, def.h)} ${t.cm}`}>
      <button
        type="button"
        onClick={() => addElement(def.id)}
        className="group flex min-w-0 flex-col gap-1.5 text-left outline-none"
      >
        <span className="relative block aspect-square w-full overflow-hidden rounded-lg border border-foreground/10 bg-muted transition-shadow group-hover:ring-2 group-hover:ring-ring/40 group-focus-visible:ring-3 group-focus-visible:ring-ring/50 group-active:bg-secondary">
          {thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" draggable={false} className="size-full object-contain p-1" />
          )}
          <span className="absolute right-1 bottom-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Plus className="size-3" />
          </span>
        </span>
        <span className="line-clamp-2 min-h-[2.5em] text-[11px]/[1.25] [overflow-wrap:anywhere] text-muted-foreground group-hover:text-foreground">
          {name}
        </span>
      </button>
    </Tip>
  );
}

const GROUPED = ELEMENT_GROUPS.map((g) => ({
  ...g,
  defs: ELEMENT_IDS.map((id) => ELEMENTS[id]).filter((d) => d.group === g.id),
}));

/** The library of furniture, appliances and fixtures, grouped like Remont.am's catalogue. */
function ItemsTab({ plan }: { plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const selectedId = useStudio((s) => s.selectedId);
  const itemId = useStudio((s) => s.itemId);
  const item = plan.items.find((i) => i.id === itemId);
  const room = plan.rooms.find((r) => r.id === selectedId) ?? (item && roomAt(plan, item));

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="space-y-5 p-4">
        <section>
          <p className="text-xs/relaxed text-muted-foreground">{t.itemsHint}</p>
          <div className="mt-3 flex items-baseline justify-between gap-3 rounded-lg border bg-muted/50 px-3 py-2 text-xs">
            <span className="shrink-0 text-muted-foreground">{t.itemsRoom}</span>
            <span className="truncate font-medium">{room?.name ?? t.itemsRoomAuto}</span>
          </div>
          <Button variant="outline" className="mt-2 w-full" onClick={furnishRooms}>
            <WandSparkles />
            {t.furnish}
          </Button>
        </section>

        {GROUPED.map((g) => (
          <section key={g.id}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-muted-foreground">{g.label[lang]}</span>
              <Tip label={`${t.catalog}: ${DEPTS[g.dept][lang]}`} side="left">
                <a
                  href={deptUrl(g.dept, lang)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${t.catalog}: ${DEPTS[g.dept][lang]}`}
                  className="flex size-5 shrink-0 items-center justify-center rounded-sm text-brand outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ExternalLink className="size-3" />
                </a>
              </Tip>
            </div>
            <div className="grid grid-cols-3 gap-x-2 gap-y-3">
              {g.defs.map((def) => (
                <ElementCard key={def.id} def={def} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </ScrollArea>
  );
}

/** A preset drawn as a corner of a room: two wall colours over the floor. */
function PresetCard({ preset, active, onClick }: { preset: Preset; active: boolean; onClick: () => void }) {
  const lang = useStudio((s) => s.lang);
  const base = preset.base;
  const accent = (preset.rooms.bedroom ?? preset.rooms.living ?? base).wallColor;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "group rounded-lg border bg-card p-1.5 text-left outline-none transition-colors hover:border-ring/70 focus-visible:ring-3 focus-visible:ring-ring/50",
        active && "border-primary ring-1 ring-primary",
      )}
    >
      <span className="relative block aspect-[5/3] overflow-hidden rounded-md" style={{ background: base.wallColor }}>
        <span className="absolute inset-y-0 right-0 w-[40%]" style={{ background: accent }} />
        <span
          className="absolute inset-x-0 bottom-0 h-[42%]"
          style={{
            backgroundImage: `url(${getFloorPreview(base.floor, base.floorColor)})`,
            backgroundSize: "72px",
          }}
        />
        <span className="absolute inset-x-0 bottom-[42%] h-[3px] bg-white/90" />
        {active && (
          <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" />
          </span>
        )}
      </span>
      <span className="mt-1.5 block truncate px-0.5 text-xs font-medium">{preset.name[lang]}</span>
    </button>
  );
}

function StyleTab({ plan }: { plan: Plan }) {
  const t = useT();
  const refs = useStudio((s) => s.refs);
  const busy = useStudio((s) => s.busy);
  const style = useStudio((s) => s.style);
  const set = useStudio((s) => s.set);
  const input = useRef<HTMLInputElement>(null);

  const isActive = (preset: Preset) =>
    plan.rooms.every((r) => {
      const f = presetFinish(preset, r.type);
      return r.floor === f.floor && same(r.floorColor, f.floorColor) && same(r.wallColor, f.wallColor);
    });

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="space-y-5 p-4">
        <section>
          <FieldLabel>{t.presets}</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <PresetCard key={p.id} preset={p} active={isActive(p)} onClick={() => applyPreset(p)} />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t.presetsHint}</p>
        </section>

        <Separator />

        <section>
          <FieldLabel>{t.aiStyle}</FieldLabel>
          <p className="text-xs/relaxed text-muted-foreground">{t.refsHint}</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {refs.map((src, i) => (
              <div key={i} className="group relative aspect-square overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={t.removeRef}
                  onClick={() => set({ refs: refs.filter((_, j) => j !== i) })}
                  className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-foreground/80 text-background opacity-0 outline-none transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {refs.length < 4 && (
              <button
                type="button"
                aria-label={t.addRef}
                onClick={() => input.current?.click()}
                className="flex aspect-square items-center justify-center rounded-md border border-dashed border-input text-muted-foreground outline-none transition-colors hover:border-ring hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Plus className="size-4" />
              </button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              addRefFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Button className="mt-3 w-full" disabled={refs.length === 0 || !!busy} onClick={analyzeStyle}>
            {busy === "style" ? <Spinner /> : <Sparkles />}
            {busy === "style" ? t.styling : t.styleBtn}
          </Button>

          {style && (
            <div className="mt-3 rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium">{style.name}</p>
              <p className="mt-1 text-xs/relaxed text-muted-foreground">{style.summary}</p>
            </div>
          )}
        </section>
      </div>
    </ScrollArea>
  );
}

function PlanTab({ plan }: { plan: Plan }) {
  const t = useT();
  const planImage = useStudio((s) => s.planImage);
  const planNotes = useStudio((s) => s.planNotes);
  const busy = useStudio((s) => s.busy);
  const setCeiling = useStudio((s) => s.setCeiling);
  const set = useStudio((s) => s.set);
  const input = useRef<HTMLInputElement>(null);

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="space-y-5 p-4">
        <section>
          <FieldLabel>{t.source}</FieldLabel>
          <div className="relative overflow-hidden rounded-lg border bg-white">
            {planImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={planImage} alt={t.source} className="aspect-[4/3] w-full object-contain" />
            ) : (
              <div className="bg-muted/60 p-4">
                <PlanSvg plan={plan} className="mx-auto aspect-[4/3] w-full" gap="var(--muted)" />
              </div>
            )}
            {busy === "plan" && (
              <div className="absolute inset-0 bg-background/45">
                <div className="scan-beam" />
              </div>
            )}
          </div>
          {busy === "plan" ? (
            <AnalyzeProgress className="mt-3" />
          ) : (
            <div className="mt-2 grid gap-2">
              <Button variant="outline" onClick={() => input.current?.click()}>
                <ImageUp />
                {t.replace}
              </Button>
              <Button variant="outline" disabled={!planImage || !!busy} onClick={analyzePlan}>
                {planImage ? <RefreshCw /> : <ScanLine />}
                {t.rebuild}
              </Button>
            </div>
          )}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              pickPlanFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </section>

        {planNotes && (
          <section>
            <FieldLabel>{t.aiNotes}</FieldLabel>
            <p className="rounded-lg border bg-muted/50 p-3 text-xs/relaxed text-muted-foreground">{planNotes}</p>
          </section>
        )}

        <section>
          <FieldLabel
            aside={
              <span className="font-medium tabular-nums">
                {num(plan.ceilingHeight, 2)} {t.m}
              </span>
            }
          >
            {t.ceilingHeight}
          </FieldLabel>
          <Slider
            min={2.4}
            max={3.6}
            step={0.05}
            value={[plan.ceilingHeight]}
            onValueChange={([v]) => setCeiling(Math.round(v * 100) / 100)}
            aria-label={t.ceilingHeight}
          />
        </section>

        <Separator />

        <Button variant="ghost" className="w-full justify-start" onClick={() => set({ dialog: "reset" })}>
          <FilePlus2 />
          {t.newProject}
        </Button>
      </div>
    </ScrollArea>
  );
}

// Four tabs in 300 px: the Armenian labels are long, so they sit a little tighter than the default.
const tabClass = "flex-auto px-1 text-[13px]";

export function LeftPanel() {
  const t = useT();
  const plan = useStudio((s) => s.plan);
  const [tab, setTab] = useState("rooms");
  if (!plan) return null;

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-0">
      <div className="border-b p-2">
        {/* Text only, sized by content: the Armenian labels are long and uneven. */}
        <TabsList className="w-full">
          <TabsTrigger value="rooms" className={tabClass}>
            {t.tabRooms}
          </TabsTrigger>
          <TabsTrigger value="items" className={tabClass}>
            {t.tabItems}
          </TabsTrigger>
          <TabsTrigger value="style" className={tabClass}>
            {t.tabStyle}
          </TabsTrigger>
          <TabsTrigger value="plan" className={tabClass}>
            {t.tabPlan}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="rooms" className="flex min-h-0 flex-col">
        <RoomsTab plan={plan} />
      </TabsContent>
      <TabsContent value="items" className="flex min-h-0 flex-col">
        <ItemsTab plan={plan} />
      </TabsContent>
      <TabsContent value="style" className="flex min-h-0 flex-col">
        <StyleTab plan={plan} />
      </TabsContent>
      <TabsContent value="plan" className="flex min-h-0 flex-col">
        <PlanTab plan={plan} />
      </TabsContent>
    </Tabs>
  );
}
