"use client";

import { Box, CircleHelp, Grid2x2, Maximize, Rotate3d, Scissors, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { polygonArea } from "@/lib/geometry";
import { num, roomsCount } from "@/lib/i18n";
import { useStudio, useT } from "@/lib/store";
import { Tip } from "./shared";

// The view is one-of-two, so its active side is solid; independent switches get a tinted "on".
// Styled through aria-* because the tooltip trigger wrapping each control overwrites data-state.
const viewItem = "aria-checked:bg-foreground aria-checked:text-background aria-checked:hover:bg-foreground/90";
const switchItem = "aria-pressed:bg-primary/15 aria-pressed:text-brand aria-pressed:hover:bg-primary/20";

export function ViewportToolbar() {
  const t = useT();
  const view = useStudio((s) => s.view);
  const walls = useStudio((s) => s.walls);
  const labels = useStudio((s) => s.labels);
  const autoRotate = useStudio((s) => s.autoRotate);
  const set = useStudio((s) => s.set);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-3">
      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border bg-background p-1 shadow-lg shadow-black/[0.06]">
        <ToggleGroup
          type="single"
          value={view}
          onValueChange={(v) => v && set({ view: v as "3d" | "top" })}
          spacing={1}
        >
          <Tip label={t.view3d} kbd="1">
            <ToggleGroupItem value="3d" className={viewItem}>
              <Box />
              {t.view3dShort}
            </ToggleGroupItem>
          </Tip>
          <Tip label={t.viewTop} kbd="2">
            <ToggleGroupItem value="top" className={viewItem}>
              <Grid2x2 />
              {t.viewTopShort}
            </ToggleGroupItem>
          </Tip>
        </ToggleGroup>

        <Separator orientation="vertical" className="mx-0.5 my-1.5" />

        <Tip label={t.wallsCut} kbd="W">
          <Toggle
            className={switchItem}
            pressed={walls === "cut"}
            onPressedChange={(on) => set({ walls: on ? "cut" : "full" })}
            aria-label={t.wallsCut}
          >
            <Scissors />
          </Toggle>
        </Tip>
        <Tip label={t.labels} kbd="L">
          <Toggle
            className={switchItem}
            pressed={labels}
            onPressedChange={(on) => set({ labels: on })}
            aria-label={t.labels}
          >
            <Tag />
          </Toggle>
        </Tip>
        <Tip label={t.rotate} kbd="R">
          <Toggle
            className={switchItem}
            pressed={autoRotate && view === "3d"}
            onPressedChange={(on) => set({ autoRotate: on, view: "3d" })}
            aria-label={t.rotate}
          >
            <Rotate3d />
          </Toggle>
        </Tip>

        <Separator orientation="vertical" className="mx-0.5 my-1.5" />

        <Tip label={t.resetView} kbd="F">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.resetView}
            onClick={() => set({ viewNonce: useStudio.getState().viewNonce + 1 })}
          >
            <Maximize />
          </Button>
        </Tip>
        <Popover>
          <Tip label={t.help}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t.help}>
                <CircleHelp />
              </Button>
            </PopoverTrigger>
          </Tip>
          <PopoverContent side="top" align="end" sideOffset={10} className="w-64 p-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">{t.help}</p>
            <dl className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-sm">
              {[
                [t.helpOrbit, t.mouseLeft],
                [t.helpPan, t.mouseRight],
                [t.helpZoom, t.mouseWheel],
                [t.view3d, "1"],
                [t.viewTop, "2"],
                [t.wallsCut, "W"],
                [t.labels, "L"],
                [t.rotate, "R"],
                [t.resetView, "F"],
                [t.deselect, "Esc"],
                [t.helpMove, t.mouseDrag],
                [t.helpRotateItem, "Q / E"],
                [t.helpRemoveItem, "Del"],
              ].map(([what, key]) => (
                <div key={what} className="contents">
                  <dt className="truncate">{what}</dt>
                  <dd className="justify-self-end">
                    <Kbd>{key}</Kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}

/** Quiet read-out of the project's size in the viewport corner. */
export function ViewportStats() {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const plan = useStudio((s) => s.plan);
  if (!plan) return null;
  const total = plan.rooms.reduce((s, r) => s + polygonArea(r.polygon), 0);
  return (
    <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-lg border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground max-lg:hidden">
      <span className="font-semibold text-foreground tabular-nums">
        {num(total)} {t.sqm}
      </span>
      <span className="size-0.5 rounded-full bg-muted-foreground/60" />
      <span className="tabular-nums">{roomsCount(plan.rooms.length, lang)}</span>
      <span className="size-0.5 rounded-full bg-muted-foreground/60" />
      <span className="tabular-nums">
        {t.ceiling.toLowerCase()} {num(plan.ceilingHeight, 2)} {t.m}
      </span>
    </div>
  );
}
