import type { ReactNode } from "react";
import { Rozet } from "@/components/ui/rozet";
import { gorelizaman } from "@/lib/bicimle";
import { sinif } from "@/lib/sinif";

/** Bu yaştan sonra fiyat "bayat" sayılır ve rozet uyarıya döner. */
const BAYAT_MS = 3 * 24 * 60 * 60 * 1000;

/** Grafik alanı varsayılan minimum yüksekliği — veri gelirken CLS olmasın. */
const VARSAYILAN_MIN_YUKSEKLIK = 240;

interface GrafikKartProps {
  baslik: string;
  /**
   * Verinin ait olduğu tarih — AGENTS §4: her fiyat `price_date` taşır.
   * Rozet olarak gösterilir; hafta sonu/tatil/kaçırılan cron bu şekilde görünür.
   */
  fiyatTarihi?: Date | string;
  /** Segmentli kontrol, dönem seçici vb. */
  aksiyon?: ReactNode;
  minYukseklik?: number;
  children: ReactNode;
  className?: string;
}

/**
 * Grafik kartı — başlık + veri tazeliği rozeti + sabit min yükseklik.
 *
 * Grafiğin kendisi `children` olarak gelir ve "use client" olur; bu kabuk
 * sunucuda render edilir (AGENTS §5: veri çekme server, grafik client).
 */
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
    // flex kolon: ızgara kartı satırın en uzun kartına kadar uzattığında fazla
    // yükseklik gövdeye gidiyor, kartın altında ölü bir boşluk kalmıyor.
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

      {/* justify-center: kart uzadığında fazlalık grafiğin altına yığılmaz,
          üstüne ve altına eşit dağılır — boşluk kasıtlı görünür, artık değil. */}
      <div className="flex flex-1 flex-col justify-center" style={{ minHeight: minYukseklik }}>
        {children}
      </div>
    </section>
  );
}
