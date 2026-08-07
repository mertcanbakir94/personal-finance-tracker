"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon } from "@/components/ikon";
import { site } from "@/config/site";

const SEKMELER = [
  { href: "/", etiket: "Özet", ikon: "home" },
  { href: "/portfoy", etiket: "Portföy", ikon: "chart-pie" },
  { href: "/butce", etiket: "Bütçe", ikon: "wallet" },
  { href: "/ayarlar", etiket: "Ayarlar", ikon: "settings" },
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
        {SEKMELER.map(({ href, etiket, ikon }) => {
          const aktif = href === "/" ? yol === "/" : yol.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={aktif ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-ios-md px-3 text-[15px] tracking-[-0.0153em] transition-colors duration-[var(--sure-hizli)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)] ${aktif ? "" : "hover:bg-[var(--hover-yuzey)]"}`}
              style={{
                background: aktif ? "var(--fill-3)" : "transparent",
                color: aktif ? "var(--blue-metin)" : "var(--label)",
                fontWeight: aktif ? 590 : 400,
              }}
            >
              <Ikon ad={ikon} boy={20} />
              {etiket}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/islem/yeni"
        className="flex min-h-11 items-center justify-center gap-2 rounded-ios-md bg-[var(--blue-aksiyon)] text-[15px] font-[590] text-white transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios hover:bg-[var(--blue-aksiyon-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
      >
        <Ikon ad="plus" boy={18} />
        İşlem ekle
      </Link>
    </aside>
  );
}
