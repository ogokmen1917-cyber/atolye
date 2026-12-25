// Belge başlığı: basılan her belgede (form, liste, tutanak) aynı blok. Solda şirket logosu ve belgenin adı, sağda numarası ve tarihi.
import type { ReactNode } from "react";

export function BelgeBasligi({ belge, alt, sag }: { belge: string; alt?: ReactNode; sag?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-6 border-b-2 border-foreground pb-3">
      <div className="flex min-w-0 items-end gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- küçük, sabit bir logo; baskıda da aynı dosya kullanılır */}
        <img src="/osmanli-reklam.png" alt="Osmanlı Reklam" width={709} height={185} className="h-11 w-auto shrink-0" />
        <div className="min-w-0 border-l border-border pl-5">
          <h2 className="text-xl leading-tight font-semibold tracking-wide uppercase">{belge}</h2>
          {alt ? <p className="mt-0.5 text-sm">{alt}</p> : null}
        </div>
      </div>
      {sag ? <div className="shrink-0 text-right text-sm">{sag}</div> : null}
    </header>
  );
}
