"use client";

import { type ReactNode, type PointerEvent as ReactPointerEvent, useEffect, useRef } from "react";
import { Ikon } from "@/components/ikon";
import { kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";
import { hareketKisitli, izdusum, lastik, YAY_SHEET, yayla } from "@/lib/yay";

interface SheetProps {
  acik: boolean;
  kapat: () => void;
  baslik: string;
  /** Maximum height. The sheet is as tall as its content and scrolls beyond this limit. */
  boy?: "yarim" | "tam";
  children: ReactNode;
}

const GOSTERGE_MS = 2000;

const ESIK = 10;

const CIKIS_PAYI = 16;

const KAPANIS_ORANI = 0.5;

const PERDE_TAM = 0.4;

const HIZ_PENCERESI = 100;

const MOBIL = "(max-width: 767px)";

function anlikY(el: HTMLElement): number {
  const d = getComputedStyle(el).transform;
  if (d === "none") return 0;
  return new DOMMatrixReadOnly(d).m42;
}

export function Sheet({ acik, kapat, baslik, boy = "tam", children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const govdeRef = useRef<HTMLDivElement>(null);
  const gostergeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const yayIptalRef = useRef<(() => void) | null>(null);

  const surukleRef = useRef<{
    isaretci: number;
    baslangicY: number;
    ofset: number;
    karar: boolean;
    gecmis: { y: number; t: number }[];
  } | null>(null);

  const kapaniyorRef = useRef(false);

  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;

  const kaydirildi = () => {
    const govde = govdeRef.current;
    if (!govde) return;
    govde.dataset.kaydiriliyor = "";
    if (gostergeRef.current) clearTimeout(gostergeRef.current);
    gostergeRef.current = setTimeout(() => {
      delete govde.dataset.kaydiriliyor;
    }, GOSTERGE_MS);
  };

  useEffect(
    () => () => {
      if (gostergeRef.current) clearTimeout(gostergeRef.current);
      yayIptalRef.current?.();
    },
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (acik && !dialog.open) {
      kapaniyorRef.current = false;
      yayIptalRef.current?.();
      yayIptalRef.current = null;
      dialog.style.transform = "";
      dialog.style.setProperty("--perde", `${PERDE_TAM}`);
      dialog.showModal();
    } else if (!acik && dialog.open) dialog.close();
  }, [acik]);

  useEffect(() => {
    if (!acik) return;
    return kaydirmayiKilitle();
  }, [acik]);

  const yaz = (dialog: HTMLDialogElement, y: number, tamYol: number) => {
    dialog.style.transform = `translate3d(0, ${y}px, 0)`;
    const oran = tamYol > 0 ? Math.min(1, Math.max(0, y / tamYol)) : 0;
    dialog.style.setProperty("--perde", `${PERDE_TAM * (1 - oran)}`);
  };

  const kapanisiBaslat = (hiz = 0) => {
    const dialog = dialogRef.current;
    if (!dialog || kapaniyorRef.current) return;
    kapaniyorRef.current = true;

    if (hareketKisitli()) {
      kapatRef.current();
      return;
    }

    const suanY = anlikY(dialog);
    const dinlenmeUst = dialog.getBoundingClientRect().top - suanY;
    const hedef = window.innerHeight - dinlenmeUst + CIKIS_PAYI;

    yayIptalRef.current?.();
    yayIptalRef.current = yayla(
      suanY,
      hedef,
      (y) => yaz(dialog, y, hedef),
      { ...YAY_SHEET, hiz },
      () => kapatRef.current(),
    );
  };

  const kapanisRef = useRef(kapanisiBaslat);
  kapanisRef.current = kapanisiBaslat;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const backdropTikla = (olay: MouseEvent) => {
      if (olay.target === dialog) kapanisRef.current();
    };

    const iptalEt = (olay: Event) => {
      olay.preventDefault();
      kapanisRef.current();
    };

    dialog.addEventListener("click", backdropTikla);
    dialog.addEventListener("cancel", iptalEt);
    return () => {
      dialog.removeEventListener("click", backdropTikla);
      dialog.removeEventListener("cancel", iptalEt);
    };
  }, []);

  const tutuldu = (olay: ReactPointerEvent<HTMLDivElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || kapaniyorRef.current) return;
    if ((olay.target as HTMLElement).closest("button")) return;
    if (!window.matchMedia(MOBIL).matches) return;

    const ofset = anlikY(dialog);
    for (const h of dialog.getAnimations()) h.cancel();
    yayIptalRef.current?.();
    yayIptalRef.current = null;
    dialog.style.transform = `translate3d(0, ${ofset}px, 0)`;

    olay.currentTarget.setPointerCapture(olay.pointerId);
    surukleRef.current = {
      isaretci: olay.pointerId,
      baslangicY: olay.clientY,
      ofset,
      karar: false,
      gecmis: [{ y: olay.clientY, t: olay.timeStamp }],
    };
  };

  const surukleniyor = (olay: ReactPointerEvent<HTMLDivElement>) => {
    const s = surukleRef.current;
    const dialog = dialogRef.current;
    if (!s || !dialog || olay.pointerId !== s.isaretci) return;

    const dy = olay.clientY - s.baslangicY;
    s.gecmis.push({ y: olay.clientY, t: olay.timeStamp });
    while (s.gecmis.length > 2 && olay.timeStamp - (s.gecmis[0]?.t ?? 0) > HIZ_PENCERESI) {
      s.gecmis.shift();
    }

    if (!s.karar) {
      if (Math.abs(dy) < ESIK) return;
      s.karar = true;
    }

    const ham = s.ofset + dy;
    const y = ham >= 0 ? ham : -lastik(-ham, dialog.offsetHeight);
    yaz(dialog, y, window.innerHeight);
  };

  const birakildi = (olay: ReactPointerEvent<HTMLDivElement>) => {
    const s = surukleRef.current;
    const dialog = dialogRef.current;
    if (!s || !dialog || olay.pointerId !== s.isaretci) return;
    surukleRef.current = null;
    if (olay.currentTarget.hasPointerCapture(olay.pointerId)) {
      olay.currentTarget.releasePointerCapture(olay.pointerId);
    }
    if (!s.karar) return;

    const ilk = s.gecmis[0];
    const son = s.gecmis.at(-1);
    const sure = ilk && son ? son.t - ilk.t : 0;
    const hiz = ilk && son && sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;

    const suanY = anlikY(dialog);
    const varis = suanY + izdusum(hiz);

    if (varis > dialog.offsetHeight * KAPANIS_ORANI) {
      kapanisiBaslat(hiz);
      return;
    }

    if (hareketKisitli()) {
      yaz(dialog, 0, window.innerHeight);
      return;
    }
    yayIptalRef.current?.();
    yayIptalRef.current = yayla(suanY, 0, (y) => yaz(dialog, y, window.innerHeight), {
      ...YAY_SHEET,
      hiz,
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={baslik}
      onClose={() => {
        if (acik) kapat();
      }}
      className={sinif(
        "sheet-giris sheet-perde hidden flex-col open:flex",
        "fixed inset-x-3 top-auto bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        "m-0 w-auto max-w-none overflow-hidden rounded-ios-xl p-0",
        boy === "yarim" ? "max-h-[62svh]" : "max-h-[86svh]",
        "glass glass-medium text-[var(--label)]",
        "md:inset-0 md:m-auto md:h-fit md:max-h-[80svh] md:w-[min(520px,calc(100vw-3rem))] md:rounded-ios-lg",
      )}
    >
      <div
        className="shrink-0 touch-none"
        onPointerDown={tutuldu}
        onPointerMove={surukleniyor}
        onPointerUp={birakildi}
        onPointerCancel={birakildi}
      >
        <div aria-hidden className="flex justify-center pt-1.5 md:hidden">
          <span className="h-1 w-[58px] rounded-full bg-[var(--fill-2)]" />
        </div>

        <div className="flex min-h-11 items-center gap-2 py-2 pl-7 pr-3">
          <h2 className="min-w-0 flex-1 truncate text-headline text-[var(--label-vib)]">
            {baslik}
          </h2>
          <button
            type="button"
            onClick={() => kapanisiBaslat()}
            aria-label="Kapat"
            className="relative grid size-8 shrink-0 place-items-center rounded-full bg-[var(--fill-3)] text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] after:absolute after:-inset-1.5 after:content-[''] hover:bg-[var(--hover-guclu)] hover:text-[var(--label)]"
          >
            <Ikon ad="cross" boy={14} />
          </button>
        </div>
      </div>

      <div
        ref={govdeRef}
        onScroll={kaydirildi}
        className="kaydirma-gostergesi min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
      >
        {children}
      </div>
    </dialog>
  );
}
