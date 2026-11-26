"use client";

import { Calculator, Download, Ellipsis, FilePlus2, Languages, Monitor, Moon, Redo2, Sun, Undo2 } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import type { Lang } from "@/lib/i18n";
import { useStudio, useT } from "@/lib/store";
import { captureScene } from "./scene";
import { Logo, Tip } from "./shared";

function saveSnapshot() {
  const url = captureScene();
  if (!url) return;
  const a = document.createElement("a");
  a.href = url;
  a.download = `remont-3d-${new Date().toISOString().slice(0, 10)}.png`;
  a.click();
}

const mod = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform) ? "⌘" : "Ctrl";

export function TopBar() {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const hasPlan = useStudio((s) => !!s.plan);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const undo = useStudio((s) => s.undo);
  const redo = useStudio((s) => s.redo);
  const set = useStudio((s) => s.set);
  const { theme = "system", setTheme } = useTheme();

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b bg-background px-3">
      <a
        href="https://remont.am/"
        target="_blank"
        rel="noreferrer"
        className="shrink-0 rounded-md px-1 py-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Logo className="h-[22px] w-auto" />
      </a>
      <Separator orientation="vertical" className="mx-1.5 my-3.5 max-sm:hidden" />
      <span className="truncate text-sm font-medium max-sm:hidden">{t.product}</span>

      <div className="flex-1" />

      {hasPlan && (
        <>
          <ButtonGroup>
            <Tip label={t.undo} kbd={`${mod} Z`} side="bottom">
              <Button variant="outline" size="icon" disabled={!canUndo} onClick={undo} aria-label={t.undo}>
                <Undo2 />
              </Button>
            </Tip>
            <Tip label={t.redo} kbd={`${mod} ⇧ Z`} side="bottom">
              <Button variant="outline" size="icon" disabled={!canRedo} onClick={redo} aria-label={t.redo}>
                <Redo2 />
              </Button>
            </Tip>
          </ButtonGroup>
          <Button variant="outline" onClick={() => set({ dialog: "estimate" })} aria-label={t.estimate}>
            <Calculator />
            <span className="max-md:hidden">{t.estimate}</span>
          </Button>
          <Button onClick={saveSnapshot} aria-label={t.exportPng}>
            <Download />
            <span className="max-md:hidden">{t.exportPng}</span>
          </Button>
          <Separator orientation="vertical" className="mx-1.5 my-3.5 max-sm:hidden" />
        </>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" aria-label={t.language}>
            <Languages />
            <span className={hasPlan ? "max-sm:hidden" : undefined}>{lang === "hy" ? "Հայ" : "Рус"}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-36">
          <DropdownMenuRadioGroup value={lang} onValueChange={(v) => set({ lang: v as Lang })}>
            <DropdownMenuRadioItem value="hy">Հայերեն</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="ru">Русский</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t.theme}>
            <Sun className="dark:hidden" />
            <Moon className="hidden dark:block" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuLabel>{t.theme}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="light">
              <Sun /> {t.themeLight}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <Moon /> {t.themeDark}
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <Monitor /> {t.themeSystem}
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {hasPlan && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t.menu}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem onSelect={() => set({ dialog: "reset" })}>
              <FilePlus2 /> {t.newProject}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
