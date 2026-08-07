"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** `profiller` tablosunun sidebar'a yansıyan alanları. */
export interface Kullanici {
  /** Görünen ad — şemada nullable; yoksa kullanıcı adına düşülür */
  ad: string | null;
  kullaniciAdi: string;
  rol: "admin" | "kullanici";
}

interface SidebarProps {
  kapali: boolean;
  kapaliDegistir: (kapali: boolean) => void;
  kullanici: Kullanici;
}

const SEKMELER = [
  { href: "/", etiket: "Özet", ikon: "home" },
  { href: "/portfoy", etiket: "Portföy", ikon: "chart-pie" },
  { href: "/butce", etiket: "Bütçe", ikon: "wallet" },
  { href: "/ayarlar", etiket: "Ayarlar", ikon: "settings" },
] as const;

/** "Mertcan Bakır" → "MB" · "mertcan" → "ME" */
function basHarfler(ad: string): string {
  const [ilk, ikinci] = ad.trim().split(/\s+/).filter(Boolean);
  if (!ilk) return "?";
  // Türkçe: "i" → "İ" olmalı, bu yüzden locale'li büyütme
  return (ikinci ? ilk.charAt(0) + ikinci.charAt(0) : ilk.slice(0, 2)).toLocaleUpperCase("tr");
}

/**
 * Masaüstü dashboard kabuğu — daraltılabilir sidebar. Mobilde TabBar devreye
 * girer; bu bileşen `md:` altında hiç görünmez.
 *
 * Ölçüler Apple'ın iOS 27 kitinden (Sidebars sayfası 507:26013): sidebar
 * genişliği 260, satır yüksekliği 44. Daraltılınca 72px'lik ikon rayına iner.
 *
 * ⚠️ Genişlik animasyonu, "yalnızca compositor dostu özellik" kuralına bilinçli
 * bir istisna: bir sidebar'ın daralması doğası gereği düzen değiştirir ve
 * kullanıcının açık isteğiyle, sayfada tek seferde olur.
 *
 * Daraltılmışken etiketler `sr-only` olur — görsel olarak gizlenir ama ekran
 * okuyucuda kalır; fare kullanıcısına `title` ipucu verilir.
 */
export function Sidebar({ kapali, kapaliDegistir, kullanici }: SidebarProps) {
  const yol = usePathname();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  return (
    <aside
      id="yan-menu"
      aria-label="Masaüstü gezinme"
      className={sinif(
        "fixed inset-y-0 left-0 z-40 hidden flex-col gap-1 border-r border-[var(--separator-v)] bg-[var(--bg)] p-3 md:flex",
        "w-[var(--yan-genislik)] transition-[width] duration-[var(--sure-normal)] ease-ios",
      )}
    >
      {/* ── Profil ── */}
      <Link
        href="/ayarlar"
        title={kapali ? gorunenAd : undefined}
        className={sinif(
          "flex min-h-11 items-center gap-3 rounded-ios-md p-1.5 transition-colors duration-[var(--sure-hizli)]",
          "hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
          kapali && "justify-center",
        )}
      >
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--fill-2)] text-[13px] font-[590] text-[var(--label)]"
        >
          {basHarfler(gorunenAd)}
        </span>
        <span className={sinif("min-w-0 flex-1", kapali && "sr-only")}>
          <span className="block truncate text-[15px] font-[590] tracking-[-0.0153em]">
            {gorunenAd}
          </span>
          <span className="block truncate text-footnote text-[var(--label-2)]">
            @{kullanici.kullaniciAdi}
            {kullanici.rol === "admin" && " · Yönetici"}
          </span>
        </span>
      </Link>

      {/* ── Gezinme ── */}
      <nav aria-label="Ana gezinme" className="mt-2 flex flex-1 flex-col gap-0.5">
        {SEKMELER.map(({ href, etiket, ikon }) => {
          const aktif = href === "/" ? yol === "/" : yol.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={aktif ? "page" : undefined}
              title={kapali ? etiket : undefined}
              className={sinif(
                "flex min-h-11 items-center gap-3 rounded-ios-md px-3 text-[15px] tracking-[-0.0153em]",
                "transition-colors duration-[var(--sure-hizli)]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                kapali && "justify-center px-0",
                aktif
                  ? "bg-[var(--fill-3)] font-[590] text-[var(--blue-metin)]"
                  : "text-[var(--label)] hover:bg-[var(--hover-yuzey)]",
              )}
            >
              <Ikon ad={ikon} boy={20} />
              <span className={sinif(kapali && "sr-only")}>{etiket}</span>
            </Link>
          );
        })}
      </nav>

      {/* ── Aksiyon ── */}
      <Link
        href="/islem/yeni"
        title={kapali ? "İşlem ekle" : undefined}
        className={sinif(
          "flex min-h-11 items-center justify-center gap-2 rounded-ios-md bg-[var(--blue-aksiyon)] text-[15px] font-[590] text-white",
          "transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios",
          "hover:bg-[var(--blue-aksiyon-hover)] active:scale-[0.98]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        )}
      >
        <Ikon ad="plus" boy={18} />
        <span className={sinif(kapali && "sr-only")}>İşlem ekle</span>
      </Link>

      {/* ── Daralt / genişlet ── */}
      <button
        type="button"
        onClick={() => kapaliDegistir(!kapali)}
        aria-expanded={!kapali}
        aria-controls="yan-menu"
        title={kapali ? "Menüyü genişlet" : "Menüyü daralt"}
        className={sinif(
          "flex min-h-11 items-center gap-3 rounded-ios-md px-3 text-[15px] text-[var(--label-2)]",
          "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
          kapali && "justify-center px-0",
        )}
      >
        <Ikon ad={kapali ? "sidebar-flip" : "sidebar"} boy={20} />
        <span className={sinif(kapali && "sr-only")}>Menüyü daralt</span>
      </button>
    </aside>
  );
}
