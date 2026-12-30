"use client";

import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** Step-by-step wizard used by the add flows. */
export function Sihirbaz({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-2.5">{children}</ol>;
}

function Rozet({ no, tamam }: { no: number; tamam: boolean }) {
  return (
    <span
      aria-hidden
      className={sinif(
        "num grid size-7 shrink-0 place-items-center rounded-full text-footnote font-[590] text-white",
        tamam ? "bg-[var(--green)]" : "bg-[var(--blue-aksiyon)]",
      )}
    >
      {tamam ? <Ikon ad="check" boy={12} /> : no}
    </span>
  );
}

interface AdimProps {
  no: number;
  baslik: string;
  ozet?: string | null;
  acik: boolean;
  ac: () => void;
  not?: string;
  kilitli?: boolean;
  children: ReactNode;
}

export function Adim({ no, baslik, ozet, acik, ac, not, kilitli = false, children }: AdimProps) {
  const tamam = ozet != null && ozet !== "";

  if (!acik && kilitli) {
    return (
      <li className="adim-giris">
        <div className="flex min-h-[60px] w-full items-center gap-3 rounded-ios-lg bg-[var(--bg-card)] px-4 py-2.5">
          <Rozet no={no} tamam={tamam} />
          <span className="min-w-0 flex-1">
            <span className="block text-footnote text-[var(--label-2)]">{baslik}</span>
            <span className="block truncate text-body font-[590]">{ozet}</span>
          </span>
        </div>
      </li>
    );
  }

  if (!acik) {
    return (
      <li className="adim-giris">
        <button
          type="button"
          onClick={ac}
          className={sinif(
            "flex min-h-[60px] w-full items-center gap-3 rounded-ios-lg bg-[var(--bg-card)] px-4 py-2.5 text-left",
            "transition-colors duration-[var(--sure-hizli)]",
            "hover:bg-[var(--hover-yuzey)]",
            "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
          )}
        >
          <Rozet no={no} tamam={tamam} />
          <span className="min-w-0 flex-1">
            <span className="block text-footnote text-[var(--label-2)]">{baslik}</span>
            <span className="block truncate text-body font-[590]">{ozet}</span>
          </span>
          <span className="shrink-0 text-subhead font-[590] text-[var(--blue-metin)]">
            Değiştir
          </span>
        </button>
      </li>
    );
  }

  return (
    <li className="adim-giris rounded-ios-lg bg-[var(--bg-card)] p-4">
      <div className="flex items-center gap-3">
        <Rozet no={no} tamam={false} />
        <h3 className="min-w-0 flex-1 text-body font-[590]">{baslik}</h3>
      </div>

      {not && <p className="mt-2 text-footnote text-[var(--label-2)]">{not}</p>}

      <div className="mt-3">{children}</div>
    </li>
  );
}
