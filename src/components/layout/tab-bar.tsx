"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Ikon } from "@/components/ikon";
import { aktifSekmeIndeksi, gorunenTabSekmeleri } from "@/config/navigasyon";
import { sinif } from "@/lib/sinif";

/* Icon size inside the 28px frame of the design. */
const IKON_BOYU = 18;
const IKON_KUTUSU = 28;

const KAP_BOSLUK = 8;

const ALT_BOSLUK = 8;

const SEKME_OLCUSU = gorunenTabSekmeleri.length <= 3 ? "min-w-[76px] px-5" : "min-w-11 px-1.5";

function useGorunenYukseklik(): void {
  useEffect(() => {
    const gorunen = window.visualViewport;
    if (!gorunen) return;

    const kok = document.documentElement;
    let kare = 0;

    const yaz = () => {
      kare = 0;
      kok.style.setProperty("--gorunen-yukseklik", `${gorunen.height}px`);
    };
    const guncelle = () => {
      if (kare === 0) kare = requestAnimationFrame(yaz);
    };

    yaz();
    gorunen.addEventListener("resize", guncelle);
    return () => {
      if (kare !== 0) cancelAnimationFrame(kare);
      gorunen.removeEventListener("resize", guncelle);
      kok.style.removeProperty("--gorunen-yukseklik");
    };
  }, []);
}

const KAP_STILI = { height: "var(--gorunen-yukseklik, 100dvh)" } as const;

export function TabBar({ aksiyonAc }: { aksiyonAc: () => void }) {
  const yol = usePathname();
  const aktifIndeks = aktifSekmeIndeksi(yol, gorunenTabSekmeleri);
  useGorunenYukseklik();

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 md:hidden" style={KAP_STILI}>
      <nav
        aria-label="Ana gezinme"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 px-6"
        style={{ paddingBottom: `calc(${ALT_BOSLUK}px + env(safe-area-inset-bottom))` }}
      >
        <div className="glass-nav pointer-events-auto relative grid h-[62px] min-w-0 flex-1 auto-cols-fr grid-flow-col rounded-full p-1">
          {aktifIndeks >= 0 && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-1 left-1 rounded-full bg-[var(--tab-secim)] transition-transform duration-[var(--sure-normal)] ease-ios"
              style={{
                width: `calc((100% - ${KAP_BOSLUK}px) / ${gorunenTabSekmeleri.length})`,
                transform: `translateX(${aktifIndeks * 100}%)`,
              }}
            />
          )}

          {gorunenTabSekmeleri.map(({ href, etiket, ikon }, i) => {
            const aktif = i === aktifIndeks;
            return (
              <Link
                key={href}
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={sinif(
                  "relative z-10 flex flex-col items-center justify-center gap-px rounded-full pb-[7px] pt-1.5 text-[10px] leading-[12px] font-[590]",
                  "transition-[color,transform] duration-[var(--sure-hizli)] ease-ios",
                  "active:scale-95",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  SEKME_OLCUSU,
                )}
                style={{ color: aktif ? "var(--blue-metin-tint)" : "var(--label-2)" }}
              >
                <span
                  className="grid place-items-center"
                  style={{ height: IKON_KUTUSU }}
                  aria-hidden
                >
                  <Ikon ad={ikon} boy={IKON_BOYU} />
                </span>
                {etiket}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={aksiyonAc}
          aria-label="Ekle"
          className="pointer-events-auto grid size-[54px] shrink-0 place-items-center rounded-full bg-[var(--blue-aksiyon)] text-white shadow-[0_8px_15px_rgb(0_0_0/0.16)] transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios hover:bg-[var(--blue-aksiyon-hover)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
        >
          <Ikon ad="plus" boy={IKON_BOYU} />
        </button>
      </nav>
    </div>
  );
}
