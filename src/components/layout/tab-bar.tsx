"use client";

import { ChartPieSlice, Gear, House, Plus, Wallet } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SEKMELER = [
  { href: "/", etiket: "Özet", Ikon: House },
  { href: "/portfoy", etiket: "Portföy", Ikon: ChartPieSlice },
  { href: "/butce", etiket: "Bütçe", Ikon: Wallet },
  { href: "/ayarlar", etiket: "Ayarlar", Ikon: Gear },
] as const;

/**
 * iOS 26/27 tab bar — kenardan kenara bar DEĞİL, yüzen kapsül.
 * HIG: "Floats above content at bottom of screen. Liquid Glass material."
 *
 * Aksiyon butonu tab bar'ın İÇİNDE değil, ayrık.
 * HIG: "Don't use tab bars for actions."
 *
 * Minimize-on-scroll bilinçli olarak YAPILMADI — finansal tablo tararken
 * navigasyonun kaybolması maliyetli. Karar günlüğüne bakınız.
 */
export function TabBar() {
  const yol = usePathname();

  return (
    <>
      {/* scroll edge effect — içerik kapsülün altına kayınca */}
      <div className="scroll-edge pointer-events-none fixed inset-x-0 bottom-0 z-40 h-24 md:hidden" />

      <nav
        aria-label="Ana gezinme"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex items-center gap-2.5 px-4 pb-5 md:hidden"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
      >
        <div className="glass pointer-events-auto grid h-14 flex-1 auto-cols-fr grid-flow-col rounded-ios-xl">
          {SEKMELER.map(({ href, etiket, Ikon }) => {
            const aktif = href === "/" ? yol === "/" : yol.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={aktif ? "page" : undefined}
                className="flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] leading-[13px] font-medium"
                style={{ color: aktif ? "var(--blue-metin)" : "var(--label-vib-2)" }}
              >
                <Ikon size={26} weight={aktif ? "fill" : "regular"} />
                {etiket}
              </Link>
            );
          })}
        </div>

        <Link
          href="/islem/yeni"
          aria-label="İşlem ekle"
          className="glass pointer-events-auto grid size-14 place-items-center rounded-ios-xl"
          style={{ color: "var(--blue-metin)" }}
        >
          <Plus size={24} weight="bold" />
        </Link>
      </nav>
    </>
  );
}
