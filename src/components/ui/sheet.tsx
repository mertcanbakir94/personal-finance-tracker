"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Ikon } from "@/components/ikon";
import { kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";

interface SheetProps {
  acik: boolean;
  kapat: () => void;
  baslik: string;
  /**
   * Yüksekliğin ÜST SINIRI — sabit yükseklik değil. Sheet her zaman içeriği
   * kadar yüksektir; tavanı aşınca içerik kaydırılır.
   */
  boy?: "yarim" | "tam";
  children: ReactNode;
}

/**
 * Modal sheet — native <dialog>.
 *
 * `showModal()` odak tuzağını, Esc ile kapanmayı ve arka planın inert olmasını
 * tarayıcıdan getirir; elle kurulan focus trap'ler bunların hepsini kaçırır.
 *
 * 🔴 Native <dialog>'un üç UA kuralı ezilmek ZORUNDA, yoksa sessizce bozuluyor:
 *   1. `max-width: calc(100% - 6px - 2em)` → sağda 38px'lik bir boşluk bırakır.
 *      `max-w-none` olmadan sheet ekranın sağına yetişemez.
 *   2. `padding: 1em` ve `border: 2px groove` → `p-0`, kenarlığı `glass` yazıyor.
 *   3. `dialog:not([open]) { display: none }` → üstüne `flex` yazılırsa kapalı
 *      dialog görünür kalır. Bu yüzden `hidden open:flex`.
 *
 * 🔴 Sabit yükseklik YOK. Önceki sürüm `h-[92svh]` taşıyordu; üç satırlık seçim
 * listesi ekranın tamamını kaplayıp altında kocaman bir boşluk bırakıyordu.
 * Şimdi dialog'un kendisi flex kolon: başlık `shrink-0`, gövde `min-h-0
 * overflow-y-auto`, yükseklik içerikten geliyor.
 *
 * Mobilde **havada duran kart**: sidebar'la aynı 12px kenar boşluğu, dört köşesi
 * de yuvarlak, Liquid Glass. Kenara yapışan bottom sheet değil — iOS 26'nın
 * yüzen yüzey dili tab bar'da da, sidebar'da da, burada da aynı.
 * Masaüstünde ortalanmış modal.
 */
/**
 * Kaydırma göstergesi durduktan kaç ms sonra sönsün (kullanıcı kararı: 2 sn).
 * iOS'un kendi davranışı da bu: gösterge kaydırırken var, bırakınca kayboluyor.
 */
const GOSTERGE_MS = 2000;

export function Sheet({ acik, kapat, baslik, boy = "tam", children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const govdeRef = useRef<HTMLDivElement>(null);
  const gostergeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /*
   * 🔴 KAYDIRMA ÇUBUĞU YALNIZCA KAYDIRIRKEN GÖRÜNÜR (kullanıcı kararı 11 Ağu
   * 2026: *"Scroll barı slot yap ve 2 saniye sonra otomatik kaybolsun."*).
   * Eskiden sürekli duruyordu: sheet'in sağ kenarına yapışık uzun gri bir
   * çubuk, içeriğin parçası gibi okunuyordu.
   *
   * Öznitelik CSS'i sürüyor (`globals.css › .kaydirma-gostergesi`), React
   * state'i değil: her kaydırma karesinde render tetiklemek bu kadar sık olan
   * bir olayda gereksiz iş. Sheet kapanınca unmount oluyor
   * (`layout/aksiyon-sheet.tsx`), yine de zamanlayıcı cleanup'ta siliniyor —
   * sönmeden kapanan bir sheet arkada boşa çalışan bir timeout bırakmasın.
   */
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
    },
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (acik && !dialog.open) dialog.showModal();
    else if (!acik && dialog.open) dialog.close();
  }, [acik]);

  /*
   * Arka plan kaymasın (kullanıcı kararı 10 Ağu 2026).
   *
   * 🔴 `showModal()` bunu KENDİ BAŞINA yapmıyor: arka planı inert yapıyor, odağı
   * tuzağa alıyor, ama kök kaydırma serbest kalıyor — ölçüldü, sheet açıkken
   * `window.scrollY` 747'den 1047'ye gitti. Kilit `lib/kaydirma-kilidi.ts`'te ve
   * sayaçlı; sheet'in içindeki takvim/menü katmanları da aynı sayaca giriyor.
   */
  useEffect(() => {
    if (!acik) return;
    return kaydirmayiKilitle();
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
      /*
       * 🔴 Yalnızca KULLANICI kapatınca haber ver (Esc, backdrop). `acik` false
       * olduğu için programatik `close()` çağrıldığında da bu olay tetikleniyor;
       * korumasız bırakılınca bir sheet'ten diğerine geçiş kırılıyordu: "Ekle"
       * listesinden kategori seçilince liste kapanıyor, onun `close` olayı yeni
       * set edilen hedefi null'a çekiyor ve hedef sheet hiç açılmıyordu.
       */
      onClose={() => {
        if (acik) kapat();
      }}
      className={sinif(
        // UA `display:none`'ı korumak için: kapalıyken hidden, açıkken flex
        "sheet-giris hidden flex-col open:flex",
        // Mobil: havada duran kart. Sidebar `left-3` kullanıyor, aynı ritim.
        "fixed inset-x-3 top-auto bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        "m-0 w-auto max-w-none overflow-hidden rounded-ios-xl p-0",
        boy === "yarim" ? "max-h-[62svh]" : "max-h-[86svh]",
        "glass text-[var(--label)] backdrop:bg-black/40",
        // Masaüstü: ortalanmış modal, yine içerik kadar yüksek
        "md:inset-0 md:m-auto md:h-fit md:max-h-[80svh] md:w-[min(520px,calc(100vw-3rem))] md:rounded-ios-lg",
      )}
    >
      {/* Başlık — kaydırma kabının dışında, bu yüzden shrink-0 yeter */}
      <div className="shrink-0">
        {/* Grabber — Apple Figma: 58×4, yalnızca mobil sheet'te */}
        <div aria-hidden className="flex justify-center pt-1.5 md:hidden">
          <span className="h-1 w-[58px] rounded-full bg-[var(--fill-2)]" />
        </div>

        {/*
          🔴 BAŞLIK SOLDAN 28px — satır İKONLARIYLA aynı hizada (kullanıcı
          kararı 11 Ağu 2026: *"Ana ve altbaşlıkları ikonların hizasına getir
          düzen için."*). Hesap: gövde `pl-3` (12) + liste satırının `px-4`ü
          (16) = 28. Aynı sayı diğer sheet'lerde de tutuyor — `form/adim.tsx`
          kartı `p-4` taşıyor, yani onun rozeti de 28'de başlıyor. Eskiden
          başlık 12'de, bölüm başlıkları 16'da, ikonlar 28'deydi: üç ayrı sol
          kenar.

          Sağ dolgu 12'de KALDI (`pr-3`): Kapat butonu kartların sağ kenarıyla
          hizalı duruyor, onu da 28'e itmek o hizayı bozardı.
        */}
        <div className="flex min-h-11 items-center gap-2 py-2 pl-7 pr-3">
          <h2 className="min-w-0 flex-1 truncate text-headline text-[var(--label-vib)]">
            {baslik}
          </h2>
          <button
            type="button"
            onClick={kapat}
            aria-label="Kapat"
            /* Görsel daire 32 ama dokunma hedefi `after` ile 44×44: sheet'i
               kapatmanın tek görünür yolu bu buton ve 32×32 HIG eşiğinin
               altındaydı (ölçüldü — `elementFromPoint` isabet testinde hem
               dikey hem yatay başarısız). Desen `ui/arac-ipucu.tsx` ve
               `ui/buton.tsx › BOY.sm` ile aynı. Burada dört yöne birden
               genişletiliyor: butonun sağında ve altında başka kontrol yok,
               solundaki başlık da tıklanabilir değil. */
            className="relative grid size-8 shrink-0 place-items-center rounded-full bg-[var(--fill-3)] text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] after:absolute after:-inset-1.5 after:content-[''] hover:bg-[var(--hover-guclu)] hover:text-[var(--label)]"
          >
            <Ikon ad="cross" boy={14} />
          </button>
        </div>
      </div>

      {/*
        İç kenar boşluğu 12px — kullanıcı kararı: modal 12. Dolgu SİMETRİK.

        ⚠️ Sağ dolguyu 6'ya indirip kalan 6'yı kaydırma yuvasından beklemek
        DENENDİ ve yanlıştı: bu platformda çubuk **overlay** (ölçüldü —
        `offsetWidth - clientWidth = 0`), yani yuva hiç yer kaplamıyor ve sağ
        kenar 6px'e düşüyordu. `scrollbar-gutter: stable` yine duruyor
        (`globals.css`) ama işi başka: klasik çubuklu platformlarda (Windows,
        macOS "Always") içerik uzayıp çubuk belirdiğinde kartların yana
        zıplamasını engelliyor. Orada içeriğin sağı 18'e düşüyor, ama o 6px'i
        çubuğun kendisi dolduruyor.
      */}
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
