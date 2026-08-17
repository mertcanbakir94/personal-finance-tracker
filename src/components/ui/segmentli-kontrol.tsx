"use client";

import { useId } from "react";
import { sinif } from "@/lib/sinif";

interface Secenek<T extends string> {
  deger: T;
  etiket: string;
}

interface SegmentliKontrolProps<T extends string> {
  secenekler: readonly Secenek<T>[];
  deger: T;
  degistir: (deger: T) => void;
  /** Grubun erişilebilir adı */
  etiket: string;
  className?: string;
}

/** Kabın iç boşluğu (p-0.5) × 2 — gösterge genişliği bunu düşer. */
const KAP_BOSLUK = 4;

/**
 * Segmented control — kapsül biçim (iOS 26+). 2–4 segment.
 * Native radio kullanır — ok tuşu gezinmesi ve grup semantiği tarayıcıdan gelir.
 *
 * Seçili yüzey her segmentte ayrı ayrı boyanmaz: TEK bir gösterge `translateX`
 * ile kayar. Böylece geçiş compositor'da çalışır (layout'a dokunmaz) ve iOS'un
 * segment değiştirme hissi birebir çıkar.
 *
 * 🔴 GÖRSELDE 32, DOKUNMA HEDEFİNDE 44 (17 Ağu 2026). Kap `h-8` ve iOS'un
 * kendi segmented control'ü de 32pt — görseli büyütmek onu Apple olmaktan
 * çıkarırdı. Ama HIG'in 44×44 eşiği ölçüyü değil İSABET ALANINI bağlıyor;
 * kontrol ölçüsüyle hedefi ayırmak zaten projenin deseni: `ui/buton.tsx ›
 * BOY.sm` ve `ui/arac-ipucu.tsx` aynı `after` numarasını kullanıyor.
 *
 * ⚠️ TAŞMA 8px, 6 DEĞİL — ve sebebi ölçülerek bulundu. `BOY.sm` butonunda 6
 * doğru çünkü orada tıklanan öğe kabın kendisi (32px). Burada tıklanan öğe
 * `<label>` ve o kabın İÇİNDE: 32 − 2×2 (`p-0.5`) = **28px**. 6px taşma onu
 * 40'a çıkarıyordu, yani eşiği hâlâ geçmiyordu. 8px ile 28 + 16 = 44.
 *
 * ⚠️ Taşma YALNIZCA DİKEY. Yanlara taşırmak komşu segmentin tıklamasını
 * çalardı — segmentler yatayda bitişik.
 *
 * 🔴 GERİ BİLDİRİM BASIŞTA, BIRAKIŞTA DEĞİL. Seçim `change` olayında oluyor
 * ama parmak değdiği anda hiçbir şey olmazsa kontrol ölü hissediliyor;
 * `active:` basma anında tetikleniyor. Ölçek küçük tutuldu (0,97): segment
 * metni okunurken zıplamamalı.
 */
export function SegmentliKontrol<T extends string>({
  secenekler,
  deger,
  degistir,
  etiket,
  className,
}: SegmentliKontrolProps<T>) {
  const grupAdi = useId();
  const seciliIndeks = secenekler.findIndex((s) => s.deger === deger);

  return (
    // fieldset'e doğrudan grid verilmez — Safari'de fieldset flex/grid kabı sorunlu
    <fieldset className={className}>
      <legend className="sr-only">{etiket}</legend>
      <div className="relative grid h-8 auto-cols-fr grid-flow-col rounded-full bg-[var(--fill-3)] p-0.5">
        {seciliIndeks >= 0 && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0.5 left-0.5 rounded-full bg-[var(--segment-secili)] shadow-[0_1px_4px_rgb(0_0_0/0.12)] transition-transform duration-[var(--sure-normal)] ease-ios"
            style={{
              width: `calc((100% - ${KAP_BOSLUK}px) / ${secenekler.length})`,
              transform: `translateX(${seciliIndeks * 100}%)`,
            }}
          />
        )}

        {secenekler.map((s) => {
          const secili = s.deger === deger;
          return (
            <label
              key={s.deger}
              className={sinif(
                "relative z-10 flex cursor-pointer select-none items-center justify-center rounded-full px-3 text-subhead",
                // Görünmez dokunma hedefi: 28 + 8 + 8 = 44 (gerekçe bileşen başlığında)
                "after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']",
                "transition-[color,transform] duration-[var(--sure-hizli)] ease-ios",
                "active:scale-[0.97]",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--blue)]",
                secili ? "font-[590]" : "text-[var(--label-2)] hover:text-[var(--label)]",
              )}
            >
              <input
                type="radio"
                name={grupAdi}
                value={s.deger}
                checked={secili}
                onChange={() => degistir(s.deger)}
                className="sr-only"
              />
              {s.etiket}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
