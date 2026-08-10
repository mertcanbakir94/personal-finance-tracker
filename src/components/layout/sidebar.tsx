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
  cikisYap: () => void;
}

/**
 * Satır ikonu, macOS Ayarlar'daki gibi renkli yuvarlak kare bir tile içinde.
 *
 * Renkler beyaz glifle en az 4,5:1 verecek şekilde seçildi — ham `--green`
 * (#34C759) beyaz altında 2,22:1'de kalıyor, o yüzden yeşil tile
 * `--green-metin`. Ölçümler docs/design-system.md §13.3 mantığıyla aynı.
 *
 * Buradaki renk dekoratif değil yön bulma amaçlı: daraltılmış rayda etiket
 * görünmediği için ayırt edici tek işaret ikon ve rengi kalıyor.
 */
/**
 * Sidebar'da sekme limiti yok ama liste yine `navigasyon.ts`'ten gelir —
 * mobil ve masaüstü aynı kaynaktan beslenmezse ikisi kaçınılmaz olarak ayrışır.
 *
 * ⚠️ Ayarlar `gorunenSekmeler`de DEĞİL. Mobil tab bar'da 10 Ağu 2026'dan beri
 * bir sekme (`navigasyon.ts › SEKMELER`, `yalnizTabBar` bayrağı) ama masaüstünde
 * gezinmenin devamı değil ayrı bir katman: burada aşağıdaki kendi bölümünde
 * duruyor (site-haritasi §2.2). İki listeyi ayıran şey o bayrak; tek kaynak yine
 * `navigasyon.ts`. Kullanıcılar satırı yalnızca yöneticide görünür.
 */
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

/** "Mertcan Bakır" → "MB" · "mertcan" → "ME" */
export function basHarfler(ad: string): string {
  const [ilk, ikinci] = ad.trim().split(/\s+/).filter(Boolean);
  if (!ilk) return "?";
  // Türkçe: "i" → "İ" olmalı, bu yüzden locale'li büyütme
  return (ikinci ? ilk.charAt(0) + ikinci.charAt(0) : ilk.slice(0, 2)).toLocaleUpperCase("tr");
}

/** Satır ikonu kabı — 28'lik renkli yuvarlak kare, içinde 16px beyaz glif. */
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

/*
 * `w-full` şart: satırlar eskiden `flex-col` navigasyonun `align-items: stretch`
 * özelliğiyle geniyordu. İpucu sarmalayıcısı araya bir satır ekseni koyunca o
 * germe kalktı, satırlar içeriğe daralıp sola kaydı. Genişliği artık satırın
 * kendisi söylüyor, ebeveyninin ekseni değil.
 */
const SATIR =
  "flex min-h-11 w-full items-center gap-3 rounded-ios-md px-2 text-[15px] tracking-[-0.0153em] " +
  "transition-colors duration-[var(--sure-hizli)] " +
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]";

/**
 * Masaüstü dashboard sidebar'ı — yüzen panel, daraltılabilir.
 * Mobilde TabBar devreye girer; bu bileşen `md:` altında hiç görünmez.
 *
 * Panel kenara yapışmaz: macOS Ayarlar'daki gibi her yönden içeri alınmış,
 * yuvarlatılmış ve gölgeli bir yüzey. Zemin `--bg-card` çünkü dark mode'da
 * sayfa zemini de `--bg` de siyah — kart yüzeyi olmadan panel kaybolurdu.
 *
 * Ölçüler Apple'ın iOS 27 kitinden (Sidebars 507:26013): genişlik 260,
 * satır 44. Daraltılınca 72px'lik ikon rayına iner.
 *
 * ⚠️ Genişlik animasyonu, "yalnızca compositor dostu özellik" kuralına bilinçli
 * bir istisna: bir sidebar'ın daralması doğası gereği düzen değiştirir ve
 * kullanıcının açık isteğiyle, tek seferde olur.
 */
