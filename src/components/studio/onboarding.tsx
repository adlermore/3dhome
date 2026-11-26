"use client";

import { ArrowRight, CircleCheck, ImageUp, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { analyzePlan, cancelAnalyze, openDemo, pickPlanFile } from "@/lib/actions";
import { demoPlan } from "@/lib/demo-plan";
import { useStudio, useT } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PlanSvg } from "./shared";

/** Elapsed time and an estimated bar; mounted only while a request is running. */
export function AnalyzeProgress({ className }: { className?: string }) {
  const t = useT();
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Spinner className="text-brand" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-medium">{t.building}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {sec} {t.sec}
          </span>
        </div>
        {/* 70 s is the usual upper bound; the bar never claims to be finished. */}
        <Progress value={Math.min(96, (sec / 70) * 100)} className="mt-1.5 h-1" />
        <p className="mt-1.5 text-xs text-muted-foreground">{t.buildingHint}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={cancelAnalyze}>
        {t.cancel}
      </Button>
    </div>
  );
}

export function Onboarding() {
  const t = useT();
  const lang = useStudio((s) => s.lang);
  const planImage = useStudio((s) => s.planImage);
  const busy = useStudio((s) => s.busy);
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const scanning = busy === "plan";
  const demo = useMemo(() => demoPlan(lang), [lang]);

  return (
    <div className="flex-1 overflow-y-auto bg-muted/50">
      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:py-14">
        <section className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{t.obTitle}</h1>
          <p className="mt-2 max-w-xl text-sm/relaxed text-muted-foreground">{t.obSub}</p>

          <div
            className={cn(
              "mt-6 rounded-xl bg-card p-2 ring-1 ring-foreground/10 transition-shadow",
              drag && "ring-2 ring-primary",
            )}
            onDragOver={(e) => {
              e.preventDefault();
              if (!scanning) setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              if (!scanning) pickPlanFile(e.dataTransfer.files[0]);
            }}
          >
            {planImage ? (
              <>
                <div className="relative aspect-[16/10] overflow-hidden rounded-lg border bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={planImage} alt={t.source} className="size-full object-contain" />
                  {scanning && (
                    <div className="absolute inset-0 bg-background/45">
                      <div className="scan-beam" />
                    </div>
                  )}
                </div>
                {scanning ? (
                  <AnalyzeProgress className="p-3 pt-4" />
                ) : (
                  <div className="flex items-center gap-2 p-2 pt-3">
                    <Button variant="outline" size="lg" onClick={() => input.current?.click()}>
                      <RefreshCw />
                      {t.replace}
                    </Button>
                    <div className="flex-1" />
                    <Button size="lg" onClick={analyzePlan} disabled={!!busy}>
                      {t.build}
                      <ArrowRight />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <Empty className="aspect-[16/10] border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ImageUp />
                  </EmptyMedia>
                  <EmptyTitle>{t.dropTitle}</EmptyTitle>
                  <EmptyDescription>{t.dropHint}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button size="lg" onClick={() => input.current?.click()}>
                    {t.chooseFile}
                  </Button>
                </EmptyContent>
              </Empty>
            )}
          </div>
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

        <aside className="flex flex-col gap-6 lg:pt-[4.75rem]">
          <Card size="sm">
            <CardHeader>
              <CardTitle>{t.demoTitle}</CardTitle>
              <CardDescription>{t.demoDesc}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="rounded-lg border bg-muted/50 p-4">
                <PlanSvg plan={demo} className="mx-auto h-36 w-full" gap="var(--muted)" />
              </div>
              <Button variant="outline" onClick={openDemo} disabled={scanning}>
                {t.demoOpen}
              </Button>
            </CardContent>
          </Card>

          <div className="px-1">
            <h2 className="text-xs font-medium text-muted-foreground">{t.tipsTitle}</h2>
            <ul className="mt-2.5 space-y-2 text-sm">
              {[t.tip1, t.tip2, t.tip3].map((tip) => (
                <li key={tip} className="flex gap-2">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
