"use client";

import { ChartPieSlice, Gear, House, Plus, Wallet } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/config/site";

const SEKMELER = [
  { href: "/", etiket: "Özet", Ikon: House },
  { href: "/portfoy", etiket: "Portföy", Ikon: ChartPieSlice },
  { href: "/butce", etiket: "Bütçe", Ikon: Wallet },
  { href: "/ayarlar", etiket: "Ayarlar", Ikon: Gear },
] as const;

/** Masaüstü kabuğu — klasik dashboard sidebar. Mobilde TabBar devreye girer. */
export function Sidebar() {
  const yol = usePathname();

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r px-3 py-5 md:flex"
      style={{ background: "var(--bg)", borderColor: "var(--separator-v)" }}
    >
      <div className="mb-6 px-3 text-[17px] font-[590] tracking-[-0.0253em]">{site.ad}</div>

      <nav aria-label="Ana gezinme" className="flex flex-1 flex-col gap-0.5">
        {SEKMELER.map(({ href, etiket, Ikon }) => {
          const aktif = href === "/" ? yol === "/" : yol.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={aktif ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] tracking-[-0.0153em]"
              style={{
                background: aktif ? "var(--fill-3)" : "transparent",
                color: aktif ? "var(--blue-metin)" : "var(--label)",
                fontWeight: aktif ? 590 : 400,
              }}
            >
              <Ikon size={20} weight={aktif ? "fill" : "regular"} />
              {etiket}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/islem/yeni"
        className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-[590] text-white"
        style={{ background: "var(--blue-aksiyon)" }}
      >
        <Plus size={18} weight="bold" />
        İşlem ekle
      </Link>
    </aside>
  );
}
