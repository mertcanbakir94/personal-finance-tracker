import { sinif } from "@/lib/sinif";

/** Bu oranın üstü "uyarı" durumuna geçer (bütçe hızı riskli). */
const UYARI_ESIGI = 0.8;

interface IlerlemeCubuguProps {
  /** 0–1 arası; 1'i aşabilir (bütçe aşımı) */
  oran: number;
  /** Dönemin bugünkü ilerlemesi — pace çizgisi (örn. ayın 20'si → 0.66) */
  hedefOran?: number;
  etiket: string;
  className?: string;
}

/**
 * Bütçe ilerleme çubuğu — normal / uyarı (≥%80) / aşım (>%100).
 * Renk tek sinyal değil: durum, tüketen bileşendeki rakamla birlikte okunur;
 * ekran okuyucuya gerçek yüzde aria-valuetext ile gider.
 */
export function IlerlemeCubugu({ oran, hedefOran, etiket, className }: IlerlemeCubuguProps) {
  const asim = oran > 1;
  const uyari = !asim && oran >= UYARI_ESIGI;
  const yuzdeGercek = Math.round(oran * 100);

  return (
    <div
      role="progressbar"
      aria-label={etiket}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, yuzdeGercek)}
      aria-valuetext={`%${yuzdeGercek}`}
      className={sinif("relative h-1 overflow-hidden rounded-full bg-[var(--fill-3)]", className)}
    >
      {/*
        🔴 `scaleX`, `width` DEĞİL (17 Ağu 2026). Genişlik animasyonu her karede
        yeniden düzen hesabı (layout) tetikliyor; `transform` compositor'da
        kalıyor. Kural projenin her yerinde aynı: yalnızca `transform` ve
        `opacity` animasyonlanır.

        ⚠️ Ölçek sağdaki yuvarlak ucu da eziyor — ama çubuk 4px yüksek, yani
        yarıçap 2px; %10'a inen bir dolguda bile sapma yarım pikselin altında.
        Kap `overflow-hidden rounded-full` olduğu için sol uç zaten kabın kendi
        köşesinden kesiliyor.

        `origin-left`: ölçek soldan büyüyor. Varsayılan merkez olsaydı dolgu
        iki yana birden açılırdı.
      */}
      <div
        className="h-full w-full origin-left rounded-full transition-transform duration-[var(--sure-normal)] ease-ios"
        style={{
          transform: `scaleX(${Math.min(oran, 1)})`,
          background: asim ? "var(--red)" : uyari ? "var(--orange)" : "var(--blue)",
        }}
      />
      {hedefOran !== undefined && hedefOran > 0 && hedefOran < 1 && (
        <span
          aria-hidden
          className="absolute inset-y-0 w-px bg-[var(--label-3)]"
          style={{ left: `${hedefOran * 100}%` }}
        />
      )}
    </div>
  );
}
