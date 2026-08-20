import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

interface ListeGrupProps {
  baslik?: string;
  dipnot?: string;
  /**
   * Başlıkla aynı hizada, sağa yaslı aksiyon — yenileme butonu vb.
   * `GrafikKart`'taki aynı isimli propun liste karşılığı.
   */
  aksiyon?: ReactNode;
  /**
   * Başlık ve dipnotun yeri.
   *
   * `"disarida"` (varsayılan) — iOS/macOS Ayarlar deseni: bölüm başlığı kartın
   * ÜSTÜNDE, zeminsiz durur. Başlık bir BÖLÜMÜ adlandırır, kartın parçası
   * değildir; kart yalnızca satırları kapsar.
   *
   * `"kartta"` — başlık kartın içinde. Panoda `ListeGrup` bir bölüm değil,
   * ızgarada `GrafikKart`'ın yanında duran bir KART; o da başlığını içeride
   * taşıdığı için ikisinin aynı hizada başlaması gerekiyor.
   */
  baslikYeri?: "disarida" | "kartta";
  children: ReactNode;
  className?: string;
}

/** Kartın kendisi — her iki yerleşimde de aynı. */
const KART = "overflow-hidden rounded-ios-lg bg-[var(--bg-card)]";

/**
 * Dışarıdaki başlığın yatay hizası: kartın İÇİNDEKİ satır içeriğiyle aynı
 * sütunda başlıyor (`ListeSatir` de `px-5`). Referansta (macOS Sistem
 * Ayarları) da başlık kart kenarının değil, satırdaki ikonun hizasında.
 */
const DIS_HIZA = "px-5";

/**
 * Inset grouped liste — iOS'ta modern varsayılan (HIG: Lists and tables).
 * Section header title-style — iOS 26'da ALL CAPS kaldırıldı.
 */
export function ListeGrup({
  baslik,
  dipnot,
  aksiyon,
  baslikYeri = "disarida",
  children,
  className,
}: ListeGrupProps) {
  /*
   * Başlık ve aksiyon TEK satırda, `items-center` ile. Aksiyon ayrı bir satıra
   * alınsaydı grubun üstü iki kat yer kaplardı.
   */
  const baslikBloku = (baslik || aksiyon) && (
    <div className="flex items-center gap-3">
      {baslik && <h3 className="min-w-0 flex-1 truncate text-headline">{baslik}</h3>}
      {aksiyon && <div className="shrink-0">{aksiyon}</div>}
    </div>
  );

  if (baslikYeri === "kartta") {
    return (
      /*
       * 🔴 KART GERİLİYOR, İÇİ HUG EDİYOR. Izgara kartı satırın en uzun kartına
       * kadar uzattığında fazla yükseklik `flex-1` gövdeye gidiyor: satırlar
       * üstte kalıyor, dipnot kartın dibine yapışıyor, ALTINDA ölü boşluk
       * kalmıyor. `GrafikKart`ta da aynı kural var — yan yana duran iki kart bu
       * sayede aynı yerde bitiyor.
       *
       * Önceki çözüm kartın kendisini `self-start` ile hug ettiriyordu; o zaman
       * kısa liste yanındaki uzun karta göre eksik kalıyor ve satır altında
       * ızgara boşluğu görünüyordu (Özet'te Hesaplar ↔ Pozisyonlar).
       */
      <section className={sinif(KART, "flex flex-col", className)}>
        {baslikBloku && <div className="shrink-0 px-5 pb-3 pt-5">{baslikBloku}</div>}
        <div className="flex-1">{children}</div>
        {dipnot && (
          <p className="shrink-0 px-5 pb-5 pt-3 text-footnote text-[var(--label-2)]">{dipnot}</p>
        )}
      </section>
    );
  }

  /*
   * Dışarıda gösterilecek bir şey yoksa sarmalayıcı da yok — `className`
   * (ızgara yerleşimi, `md:hidden` vb.) doğrudan kartın üstünde kalsın.
   */
  if (!baslikBloku && !dipnot) {
    return <section className={sinif(KART, className)}>{children}</section>;
  }

  return (
    /*
     * Boşluklar 8px: başlık kendi kartına yapışık, bir sonraki gruptan ise
     * sayfanın `gap-6`'sı kadar uzak. Aidiyet bu farktan okunuyor — eşit
     * boşlukta başlığın hangi karta ait olduğu belirsizleşirdi.
     */
    <section className={sinif("flex flex-col", className)}>
      {baslikBloku && <div className={sinif(DIS_HIZA, "mb-2")}>{baslikBloku}</div>}
      <div className={KART}>{children}</div>
      {dipnot && (
        <p className={sinif(DIS_HIZA, "mt-2 text-footnote text-[var(--label-2)]")}>{dipnot}</p>
      )}
    </section>
  );
}

