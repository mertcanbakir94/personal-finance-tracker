"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { Avatar } from "@/components/ui/avatar";
import { Buton } from "@/components/ui/buton";
import { KenarIpucu } from "@/components/ui/kenar-ipucu";
import { TemaAnahtari } from "@/components/ui/tema-anahtari";
import { gorunenSekmeler } from "@/config/navigasyon";
import { sinif } from "@/lib/sinif";

/** Profile fields shown in the sidebar. */
export interface Kullanici {
  ad: string | null;
  kullaniciAdi: string;
  rol: "admin" | "kullanici";
}

interface SidebarProps {
  kapali: boolean;
  kapaliDegistir: (kapali: boolean) => void;
  kullanici: Kullanici;
  cikisYap: () => void;
}

const AYAR_SATIRI: { href: string; etiket: string; ikon: IkonAdi; tile: string } = {
  href: "/ayarlar",
  etiket: "Ayarlar",
  ikon: "settings",
  tile: "#636366",
};

const KULLANICILAR_SATIRI: { href: string; etiket: string; ikon: IkonAdi; tile: string } = {
  href: "/ayarlar/kullanicilar",
  etiket: "Kullanıcılar",
  ikon: "users",
  tile: "var(--red-metin)",
};

export function basHarfler(ad: string): string {
  const [ilk, ikinci] = ad.trim().split(/\s+/).filter(Boolean);
  if (!ilk) return "?";
  return (ikinci ? ilk.charAt(0) + ikinci.charAt(0) : ilk.slice(0, 2)).toLocaleUpperCase("tr");
}

function Tile({ ikon, renk }: { ikon: IkonAdi; renk: string }) {
  return (
    <span
      aria-hidden
      className="grid size-7 shrink-0 place-items-center rounded-[7px] text-white"
      style={{ background: renk }}
    >
      <Ikon ad={ikon} boy={16} />
    </span>
  );
}

const SATIR =
  "flex min-h-11 w-full items-center gap-3 rounded-ios-md px-2 text-[15px] tracking-[-0.0153em] " +
  "transition-colors duration-[var(--sure-hizli)] " +
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]";

export function Sidebar({ kapali, kapaliDegistir, kullanici, cikisYap }: SidebarProps) {
  const yol = usePathname();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  const aktifMi = (href: string) => {
    if (href === "/") return yol === "/";
    if (href === "/ayarlar")
      return yol.startsWith("/ayarlar") && !yol.startsWith(KULLANICILAR_SATIRI.href);
    return yol.startsWith(href);
  };

  const satir = ({
    href,
    etiket,
    ikon,
    tile,
  }: {
    href: string;
    etiket: string;
    ikon: IkonAdi;
    tile: string;
  }) => {
    const aktif = aktifMi(href);
    return (
      <KenarIpucu key={href} metin={etiket} etkin={kapali}>
        <Link
          href={href}
          aria-current={aktif ? "page" : undefined}
          className={sinif(
            SATIR,
            kapali && "justify-center",
            aktif
              ? "bg-[var(--fill-3)] font-[590] text-[var(--blue-metin)]"
              : "text-[var(--label)] hover:bg-[var(--hover-yuzey)]",
          )}
        >
          <Tile ikon={ikon} renk={tile} />
          <span className={sinif(kapali && "sr-only")}>{etiket}</span>
        </Link>
      </KenarIpucu>
    );
  };

  return (
    <aside
      id="yan-menu"
      aria-label="Masaüstü gezinme"
      className={sinif(
        "fixed inset-y-3 left-3 z-40 hidden flex-col gap-1 md:flex",
        "glass rounded-ios-lg p-3",
        "w-[var(--yan-genislik)] transition-[width] duration-[var(--sure-normal)] ease-ios",
      )}
    >
      {/* Profile and collapse button */}
      <div className={sinif("flex items-center gap-2", kapali && "flex-col")}>
        <KenarIpucu metin={gorunenAd} etkin={kapali}>
          <Link
            href="/ayarlar"
            className={sinif(
              "flex min-w-0 items-center gap-3 rounded-ios-md p-1 transition-colors duration-[var(--sure-hizli)]",
              "hover:bg-[var(--fill-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
              kapali ? "flex-none" : "flex-1",
            )}
          >
            <Avatar ad={gorunenAd} boy="size-10" className="text-[15px]" />
            <span className={sinif("min-w-0 flex-1", kapali && "sr-only")}>
              <span className="block truncate text-[15px]/[20px] font-[590] tracking-[-0.0153em]">
                {gorunenAd}
              </span>
              <span className="block truncate text-[13px]/[20px] text-[var(--label-2)]">
                @{kullanici.kullaniciAdi}
                {kullanici.rol === "admin" && " · Yönetici"}
              </span>
            </span>
          </Link>
        </KenarIpucu>

        <KenarIpucu metin="Menüyü genişlet" etkin={kapali}>
          <button
            type="button"
            onClick={() => kapaliDegistir(!kapali)}
            aria-expanded={!kapali}
            aria-controls="yan-menu"
            aria-label={kapali ? "Menüyü genişlet" : "Menüyü daralt"}
            className={sinif(
              "grid size-8 shrink-0 place-items-center rounded-ios-sm text-[var(--label-2)]",
              "transition-colors duration-[var(--sure-hizli)]",
              "hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
            )}
          >
            <Ikon ad={kapali ? "sidebar-flip" : "sidebar"} boy={18} />
          </button>
        </KenarIpucu>
      </div>

      {/* Navigation */}
      <nav aria-label="Ana gezinme" className="mt-2 flex flex-1 flex-col gap-0.5">
        {gorunenSekmeler.map(satir)}

        <hr className="my-2 border-0 border-t-[0.5px] border-[var(--separator-v)]" />
        {satir(AYAR_SATIRI)}
        {kullanici.rol === "admin" && satir(KULLANICILAR_SATIRI)}
      </nav>

      <div
        className={sinif("flex items-center px-2 py-1", kapali ? "justify-center" : "justify-end")}
      >
        <KenarIpucu metin="Koyu tema" etkin={kapali}>
          <TemaAnahtari ipucusuz={kapali} />
        </KenarIpucu>
      </div>

      <KenarIpucu metin="Çıkış yap" etkin={kapali}>
        <Buton
          gorunum="yikici-renkli"
          onClick={cikisYap}
          aria-label={kapali ? "Çıkış yap" : undefined}
          className={sinif("w-full", kapali && "px-0!")}
        >
          <Ikon ad="exit" />
          <span className={sinif(kapali && "sr-only")}>Çıkış yap</span>
        </Buton>
      </KenarIpucu>
    </aside>
  );
}
