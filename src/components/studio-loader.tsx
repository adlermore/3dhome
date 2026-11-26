"use client";

import dynamic from "next/dynamic";
import { Logo } from "@/components/studio/shared";

// The studio is WebGL + localStorage — nothing to render on the server.
const Studio = dynamic(() => import("@/components/studio/studio"), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center">
      <Logo className="h-7 w-auto animate-pulse" />
    </div>
  ),
});

export default function StudioLoader() {
  return <Studio />;
}
