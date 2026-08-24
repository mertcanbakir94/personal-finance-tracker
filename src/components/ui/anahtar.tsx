"use client";

import type { CSSProperties } from "react";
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
 * 22). Bu, iOS 26'nın "sıvı" his veren davranışı.
 *
 * 🔴 BÜYÜME `transform`LA, `width/height/left/top` İLE DEĞİL (17 Ağu 2026).
 *
 * Önceki sürüm dört layout özelliğini birden animasyonluyor ve bunu "38px'lik
 * tek bir öğede kaldığı için" bilinçli kabul ediyordu. Kabule gerek yokmuş:
 * aynı geometri merkez orijinli bir `scale` ile **birebir** üretiliyor, üstelik
 * compositor'da — her karede yeniden düzen hesabı yok.
 *
 *   yatay  58 / 38 = 1,526 → merkez x = 2 + 19 = 21
 *                            sol kenar = 21 − 19 × 1,526 = −8  ✅ Apple'ın değeri
 *   dikey  38 / 24 = 1,583 → merkez y = 2 + 12 = 14
 *                            üst kenar = 14 − 12 × 1,583 = −5  ✅ eski koddaki değer
 *
 * Açıkken `translateX(22px)` ile birleşiyor; ölçek merkezi kaydırmadığı için
 * basılı hâlde sol kenar 14'e gidiyor — yine Apple'ın yayımladığı sayı.
 *
 * ⚠️ Yarıçap da ölçekleniyor: 12px → yatayda 18,3 / dikeyde 19. Basılı knob
 * 38 yüksekliğinde, yani doğru yarıçapı zaten 19; iki eksen arasındaki 0,7px
 * fark gözle ayırt edilmiyor ve kapsül biçimi korunuyor.
 *
 * 🔴 ÖTELEME VE ÖLÇEK TEK BİR `transform`TA, DEĞİŞKENLERLE BİRLEŞİYOR.
 * İkisi ayrı yazılamaz: inline stil ile `group-active:` sınıfı aynı özelliği
 * hedefler ve inline olan diğerini tümüyle ezer — basılı hâl hiç görünmez.
 * Değişken kullanınca tek bir bildirim kalıyor; açık/kapalı durumu `--knob-x`i,
 * basılı durum `--knob-sx/sy`yi değiştiriyor.
 *
 * ⚠️ Sıra önemli: `translateX` ÖNCE, `scale` SONRA. Ters yazılsaydı öteleme de
 * ölçeklenir ve yol 22px yerine 33,6px olurdu.
 */

/** Açık konumdaki yol: 64 − 38 − 2×2 kenar boşluğu. */
const YOL_PX = 22;

/** Öteleme + basılı büyüme; ölçek varsayılanı 1, yani normalde etkisiz. */
const KNOB_TRANSFORM = "translateX(var(--knob-x)) scale(var(--knob-sx, 1), var(--knob-sy, 1))";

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
        /* Görsel track 64×28 ama dokunma hedefi `after` ile 72×44: 28px, HIG'in
           44px eşiğinin altında (AGENTS › HIG kuralları). `ui/sheet.tsx › Kapat`
           ile aynı desen — çevrede başka kontrol yok, dört yöne genişlemek
           güvenli. */
        "after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']",
        "transition-colors duration-[var(--sure-hizli)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        acik ? "bg-[var(--green)]" : "bg-[var(--anahtar-kapali)]",
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "absolute left-0.5 top-0.5 h-6 w-[38px] origin-center rounded-full bg-white",
          "shadow-[0_1px_4px_rgb(0_0_0/0.2)]",
          // Tek animasyonlanan özellik: transform. Compositor dostu.
          "transition-transform duration-[var(--sure-hizli)] ease-ios",
          // Basılı: 58×38. Sayıların türetimi bileşen başlığında.
          "group-active:not-disabled:[--knob-sx:1.526]",
          "group-active:not-disabled:[--knob-sy:1.583]",
        )}
        style={
          {
            "--knob-x": `${acik ? YOL_PX : 0}px`,
            transform: KNOB_TRANSFORM,
          } as CSSProperties
        }
      />
    </button>
  );
}
