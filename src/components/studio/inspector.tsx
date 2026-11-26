"use client";

import {
  Calculator,
  Check,
  Copy,
  CopyCheck,
  ExternalLink,
  Layers,
  MousePointerClick,
  PaintRoller,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { applyToAll, duplicateItem, removeItem, rotateItem } from "@/lib/actions";
import { getElementThumb } from "@/lib/element-mesh";
import { DEPTS, ELEMENT_GROUPS, ELEMENTS } from "@/lib/elements";
import { estimate, FLOOR_RESERVE, paintLitres, roomMetrics } from "@/lib/estimate";
import { CATALOG_URL, deptUrl, dims, num } from "@/lib/i18n";
import { FLOORS, PAINTS, ROOM_TYPE_LABEL } from "@/lib/materials";
import { roomAt } from "@/lib/placement";
import { useStudio, useT } from "@/lib/store";
import { getFloorPreview } from "@/lib/textures";
import { FLOOR_IDS, ROOM_TYPES, type Item, type Plan, type Room, type RoomType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColorField } from "./color-field";
import { FieldLabel, Tip } from "./shared";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function Swatch({
  color,
  active,
  label,
  onClick,
  className,
}: {
  color: string;
  active: boolean;
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        style={{ background: color }}
        className={cn(
          "relative rounded-md border border-foreground/15 outline-none transition-shadow hover:ring-2 hover:ring-ring/40 focus-visible:ring-3 focus-visible:ring-ring/50",
          active && "ring-2 ring-primary ring-offset-2 ring-offset-background hover:ring-primary",
          className,
        )}
      />
    </Tip>
  );
}

/** What this finish means at the till: a quantity and a way to the catalogue. */
function Needed({ label, value, note }: { label: string; value: string; note: string }) {
  const t = useT();
  return (
    <div className="rounded-lg border bg-muted/50 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold tabular-nums">{value}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{note}</span>
        <a
          href={CATALOG_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 rounded-sm font-medium text-brand outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t.catalog}
          <ExternalLink className="size-3" />
        </a>
      </div>
    </div>
  );
}

function RoomInspector({ room, plan }: { room: Room; plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const updateRoom = useStudio((s) => s.updateRoom);
  const select = useStudio((s) => s.select);
  const [tab, setTab] = useState("floor");

  const metrics = useMemo(() => roomMetrics(room, plan), [room, plan]);
  const paintName = PAINTS.find((p) => same(p.hex, room.wallColor))?.name[lang] ?? t.custom;

  return (
    <>
      <div className="flex items-start gap-2 border-b p-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Input
            value={room.name}
            aria-label={t.roomName}
            className="font-medium"
            onChange={(e) => updateRoom(room.id, { name: e.target.value })}
          />
          <div className="flex items-center gap-2">
            <Select value={room.type} onValueChange={(v) => updateRoom(room.id, { type: v as RoomType })}>
              <SelectTrigger size="sm" className="min-w-0 flex-1" aria-label={t.roomType}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROOM_TYPES.map((rt) => (
                  <SelectItem key={rt} value={rt}>
                    {ROOM_TYPE_LABEL[rt][lang]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {num(metrics.area)} {t.sqm}
            </span>
          </div>
        </div>
        <Tip label={t.deselect} kbd="Esc" side="left">
          <Button variant="ghost" size="icon-sm" aria-label={t.deselect} onClick={() => select(null)}>
            <X />
          </Button>
        </Tip>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-0">
        <div className="border-b p-2">
          <TabsList className="w-full">
            <TabsTrigger value="floor">
              <Layers />
              {t.floor}
            </TabsTrigger>
            <TabsTrigger value="walls">
              <PaintRoller />
              {t.walls}
            </TabsTrigger>
          </TabsList>
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <TabsContent value="floor" className="space-y-5 p-4">
            <section>
              <FieldLabel aside={FLOORS[room.floor].label[lang]}>{t.material}</FieldLabel>
              <div className="grid grid-cols-3 gap-x-2 gap-y-3">
                {FLOOR_IDS.map((id) => {
                  const f = FLOORS[id];
                  const active = id === room.floor;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateRoom(room.id, { floor: id, floorColor: f.color })}
                      className="group flex min-w-0 flex-col gap-1.5 text-left outline-none"
                    >
                      <span
                        className={cn(
                          "relative block aspect-square w-full overflow-hidden rounded-lg border border-foreground/10 bg-cover transition-shadow group-hover:ring-2 group-hover:ring-ring/40 group-focus-visible:ring-3 group-focus-visible:ring-ring/50",
                          active && "ring-2 ring-primary ring-offset-2 ring-offset-background group-hover:ring-primary",
                        )}
                        style={{
                          backgroundImage: `url(${getFloorPreview(id, active ? room.floorColor : f.color)})`,
                        }}
                      >
                        {active && (
                          <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-3" />
                          </span>
                        )}
                      </span>
                      <span className={cn("truncate text-xs", active ? "font-medium" : "text-muted-foreground")}>
                        {f.label[lang]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <FieldLabel>{t.color}</FieldLabel>
              <div className="flex items-center gap-2">
                {FLOORS[room.floor].tints.map((c) => (
                  <Swatch
                    key={c}
                    color={c}
                    label={c.toUpperCase()}
                    active={same(c, room.floorColor)}
                    onClick={() => updateRoom(room.id, { floorColor: c })}
                    className="size-6"
                  />
                ))}
                <div className="flex-1" />
                <ColorField
                  label={t.custom}
                  value={room.floorColor}
                  onChange={(hex) => updateRoom(room.id, { floorColor: hex })}
                />
              </div>
            </section>

            <Needed
              label={t.needed}
              value={`${num(metrics.area * FLOOR_RESERVE)} ${t.sqm}`}
              note={t.reserve}
            />

            <Button
              variant="outline"
              className="w-full"
              onClick={() => applyToAll({ floor: room.floor, floorColor: room.floorColor })}
            >
              <CopyCheck />
              {t.applyAll}
            </Button>
          </TabsContent>

          <TabsContent value="walls" className="space-y-5 p-4">
            <section>
              <FieldLabel aside={paintName}>{t.paint}</FieldLabel>
              <div className="grid grid-cols-8 gap-1.5">
                {PAINTS.map((p) => (
                  <Swatch
                    key={p.hex}
                    color={p.hex}
                    label={p.name[lang]}
                    active={same(p.hex, room.wallColor)}
                    onClick={() => updateRoom(room.id, { wallColor: p.hex })}
                    className="aspect-square w-full"
                  />
                ))}
              </div>
            </section>

            <section className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t.custom}</span>
              <ColorField
                label={t.custom}
                value={room.wallColor}
                onChange={(hex) => updateRoom(room.id, { wallColor: hex })}
              />
            </section>

            <Needed
              label={`${t.paint}, ${t.coats}`}
              value={`≈ ${num(paintLitres(metrics.wallArea))} ${t.litre}`}
              note={`${t.wallArea}: ${num(metrics.wallArea)} ${t.sqm}`}
            />

            <Button variant="outline" className="w-full" onClick={() => applyToAll({ wallColor: room.wallColor })}>
              <CopyCheck />
              {t.applyAll}
            </Button>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </>
  );
}

const mod = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "⌘" : "Ctrl";

/** An element standing in a room: what it is, its colour, and the things to do with it. */
function ItemInspector({ item, plan }: { item: Item; plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const updateItem = useStudio((s) => s.updateItem);
  const selectItem = useStudio((s) => s.selectItem);
  const def = ELEMENTS[item.kind];
  const color = item.color ?? def.color;
  const room = roomAt(plan, item);
  const group = ELEMENT_GROUPS.find((g) => g.id === def.group);
  const thumb = getElementThumb(item.kind);

  return (
    <>
      <div className="flex items-start gap-3 border-b p-3">
        <span className="size-11 shrink-0 overflow-hidden rounded-lg border border-foreground/10 bg-muted">
          {thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="size-full object-contain p-0.5" />
          )}
        </span>
        <div className="min-w-0 flex-1 py-0.5">
          <h2 className="truncate text-sm font-semibold">{def.label[lang]}</h2>
          <p className="truncate text-xs text-muted-foreground">{group?.label[lang]}</p>
        </div>
        <Tip label={t.deselect} kbd="Esc" side="left">
          <Button variant="ghost" size="icon-sm" aria-label={t.deselect} onClick={() => selectItem(null)}>
            <X />
          </Button>
        </Tip>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-4">
          <div className="grid grid-cols-2 gap-2">
            <Stat value={`${dims(def.w, def.d, def.h)} ${t.cm}`} label={t.size} />
            <Stat value={room?.name ?? "—"} label={t.itemsRoom} />
          </div>

          <section>
            <FieldLabel>{t.color}</FieldLabel>
            <div className="flex items-center gap-2">
              {def.tints.map((c) => (
                <Swatch
                  key={c}
                  color={c}
                  label={c.toUpperCase()}
                  active={same(c, color)}
                  onClick={() => updateItem(item.id, { color: c })}
                  className="size-6"
                />
              ))}
              <div className="flex-1" />
              <ColorField label={t.custom} value={color} onChange={(hex) => updateItem(item.id, { color: hex })} />
            </div>
          </section>

          <section className="grid grid-cols-2 gap-2">
            <Tip label={t.rotateLeft} kbd="Q">
              <Button variant="outline" aria-label={t.rotateLeft} onClick={() => rotateItem(1)}>
                <RotateCcw />
                45°
              </Button>
            </Tip>
            <Tip label={t.rotateRight} kbd="E">
              <Button variant="outline" aria-label={t.rotateRight} onClick={() => rotateItem(-1)}>
                <RotateCw />
                45°
              </Button>
            </Tip>
            <Tip label={t.duplicate} kbd={`${mod} D`}>
              <Button variant="outline" onClick={duplicateItem}>
                <Copy />
                <span className="truncate">{t.duplicate}</span>
              </Button>
            </Tip>
            <Tip label={t.remove} kbd="Del">
              <Button variant="outline" onClick={removeItem}>
                <Trash2 />
                <span className="truncate">{t.remove}</span>
              </Button>
            </Tip>
          </section>

          {/* Where this is sold: the catalogue department it belongs to. */}
          <div className="rounded-lg border bg-muted/50 p-3">
            <div className="text-xs text-muted-foreground">{t.onSite}</div>
            <div className="mt-0.5 text-sm font-semibold">{DEPTS[def.dept][lang]}</div>
            <a
              href={deptUrl(def.dept, lang)}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 rounded-sm text-xs font-medium text-brand outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t.catalog}
              <ExternalLink className="size-3" />
            </a>
          </div>

          <p className="flex gap-2 text-xs/relaxed text-muted-foreground">
            <MousePointerClick className="mt-0.5 size-3.5 shrink-0" />
            {t.itemTip}
          </p>
        </div>
      </ScrollArea>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-lg border bg-card px-2.5 py-2">
      <div className="truncate text-sm font-semibold tabular-nums">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function ProjectOverview({ plan }: { plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const set = useStudio((s) => s.set);
  const est = useMemo(() => estimate(plan), [plan]);

  return (
    <>
      <div className="border-b p-4">
        <h2 className="text-sm font-semibold">{t.project}</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat value={`${num(est.floorArea)} ${t.sqm}`} label={t.area} />
          <Stat value={String(plan.rooms.length)} label={t.rooms} />
          <Stat value={`${num(plan.ceilingHeight, 2)} ${t.m}`} label={t.ceiling} />
        </div>
        <p className="mt-3 flex gap-2 text-xs/relaxed text-muted-foreground">
          <MousePointerClick className="mt-0.5 size-3.5 shrink-0" />
          {t.pickRoom}
        </p>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-4">
          <section>
            <FieldLabel>{t.flooring}</FieldLabel>
            <ul className="space-y-2">
              {est.floors.map((f) => (
                <li key={`${f.floor}${f.color}`} className="flex items-center gap-2.5">
                  <span
                    className="size-8 shrink-0 rounded-md border border-foreground/10 bg-cover"
                    style={{ backgroundImage: `url(${getFloorPreview(f.floor, f.color)})` }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{FLOORS[f.floor].label[lang]}</span>
                    <span className="block truncate text-xs text-muted-foreground">{f.rooms.join(", ")}</span>
                  </span>
                  <span className="text-sm font-medium tabular-nums">
                    {num(f.qty)} {t.sqm}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <FieldLabel>{t.paintSec}</FieldLabel>
            <ul className="space-y-2">
              {est.paints.map((p) => (
                <li key={p.color} className="flex items-center gap-2.5">
                  <span
                    className="size-8 shrink-0 rounded-md border border-foreground/15"
                    style={{ background: p.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      {PAINTS.find((x) => same(x.hex, p.color))?.name[lang] ?? p.color.toUpperCase()}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{p.rooms.join(", ")}</span>
                  </span>
                  <span className="text-sm font-medium tabular-nums">
                    {num(p.litres)} {t.litre}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {est.items.length > 0 && (
            <section>
              <FieldLabel>{t.furnishing}</FieldLabel>
              <ul className="space-y-2">
                {est.items.map((line) => (
                  <li key={line.kind} className="flex items-center gap-2.5">
                    <span className="size-8 shrink-0 overflow-hidden rounded-md border border-foreground/10 bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={getElementThumb(line.kind) || undefined} alt="" className="size-full object-contain" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{ELEMENTS[line.kind].label[lang]}</span>
                      <span className="block truncate text-xs text-muted-foreground">{line.rooms.join(", ")}</span>
                    </span>
                    <span className="text-sm font-medium tabular-nums">
                      {line.count} {t.pcs}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Button variant="outline" className="w-full" onClick={() => set({ dialog: "estimate" })}>
            <Calculator />
            {t.details}
          </Button>
        </div>
      </ScrollArea>
    </>
  );
}

export function Inspector() {
  const plan = useStudio((s) => s.plan);
  const selectedId = useStudio((s) => s.selectedId);
  const itemId = useStudio((s) => s.itemId);
  if (!plan) return null;
  const item = plan.items.find((i) => i.id === itemId);
  if (item) return <ItemInspector item={item} plan={plan} />;
  const room = plan.rooms.find((r) => r.id === selectedId);
  return room ? <RoomInspector room={room} plan={plan} /> : <ProjectOverview plan={plan} />;
}