interface ListeSatirProps {
  /** Sol aksesuar — ikon vb. */
  sol?: ReactNode;
  /** Sağ aksesuar — değer, rozet, kontrol */
  sag?: ReactNode;
  /** Gezinme satırı işareti; `href` verildiğinde varsayılan olarak açılır */
  chevronlu?: boolean;
  /** Verilirse satır bir bağlantı olur ve hover/aktif durumlarını kazanır */
  href?: string;
  /** Satır bağlantı değil ama tıklanabilir (ör. sheet açar) — hover'ı açar */
  tiklanabilir?: boolean;
  /**
   * Satıra basıldığında çalışır. Verilirse satır `<button>` olarak render
   * edilir — klavyeyle odaklanılır, Enter/Space ile tetiklenir.
   *
   * 🔴 `tiklanabilir` TEK BAŞINA YETMİYOR: yalnızca hover stilini açıyor,
   *    tıklamayı çağırana bırakıyordu. Çağıranlar da içeriği elle bir
   *    `<button>`a sarıyordu (`ayarlar/enstrumanlar`), yani erişilebilirlik
   *    her kullanımda yeniden kuruluyordu. Prop buraya taşınınca satır
   *    semantiği tek yerde doğru oluyor.
   */
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Liste satırı — min 44 (HIG dokunma hedefi), her genişlikte aynı.
 *
 * Hover yalnızca gerçekten etkileşimli satırlarda açılır: statik bir bakiye
 * satırının fareyle vurgulanması yanlış bir tıklanabilirlik sinyali verir.
 * Vurgu nötr `--hover-yuzey` katmanıdır; dark mode'da açılmaz koyulaşır
 * (ölçüm gerekçesi tokens.css'te).
 */
export function ListeSatir({
  sol,
  sag,
  chevronlu,
  href,
  tiklanabilir,
  onClick,
  children,
  className,
}: ListeSatirProps) {
  const etkilesimli = href !== undefined || tiklanabilir === true || onClick !== undefined;
  const chevronGoster = chevronlu ?? href !== undefined;

  const sinifi = sinif(
    // px-5: kart başlığıyla aynı hizada. GrafikKart'ın p-5'i de aynı sayı.
    "flex min-h-11 items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-5 py-[11px] last:border-b-0",
    etkilesimli &&
      "cursor-pointer transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
    className,
  );

  const icerik = (
    <>
      {sol}
      <div className="min-w-0 flex-1">{children}</div>
      {sag && <div className="flex shrink-0 items-center gap-2 text-[var(--label-2)]">{sag}</div>}
      {chevronGoster && (
        <Ikon ad="angle-right" boy={14} className="shrink-0 text-[var(--label-3)]" />
      )}
    </>
  );

  if (href !== undefined) {
    return (
      <Link href={href} className={sinifi}>
        {icerik}
      </Link>
    );
  }

  /* `text-left` şart: buton varsayılanı ortalar, liste satırı sola dayalıdır.
     `w-full` olmadan satır içeriğe göre daralır ve tıklama alanı küçülür. */
  if (onClick !== undefined) {
    return (
      <button type="button" onClick={onClick} className={sinif(sinifi, "w-full text-left")}>
        {icerik}
      </button>
    );
  }

  return <div className={sinifi}>{icerik}</div>;
}
