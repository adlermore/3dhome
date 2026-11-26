"use client";

import { Pipette } from "lucide-react";
import { useEffect, useRef } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Custom colour: a compact trigger showing the hex, opening a picker with a hex field. */
export function ColorField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (hex: string) => void;
  label: string;
}) {
  // Dragging the picker fires on every pointer move; the 3D view only needs ~20 updates a second.
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const throttled = (hex: string) => {
    pending.current = hex;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      if (pending.current) latest.current(pending.current);
    }, 45);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={label} className="gap-2 px-2 font-mono text-xs uppercase">
          <span className="size-3.5 rounded-[4px] border border-foreground/15" style={{ background: value }} />
          {value}
          <Pipette className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 space-y-2.5 p-2.5">
        <HexColorPicker color={value} onChange={throttled} />
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">HEX</span>
          <HexColorInput
            color={value}
            onChange={onChange}
            prefixed
            aria-label="HEX"
            className="h-7 min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 font-mono text-xs uppercase outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
