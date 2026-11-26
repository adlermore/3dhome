"use client";

import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ELEMENTS } from "@/lib/elements";
import { planBounds } from "@/lib/geometry";
import { footprint } from "@/lib/placement";
import type { Plan } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Remont.am wordmark, switching artwork with the theme. */
export function Logo({ className }: { className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-on-light.svg" alt="Remont.am" className={cn("block dark:hidden", className)} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-on-dark.svg" alt="Remont.am" className={cn("hidden dark:block", className)} />
    </>
  );
}

/** Tooltip with an optional keyboard hint. */
export function Tip({
  label,
  kbd,
  side = "top",
  children,
}: {
  label: string;
  kbd?: string;
  side?: "top" | "bottom" | "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={6}>
        {label}
        {kbd && <Kbd>{kbd}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

export function FieldLabel({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <span className="text-xs font-medium text-muted-foreground">{children}</span>
      {aside && <span className="truncate text-xs text-foreground">{aside}</span>}
    </div>
  );
}

/** Flat 2D drawing of a plan: floors in their colours, walls in ink, openings cut out, furniture in outline. */
export function PlanSvg({ plan, className, gap = "var(--card)" }: { plan: Plan; className?: string; gap?: string }) {
  const b = planBounds(plan);
  const pad = 0.3;
  return (
    <svg
      viewBox={`${b.minX - pad} ${b.minY - pad} ${b.maxX - b.minX + pad * 2} ${b.maxY - b.minY + pad * 2}`}
      className={cn("text-foreground", className)}
      aria-hidden
    >
      {plan.rooms.map((r) => (
        <polygon
          key={r.id}
          points={r.polygon.map((p) => `${p.x},${p.y}`).join(" ")}
          fill={r.floorColor}
          fillOpacity={0.6}
          stroke="currentColor"
          strokeWidth={0.16}
          strokeLinejoin="miter"
        />
      ))}
      {plan.items.map((item) => {
        const def = ELEMENTS[item.kind];
        // what hangs on a wall or from the ceiling isn't part of a floor plan
        if (def.lift) return null;
        return (
          <polygon
            key={item.id}
            points={footprint(item, def.w, def.d)
              .map((p) => `${p.x},${p.y}`)
              .join(" ")}
            fill="currentColor"
            fillOpacity={0.1}
            stroke="currentColor"
            strokeOpacity={0.55}
            strokeWidth={0.035}
            strokeLinejoin="round"
          />
        );
      })}
      {plan.openings.map((o) => (
        <g key={o.id}>
          <line x1={o.a.x} y1={o.a.y} x2={o.b.x} y2={o.b.y} stroke={gap} strokeWidth={0.2} />
          {o.kind === "window" && (
            <line x1={o.a.x} y1={o.a.y} x2={o.b.x} y2={o.b.y} stroke="currentColor" strokeWidth={0.05} />
          )}
        </g>
      ))}
    </svg>
  );
}
