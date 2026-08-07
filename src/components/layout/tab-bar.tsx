"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon } from "@/components/ikon";

/*
 * `nav-*` ikonları tasarım dosyasının kendi outline glifleri — genel arayüzün
 * Uicons Solid seti değil. Tasarımda tab bar ikonları ince çizgili; dolu
 * ikonlar barı belirgin biçimde ağırlaştırıyordu.
 */
const SEKMELER = [
  { href: "/", etiket: "Özet", ikon: "nav-home" },
  { href: "/portfoy", etiket: "Portföy", ikon: "nav-chart-pie" },
  { href: "/butce", etiket: "Bütçe", ikon: "nav-wallet" },
  { href: "/ayarlar", etiket: "Ayarlar", ikon: "nav-settings" },
] as const;

/** Kapsülün iç boşluğu (p-0.5) × 2 — seçim göstergesi bunu düşer. */
const KAP_BOSLUK = 4;

/**
 * iOS 26/27 tab bar — kenardan kenara bar DEĞİL, yüzen kapsül.
 * HIG: "Floats above content at bottom of screen. Liquid Glass material."
 *
 * Ölçüler Figma referansından birinci el (dosya 9TShd3O9Ef9jnGJVOzSQY5,
 * node 233:170): kapsül 62 yüksek · sekme 54 · ikon 28 · etiket 10/12 (590) ·
 * kenar boşluğu 25 · kapsül–buton arası 8 · aksiyon butonu 62 dolu daire.
 *
 * Seçili sekme rengi tek başına taşımaz; arkasında %12 mavi bir kapsül var ve
 * bu kapsül sekmeler arasında KAYAR (translateX). Renk körlüğünde konum da
 * sinyal olur, ayrıca geçiş compositor'da kalır.
 *
 * Aksiyon butonu kapsülün İÇİNDE değil, ayrık.
 * HIG: "Don't use tab bars for actions."
 *
 * Minimize-on-scroll bilinçli olarak YAPILMADI — finansal tablo tararken
 * navigasyonun kaybolması maliyetli. Karar günlüğüne bakınız.
 */
export function TabBar() {
  const yol = usePathname();
  const aktifIndeks = SEKMELER.findIndex(({ href }) =>
    href === "/" ? yol === "/" : yol.startsWith(href),
  );

  return (
    <>
      {/* scroll edge effect — içerik kapsülün altına kayınca */}
      <div className="scroll-edge pointer-events-none fixed inset-x-0 bottom-0 z-40 h-28 md:hidden" />

      <nav
        aria-label="Ana gezinme"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 px-[25px] md:hidden"
        style={{ paddingBottom: "calc(25px + env(safe-area-inset-bottom))" }}
      >
        <div className="glass-nav pointer-events-auto relative grid h-[62px] flex-1 auto-cols-fr grid-flow-col rounded-full p-0.5">
          {aktifIndeks >= 0 && (
            <span
              aria-hidden
              // inset-y-[3px], 4px değil: kapsülün 1px konturu mutlak konumlu
              // çocuğu 2px içeri itiyor; 3px ile seçim tasarımdaki 54'e oturur
              className="pointer-events-none absolute inset-y-[3px] left-0.5 rounded-full bg-[var(--tab-secim)] transition-transform duration-[var(--sure-normal)] ease-ios"
              style={{
                width: `calc((100% - ${KAP_BOSLUK}px) / ${SEKMELER.length})`,
                transform: `translateX(${aktifIndeks * 100}%)`,
              }}
            />
          )}

          {SEKMELER.map(({ href, etiket, ikon }, i) => {
            const aktif = i === aktifIndeks;
            return (
              <Link
                key={href}
                href={href}
                aria-current={aktif ? "page" : undefined}
                className="relative z-10 flex flex-col items-center justify-center gap-px rounded-full pb-[7px] pt-1.5 text-[10px] leading-[12px] font-[590] transition-colors duration-[var(--sure-hizli)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
                style={{ color: aktif ? "var(--blue-metin-tint)" : "var(--label-2)" }}
              >
                <Ikon ad={ikon} boy={28} />
                {etiket}
              </Link>
            );
          })}
        </div>

        <Link
          href="/islem/yeni"
          aria-label="İşlem ekle"
          className="pointer-events-auto grid size-[62px] shrink-0 place-items-center rounded-full bg-[var(--blue-aksiyon)] text-white shadow-[0_8px_15px_rgb(0_0_0/0.16)] transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios hover:bg-[var(--blue-aksiyon-hover)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
        >
          <Ikon ad="nav-plus" boy={28} />
        </Link>
      </nav>
    </>
  );
}
