import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

interface ListeGrupProps {
  baslik?: string;
  dipnot?: string;
  /** Action aligned with the heading. */
  aksiyon?: ReactNode;
  baslikYeri?: "disarida" | "kartta";
  children: ReactNode;
  className?: string;
}

const KART = "overflow-hidden rounded-ios-lg bg-[var(--bg-card)]";

const DIS_HIZA = "px-5";

export function ListeGrup({
  baslik,
  dipnot,
  aksiyon,
  baslikYeri = "disarida",
  children,
  className,
}: ListeGrupProps) {
  const baslikBloku = (baslik || aksiyon) && (
    <div className="flex items-center gap-3">
      {baslik && <h3 className="min-w-0 flex-1 truncate text-headline">{baslik}</h3>}
      {aksiyon && <div className="shrink-0">{aksiyon}</div>}
    </div>
  );

  if (baslikYeri === "kartta") {
    return (
      <section className={sinif(KART, "flex flex-col", className)}>
        {baslikBloku && <div className="shrink-0 px-5 pb-3 pt-5">{baslikBloku}</div>}
        <div className="flex-1">{children}</div>
        {dipnot && (
          <p className="shrink-0 px-5 pb-5 pt-3 text-footnote text-[var(--label-2)]">{dipnot}</p>
        )}
      </section>
    );
  }

  if (!baslikBloku && !dipnot) {
    return <section className={sinif(KART, className)}>{children}</section>;
  }

  return (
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
  /** Leading accessory, such as an icon. */
  sol?: ReactNode;
  sag?: ReactNode;
  chevronlu?: boolean;
  href?: string;
  tiklanabilir?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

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

  if (onClick !== undefined) {
    return (
      <button type="button" onClick={onClick} className={sinif(sinifi, "w-full text-left")}>
        {icerik}
      </button>
    );
  }

  return <div className={sinifi}>{icerik}</div>;
}
