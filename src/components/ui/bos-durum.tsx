import type { ReactNode } from "react";
import { sinif } from "@/lib/sinif";

interface BosDurumProps {
  /** Icon; the caller sets its size. */
  ikon?: ReactNode;
  baslik: string;
  aciklama?: string;
  /** Call to action, usually a <Buton>. */
  eylem?: ReactNode;
  className?: string;
}

export function BosDurum({ ikon, baslik, aciklama, eylem, className }: BosDurumProps) {
  return (
    <div
      className={sinif(
        "flex flex-col items-center justify-center gap-2 px-6 py-12 text-center",
        className,
      )}
    >
      {ikon && <div className="mb-1 text-[var(--label-3)]">{ikon}</div>}
      <h2 className="text-headline">{baslik}</h2>
      {aciklama && <p className="max-w-[28ch] text-subhead text-[var(--label-2)]">{aciklama}</p>}
      {eylem && <div className="mt-3">{eylem}</div>}
    </div>
  );
}
