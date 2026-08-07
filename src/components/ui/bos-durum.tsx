import type { ReactNode } from "react";
import { sinif } from "@/lib/sinif";

interface BosDurumProps {
  /** Phosphor ikonu vb. — boyutu tüketen belirler (önerilen 40+) */
  ikon?: ReactNode;
  baslik: string;
  aciklama?: string;
  /** CTA — genellikle <Buton> */
  eylem?: ReactNode;
  className?: string;
}

/**
 * Boş durum — ikon + başlık + açıklama + CTA.
 * Mikro-copy tonu sakin ve nötr: ne kutlama ne suçlama.
 */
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
