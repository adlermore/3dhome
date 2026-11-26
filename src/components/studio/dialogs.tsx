"use client";

import { ExternalLink } from "lucide-react";
import { useMemo } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { newProject } from "@/lib/actions";
import { getElementThumb } from "@/lib/element-mesh";
import { DEPTS, ELEMENTS } from "@/lib/elements";
import { estimate } from "@/lib/estimate";
import { CATALOG_URL, deptUrl, num } from "@/lib/i18n";
import { FLOORS, PAINTS } from "@/lib/materials";
import { useStudio, useT } from "@/lib/store";
import { getFloorPreview } from "@/lib/textures";
import type { Plan } from "@/lib/types";

function EstimateTables({ plan }: { plan: Plan }) {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const est = useMemo(() => estimate(plan), [plan]);
  const head = "h-8 text-xs font-medium text-muted-foreground";
  const qty = "text-right font-semibold tabular-nums";
  const areaCell = "text-right text-muted-foreground tabular-nums";
  const roomsCell = "max-w-0 truncate text-muted-foreground";

  return (
    <Table className="table-fixed">
      <colgroup>
        <col className="w-[36%]" />
        <col />
        <col className="w-[16%]" />
        <col className="w-[18%]" />
      </colgroup>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={head}>{t.colItem}</TableHead>
          <TableHead className={head}>{t.colRooms}</TableHead>
          <TableHead className={`${head} text-right`}>{t.colArea}</TableHead>
          <TableHead className={`${head} text-right`}>{t.colQty}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableCell colSpan={4} className="py-1.5 text-xs font-medium">
            {t.flooring}
          </TableCell>
        </TableRow>
        {est.floors.map((f) => (
          <TableRow key={`${f.floor}${f.color}`}>
            <TableCell>
              <span className="flex items-center gap-2.5">
                <span
                  className="size-7 shrink-0 rounded-md border border-foreground/10 bg-cover"
                  style={{ backgroundImage: `url(${getFloorPreview(f.floor, f.color)})` }}
                />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{FLOORS[f.floor].label[lang]}</span>
                  <span className="block font-mono text-[11px] text-muted-foreground uppercase">{f.color}</span>
                </span>
              </span>
            </TableCell>
            <TableCell className={roomsCell}>{f.rooms.join(", ")}</TableCell>
            <TableCell className={areaCell}>
              {num(f.area)} {t.sqm}
            </TableCell>
            <TableCell className={qty}>
              {num(f.qty)} {t.sqm}
            </TableCell>
          </TableRow>
        ))}

        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableCell colSpan={4} className="py-1.5 text-xs font-medium">
            {t.paintSec} · {t.coats}
          </TableCell>
        </TableRow>
        {est.paints.map((p) => (
          <TableRow key={p.color}>
            <TableCell>
              <span className="flex items-center gap-2.5">
                <span className="size-7 shrink-0 rounded-md border border-foreground/15" style={{ background: p.color }} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {PAINTS.find((x) => x.hex.toLowerCase() === p.color.toLowerCase())?.name[lang] ?? t.custom}
                  </span>
                  <span className="block font-mono text-[11px] text-muted-foreground uppercase">{p.color}</span>
                </span>
              </span>
            </TableCell>
            <TableCell className={roomsCell}>{p.rooms.join(", ")}</TableCell>
            <TableCell className={areaCell}>
              {num(p.area)} {t.sqm}
            </TableCell>
            <TableCell className={qty}>
              {num(p.litres)} {t.litre}
            </TableCell>
          </TableRow>
        ))}

        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableCell colSpan={4} className="py-1.5 text-xs font-medium">
            {t.baseboard}
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell colSpan={3} className={roomsCell}>
            {t.baseboardNote}
          </TableCell>
          <TableCell className={qty}>
            {Math.ceil(est.baseboard)} {t.m}
          </TableCell>
        </TableRow>

        {est.items.length > 0 && (
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableCell colSpan={4} className="py-1.5 text-xs font-medium">
              {t.furnishing}
            </TableCell>
          </TableRow>
        )}
        {est.items.map((line) => {
          const def = ELEMENTS[line.kind];
          return (
            <TableRow key={line.kind}>
              <TableCell>
                <span className="flex items-center gap-2.5">
                  <span className="size-7 shrink-0 overflow-hidden rounded-md border border-foreground/10 bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={getElementThumb(line.kind) || undefined} alt="" className="size-full object-contain" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{def.label[lang]}</span>
                    <a
                      href={deptUrl(def.dept, lang)}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate rounded-sm text-[11px] text-brand outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {DEPTS[def.dept][lang]}
                    </a>
                  </span>
                </span>
              </TableCell>
              <TableCell className={roomsCell} colSpan={2}>
                {line.rooms.join(", ")}
              </TableCell>
              <TableCell className={qty}>
                {line.count} {t.pcs}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** Dialogs any part of the studio can open through the store. */
export function StudioDialogs() {
  const t = useT();
  const plan = useStudio((s) => s.plan);
  const dialog = useStudio((s) => s.dialog);
  const set = useStudio((s) => s.set);
  const close = (open: boolean) => !open && set({ dialog: null });

  return (
    <>
      <Dialog open={dialog === "estimate" && !!plan} onOpenChange={close}>
        <DialogContent className="gap-0 p-0 sm:max-w-2xl">
          <DialogHeader className="p-4 pr-12">
            <DialogTitle>{t.estTitle}</DialogTitle>
            <DialogDescription>{t.estDesc}</DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[min(60dvh,560px)] border-y">{plan && <EstimateTables plan={plan} />}</ScrollArea>
          <DialogFooter className="m-0 border-t-0">
            <Button asChild>
              <a href={CATALOG_URL} target="_blank" rel="noreferrer">
                {t.openCatalog}
                <ExternalLink />
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog === "reset"} onOpenChange={close}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.resetTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.resetDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={newProject}>
              {t.resetConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
