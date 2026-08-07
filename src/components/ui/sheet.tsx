"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

interface SheetProps {
  acik: boolean;
  kapat: () => void;
  baslik: string;
  /** yarim: kısa formlar · tam: uzun içerik (varsayılan) */
  boy?: "yarim" | "tam";
  children: ReactNode;
}

/**
 * Modal sheet — native <dialog>.
 *
 * `showModal()` odak tuzağını, Esc ile kapanmayı ve arka planın inert olmasını
 * tarayıcıdan getirir; elle kurulan focus trap'ler bunların hepsini kaçırır.
 *
 * Geometri Apple Figma'dan: üst köşe radius 28, grabber 58×4.
 * Masaüstünde ortalanmış modal'a döner (§10.1: "İşlem Ekle → mobilde sheet,
 * masaüstünde modal").
 */
export function Sheet({ acik, kapat, baslik, boy = "tam", children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (acik && !dialog.open) dialog.showModal();
    else if (!acik && dialog.open) dialog.close();
  }, [acik]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    /*
     * Backdrop'a tıklayınca kapat. Native `click` dinleyicisi kullanılıyor:
     * <dialog>'un backdrop'u ayrı bir düğüm değil, tıklama dialog'un kendisine
     * gelir — hedef dialog ise içerik dışına basılmıştır.
     * Klavye yolu ayrıca var: Esc (native) ve kapat butonu.
     */
    const backdropTikla = (olay: MouseEvent) => {
      if (olay.target === dialog) kapat();
    };
    dialog.addEventListener("click", backdropTikla);
    return () => dialog.removeEventListener("click", backdropTikla);
  }, [kapat]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={baslik}
      onClose={kapat}
      className={sinif(
        "sheet-giris fixed inset-x-0 bottom-0 top-auto m-0 w-full text-[var(--label)]",
        "rounded-t-ios-xl bg-[var(--bg-grouped)] backdrop:bg-black/40",
        boy === "yarim" ? "h-[50svh]" : "h-[92svh]",
        "md:inset-0 md:m-auto md:h-auto md:max-h-[80svh] md:w-[520px] md:rounded-ios-lg",
      )}
    >
      <div className="flex h-full flex-col">
        {/* shrink-0 yeter: başlık kaydırma kabının dışında, sticky işe yaramaz */}
        <div className="glass-medium shrink-0 rounded-t-ios-xl md:rounded-t-ios-lg">
          {/* Grabber — Apple Figma: 58×4, yalnızca mobil sheet'te */}
          <div aria-hidden className="flex justify-center pt-1.5 md:hidden">
            <span className="h-1 w-[58px] rounded-full bg-[var(--fill-2)]" />
          </div>

          <div className="flex min-h-11 items-center gap-2 px-4 py-2">
            <h2 className="min-w-0 flex-1 truncate text-headline text-[var(--label-vib)]">
              {baslik}
            </h2>
            <button
              type="button"
              onClick={kapat}
              aria-label="Kapat"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--fill-3)] text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)] hover:text-[var(--label)]"
            >
              <Ikon ad="cross" boy={14} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-2">
          {children}
        </div>
      </div>
    </dialog>
  );
}
