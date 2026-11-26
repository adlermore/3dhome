"use client";

import { PanelLeft, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { duplicateItem, openDemo, removeItem, rotateItem } from "@/lib/actions";
import { useStudio, useT } from "@/lib/store";
import { StudioDialogs } from "./dialogs";
import { Inspector } from "./inspector";
import { LeftPanel } from "./left-panel";
import { Onboarding } from "./onboarding";
import Scene from "./scene";
import { TopBar } from "./top-bar";
import { ViewportStats, ViewportToolbar } from "./viewport-toolbar";

const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

/** Keyboard shortcuts use physical keys, so they work on Armenian and Russian layouts too. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStudio.getState();
      if (!s.plan || s.dialog) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;

      if (e.ctrlKey || e.metaKey) {
        if (e.code === "KeyZ") {
          e.preventDefault();
          if (e.shiftKey) s.redo();
          else s.undo();
        } else if (e.code === "KeyY") {
          e.preventDefault();
          s.redo();
        } else if (e.code === "KeyD" && s.itemId) {
          e.preventDefault();
          duplicateItem();
        }
        return;
      }
      if (e.altKey) return;

      switch (e.code) {
        case "Digit1":
          s.set({ view: "3d" });
          break;
        case "Digit2":
          s.set({ view: "top" });
          break;
        case "KeyW":
          s.set({ walls: s.walls === "cut" ? "full" : "cut" });
          break;
        case "KeyL":
          s.set({ labels: !s.labels });
          break;
        case "KeyR":
          s.set({ autoRotate: !s.autoRotate, view: "3d" });
          break;
        case "KeyF":
          s.set({ viewNonce: s.viewNonce + 1 });
          break;
        // the selected element
        case "KeyQ":
          rotateItem(1);
          break;
        case "KeyE":
          rotateItem(-1);
          break;
        case "Delete":
        case "Backspace":
          removeItem();
          break;
        case "Escape":
          s.select(null);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export default function Studio() {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const plan = useStudio((s) => s.plan);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  useShortcuts();

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // /?demo opens the sample apartment straight away; /?lang=ru picks the language.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const l = q.get("lang");
    if (l === "ru" || l === "hy") useStudio.setState({ lang: l });
    if (!useStudio.getState().plan && q.has("demo")) openDemo();
  }, []);

  // On small screens the panels are sheets: picking a room brings its finishes up,
  // and so does tapping or adding an element — but not merely dragging one about.
  useEffect(
    () =>
      useStudio.subscribe((s, prev) => {
        const room = s.selectedId && s.selectedId !== prev.selectedId;
        const item = s.itemId && s.inspectNonce !== prev.inspectNonce;
        if ((room || item) && !isDesktop()) {
          setLeftOpen(false);
          setRightOpen(true);
        }
      }),
    [],
  );

  return (
    <div className="flex h-dvh flex-col">
      <TopBar />

      {plan ? (
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-[300px] shrink-0 flex-col border-r lg:flex">
            <LeftPanel />
          </aside>

          <main className="relative min-w-0 flex-1 bg-viewport">
            <div className="absolute inset-0">
              <Scene plan={plan} />
            </div>
            <ViewportStats />
            <Button
              variant="outline"
              size="icon"
              className="absolute top-3 left-3 z-10 lg:hidden"
              aria-label={t.panels}
              onClick={() => setLeftOpen(true)}
            >
              <PanelLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="absolute top-3 right-3 z-10 lg:hidden"
              aria-label={t.materials}
              onClick={() => setRightOpen(true)}
            >
              <SlidersHorizontal />
            </Button>
            <ViewportToolbar />
          </main>

          <aside className="hidden w-80 shrink-0 flex-col border-l lg:flex">
            <Inspector />
          </aside>
        </div>
      ) : (
        <Onboarding />
      )}

      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-[300px] gap-0 bg-background p-0">
          <SheetTitle className="sr-only">{t.panels}</SheetTitle>
          <SheetDescription className="sr-only">{t.product}</SheetDescription>
          <LeftPanel />
        </SheetContent>
      </Sheet>
      {/* Non-modal, so the model stays visible and live while finishes change. */}
      <Sheet open={rightOpen} onOpenChange={setRightOpen} modal={false}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="h-[56dvh] gap-0 rounded-t-xl bg-background p-0"
          onInteractOutside={(e) => e.preventDefault()}
        >
          <SheetTitle className="sr-only">{t.materials}</SheetTitle>
          <SheetDescription className="sr-only">{t.product}</SheetDescription>
          <Button
            variant="ghost"
            size="sm"
            className="absolute -top-9 right-2 border bg-background"
            onClick={() => setRightOpen(false)}
          >
            {t.close}
          </Button>
          <Inspector />
        </SheetContent>
      </Sheet>

      <StudioDialogs />
    </div>
  );
}
