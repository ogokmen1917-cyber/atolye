import type { Metadata } from "next";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";
import { Toaster } from "sonner";
import { TEMA_BETIGI } from "@/lib/tema";

export const metadata: Metadata = {
  title: "AtOlye 2.0",
  description: "Osmanlı Reklam iş takip sistemi",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Tema seçimi (koyu) boyamadan önce uygulanır. */}
        <script dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        {/* Bildirim kutusu üst menünün altında açılır, menüyü örtmez. */}
        <Toaster position="top-center" richColors closeButton offset={{ top: 72 }} mobileOffset={{ top: 156 }} />
      </body>
    </html>
  );
}
