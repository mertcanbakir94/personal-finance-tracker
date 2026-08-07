import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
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
  /** Gezinme satırı işareti */
  chevronlu?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Liste satırı — mobilde iOS (min 44, dokunma hedefi), masaüstünde
 * macOS form yoğunluğu (satır 42 — Figma birinci el).
 */
export function ListeSatir({ sol, sag, chevronlu, children, className }: ListeSatirProps) {
  return (
    <div
      className={sinif(
        "flex min-h-11 items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-[11px] last:border-b-0",
        "md:min-h-mac-row md:py-2",
        className,
      )}
    >
      {sol}
      <div className="min-w-0 flex-1">{children}</div>
      {sag && <div className="flex shrink-0 items-center gap-2 text-[var(--label-2)]">{sag}</div>}
      {chevronlu && (
        <CaretRight
          aria-hidden
          size={14}
          weight="bold"
          className="shrink-0 text-[var(--label-3)]"
        />
      )}
    </div>
  );
}
