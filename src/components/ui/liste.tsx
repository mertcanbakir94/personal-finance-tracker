import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

interface ListeGrupProps {
  baslik?: string;
  dipnot?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Inset grouped liste — iOS'ta modern varsayılan (HIG: Lists and tables).
 * Section header title-style — iOS 26'da ALL CAPS kaldırıldı.
 */
export function ListeGrup({ baslik, dipnot, children, className }: ListeGrupProps) {
  return (
    <section className={className}>
      {baslik && <h3 className="mx-1 mb-2 text-subhead font-[590]">{baslik}</h3>}
      <div className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">{children}</div>
      {dipnot && <p className="mx-1 mt-2 text-footnote text-[var(--label-2)]">{dipnot}</p>}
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
  children: ReactNode;
  className?: string;
}

/**
 * Liste satırı — mobilde iOS (min 44, dokunma hedefi), masaüstünde
 * macOS form yoğunluğu (satır 42 — Figma birinci el).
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
  children,
  className,
}: ListeSatirProps) {
  const etkilesimli = href !== undefined || tiklanabilir === true;
  const chevronGoster = chevronlu ?? href !== undefined;

  const sinifi = sinif(
    "flex min-h-11 items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-[11px] last:border-b-0",
    "md:min-h-mac-row md:py-2",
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

  return <div className={sinifi}>{icerik}</div>;
}
