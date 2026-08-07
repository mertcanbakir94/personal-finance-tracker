"use client";

import { sinif } from "@/lib/sinif";

interface AnahtarProps {
  acik: boolean;
  degistir: (acik: boolean) => void;
  /** Erişilebilir ad — görünür etiket ListeSatir'da taşınır */
  etiket: string;
  devreDisi?: boolean;
}

/**
 * Toggle / switch — iOS 27 geometrisi, Apple'ın kitinden birinci el
 * (dosya PBC3EHsIxQvXNbAtcMCnss, Toggles sayfası 507:24690):
 *
 *   track  64×28, tam yuvarlak · kapalı #3C3C43 %30 · açık #34C759
 *   knob   38×24, tam yuvarlak → GENİŞLİĞİ YÜKSEKLİĞİNDEN FAZLA, yani
 *          daire değil KAPSÜL. iOS 26 ile değişen şey bu.
 *   yol    22px (64 − 38 − 2·2 kenar boşluğu)
 *
 * Basılıyken knob 58×38'e büyür ve track'i taşar (Apple: x −8 → 14, yol yine
 * 22). Bu, iOS 26'nın "sıvı" his veren davranışı; boyut değişimi 38px'lik tek
 * bir öğede kaldığı için compositor-dışı özellik animasyonu bilinçli kabul
 * edildi — sayfa düzenine dokunmuyor.
 */
export function Anahtar({ acik, degistir, etiket, devreDisi }: AnahtarProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acik}
      aria-label={etiket}
      disabled={devreDisi}
      onClick={() => degistir(!acik)}
      className={sinif(
        "group relative h-7 w-16 shrink-0 rounded-full disabled:opacity-50",
        "transition-colors duration-[var(--sure-hizli)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        acik ? "bg-[var(--green)]" : "bg-[var(--anahtar-kapali)]",
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "absolute left-0.5 top-0.5 h-6 w-[38px] rounded-full bg-white",
          "shadow-[0_1px_4px_rgb(0_0_0/0.2)]",
          "transition-[transform,width,height,left,top] duration-[var(--sure-hizli)] ease-ios",
          // Basılı: 58×38, merkezden büyür (yatayda 10, dikeyde 7 taşar)
          "group-active:not-disabled:-left-2 group-active:not-disabled:-top-[5px]",
          "group-active:not-disabled:h-[38px] group-active:not-disabled:w-[58px]",
        )}
        style={{ transform: acik ? "translateX(22px)" : "translateX(0)" }}
      />
    </button>
  );
}
