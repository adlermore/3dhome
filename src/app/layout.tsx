import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Armenian } from "next/font/google";
import { Providers } from "@/components/providers";
import { cn } from "@/lib/utils";
import "./globals.css";

// Remont.am's own type: Noto Sans for Latin and Cyrillic, with its Armenian companion.
const sans = Noto_Sans({ variable: "--font-sans-latin", subsets: ["latin", "cyrillic"] });
const sansHy = Noto_Sans_Armenian({ variable: "--font-sans-armenian", subsets: ["armenian"] });

export const metadata: Metadata = {
  title: "Remont.am — 3D ստուդիա",
  description:
    "Վերբեռնեք բնակարանի հատակագիծը, ստացեք 3D մոդել, ընտրեք հատակն ու պատերի գույները և տեղադրեք կահույք ու տեխնիկա։",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf9f4" },
    { media: "(prefers-color-scheme: dark)", color: "#151514" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hy" suppressHydrationWarning className={cn(sans.variable, sansHy.variable, "h-full antialiased")}>
      <body className="h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