export function Sidebar({ kapali, kapaliDegistir, kullanici, cikisYap }: SidebarProps) {
  const yol = usePathname();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  /*
   * "/ayarlar" ile "/ayarlar/kullanicilar" iç içe: düz `startsWith` ikisini
   * birden aktif gösterirdi. Kullanıcılar kendi satırına sahip olduğu için
   * Ayarlar onun alt yolunu üstlenmez.
   */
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
      /*
        `title` KALDIRILDI: native ipucu ile birlikte tarayıcı kendi sarı
        kutusunu da açıyor ve iki balon üst üste biniyor. Etiket zaten
        `sr-only` bir <span>'de duruyor, yani erişilebilir ad kaybolmuyor.
      */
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
        // `glass`: zemin, kontur, rim ışığı ve gölge birlikte gelir — üstüne
        // ayrıca bg/border/shadow verilmez, yoksa materyali ezerler.
        "glass rounded-ios-lg p-3",
        "w-[var(--yan-genislik)] transition-[width] duration-[var(--sure-normal)] ease-ios",
      )}
    >
      {/* ── Profil + daralt ── */}
      <div className={sinif("flex items-center gap-2", kapali && "flex-col")}>
        <KenarIpucu metin={gorunenAd} etkin={kapali}>
          <Link
            href="/ayarlar"
            className={sinif(
              "flex min-w-0 items-center gap-3 rounded-ios-md p-1 transition-colors duration-[var(--sure-hizli)]",
              // Dolgulu hover — aktif satırla aynı yüzey; glass üstünde nötr
              // `--hover-yuzey` katmanı neredeyse görünmez kalıyordu.
              "hover:bg-[var(--fill-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
              kapali ? "flex-none" : "flex-1",
            )}
          >
            {/* Avatar, yanındaki iki satırla TAM aynı yükseklikte: 20 + 20 = 40 */}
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

      {/* ── Gezinme ── */}
      <nav aria-label="Ana gezinme" className="mt-2 flex flex-1 flex-col gap-0.5">
        {gorunenSekmeler.map(satir)}

        {/* Ayarlar ve yönetim gezinmenin devamı değil, ayrı bir katman */}
        <hr className="my-2 border-0 border-t-[0.5px] border-[var(--separator-v)]" />
        {satir(AYAR_SATIRI)}
        {kullanici.rol === "admin" && satir(KULLANICILAR_SATIRI)}
      </nav>

      {/* Birincil aksiyon burada DEĞİL: sayfanın sağ üst köşesinde, başlığın
          hizasında duruyor (sayfa.tsx). Sidebar gezinme ve kabuk ayarları için. */}

      {/* ── Tema — yalnızca ikon, etiketsiz ──
          Gezinmeden sonra, çıkıştan önce: ikisi de gezinme değil, kabuk
          ayarı. Daraltılmış rayda ortalanır; 44px anahtar 48px iç genişliğe
          sığacak şekilde ölçüldü. */}
      <div
        className={sinif("flex items-center px-2 py-1", kapali ? "justify-center" : "justify-end")}
      >
        <KenarIpucu metin="Koyu tema" etkin={kapali}>
          <TemaAnahtari ipucusuz={kapali} />
        </KenarIpucu>
      </div>

      {/* ── Çıkış — ikincil + yıkıcı buton ── */}
      <KenarIpucu metin="Çıkış yap" etkin={kapali}>
        <Buton
          gorunum="yikici-renkli"
          onClick={cikisYap}
          aria-label={kapali ? "Çıkış yap" : undefined}
          // Daraltılmış rayda iç genişlik 48px (72 − 2×12 panel padding); `md`nin
          // px-4'ü 32px yiyip 18px ikonu 14px'e sıkıştırıyordu.
          //
          // `!` şart: `sinif` düz bir birleştirici, Tailwind'de aynı özelliğe
          // yazan iki sınıf arasında sırayı stil sayfası belirliyor ve px-4 her
          // hâlükârda px-0'ı eziyor.
          className={sinif("w-full", kapali && "px-0!")}
        >
          {/* Tile YOK: gezinme satırlarındaki renkli kare yön bulma işareti;
            burada eylem zaten butonun kendi rengiyle okunuyor. */}
          <Ikon ad="exit" />
          <span className={sinif(kapali && "sr-only")}>Çıkış yap</span>
        </Buton>
      </KenarIpucu>
    </aside>
  );
}
