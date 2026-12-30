"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";

/** Alert for confirming destructive actions. A sheet hosts a task; an alert asks one question. */

interface UyariProps {
  acik: boolean;
  kapat: () => void;
  baslik: string;
  mesaj?: string;
  onayEtiketi: string;
  onayla: () => void;
  yikici?: boolean;
  calisiyor?: boolean;
  calisiyorEtiketi?: string;
  hata?: string | null;
  iptalEtiketi?: string;
}

function UyariButonu({
  children,
  onClick,
  disabled,
  ton,
  vurgulu,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  ton: "notr" | "yikici";
  vurgulu?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={sinif(
        "min-h-11 px-3 text-body transition-colors duration-[var(--sure-hizli)]",
        "hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)]",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
        "disabled:opacity-40",
        ton === "yikici" ? "text-[var(--red-metin)]" : "text-[var(--blue-aksiyon)]",
        vurgulu && "font-[590]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Uyari({
  acik,
  kapat,
  baslik,
  mesaj,
  onayEtiketi,
  onayla,
  yikici,
  calisiyor,
  calisiyorEtiketi,
  hata,
  iptalEtiketi = "Vazgeç",
}: UyariProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const kimlik = useId();
  const baslikId = `${kimlik}-baslik`;
  const mesajId = `${kimlik}-mesaj`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (acik && !dialog.open) dialog.showModal();
    else if (!acik && dialog.open) dialog.close();
  }, [acik]);

  useEffect(() => {
    if (!acik) return;
    return kaydirmayiKilitle();
  }, [acik]);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={baslikId}
      aria-describedby={mesaj === undefined ? undefined : mesajId}
      onCancel={(o) => {
        if (calisiyor) o.preventDefault();
      }}
      onClose={() => {
        if (acik) kapat();
      }}
      className={sinif(
        "uyari-katman hidden flex-col open:flex",
        "fixed inset-0 m-auto h-fit w-[min(300px,calc(100vw-2.5rem))] max-w-none p-0",
        "overflow-hidden rounded-[14px]",
        "glass text-[var(--label)]",
      )}
    >
      <div className="flex flex-col gap-1.5 text-pretty px-5 pb-5 pt-5 text-center">
        <h2 id={baslikId} className="text-headline text-[var(--label-vib)]">
          {baslik}
        </h2>

        {mesaj !== undefined && (
          <p id={mesajId} className="text-footnote leading-[1.35] text-[var(--label-2)]">
            {mesaj}
          </p>
        )}

        {hata !== null && hata !== undefined && (
          <p className="text-footnote leading-[1.35] text-[var(--red-metin)]">{hata}</p>
        )}
      </div>

      <div className="grid grid-cols-2 border-t-[0.5px] border-[var(--separator-v)]">
        <UyariButonu ton="notr" vurgulu onClick={kapat} disabled={calisiyor}>
          {iptalEtiketi}
        </UyariButonu>
        <UyariButonu
          ton={yikici === true ? "yikici" : "notr"}
          onClick={onayla}
          disabled={calisiyor}
          className="border-l-[0.5px] border-[var(--separator-v)]"
        >
          {calisiyor === true && calisiyorEtiketi !== undefined ? calisiyorEtiketi : onayEtiketi}
        </UyariButonu>
      </div>
    </dialog>
  );
}
