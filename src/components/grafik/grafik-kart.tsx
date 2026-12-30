import type { ReactNode } from "react";
import { Rozet } from "@/components/ui/rozet";
import { gorelizaman } from "@/lib/bicimle";
import { sinif } from "@/lib/sinif";

/** Age in days after which a price is marked as stale. */
const BAYAT_MS = 3 * 24 * 60 * 60 * 1000;

const VARSAYILAN_MIN_YUKSEKLIK = 240;

interface GrafikKartProps {
  baslik: string;
  fiyatTarihi?: Date | string;
  aksiyon?: ReactNode;
  minYukseklik?: number;
  children: ReactNode;
  className?: string;
}

export function GrafikKart({
  baslik,
  fiyatTarihi,
  aksiyon,
  minYukseklik = VARSAYILAN_MIN_YUKSEKLIK,
  children,
  className,
}: GrafikKartProps) {
  const bayat =
    fiyatTarihi !== undefined && Date.now() - new Date(fiyatTarihi).getTime() > BAYAT_MS;

  return (
    <section className={sinif("flex flex-col rounded-ios-lg bg-[var(--bg-card)] p-5", className)}>
      <div className="mb-4 flex shrink-0 items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-headline">{baslik}</h2>
          {fiyatTarihi !== undefined && (
            <Rozet ton={bayat ? "uyari" : "notr"} className="mt-1.5">
              {gorelizaman(fiyatTarihi)}
            </Rozet>
          )}
        </div>
        {aksiyon && <div className="shrink-0">{aksiyon}</div>}
      </div>

      <div className="flex flex-1 flex-col justify-center" style={{ minHeight: minYukseklik }}>
        {children}
      </div>
    </section>
  );
}
