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
 *
 * 🔴 MATERYAL `glass` + `glass-medium` (17 Ağu 2026). HIG'in kuralı "büyük
 * yüzey kalın okunur": sheet ekranın yarısını kaplıyor, bir bildirim çipiyle
 * aynı incelikte olamaz. `glass` zemini, konturu, rim ışığını ve gölgeyi
 * getiriyor; `glass-medium` yalnızca zemin+bulanıklığı Apple'ın Frost 16
 * değerine (blur 40) yükseltiyor. Doküman zaten "sheet = Frost 16" diyordu,
 * kod tek başına `glass` (Frost 6, blur 24) yazıyordu.
 */

/**
 * Kaydırma göstergesi durduktan kaç ms sonra sönsün (kullanıcı kararı: 2 sn).
 * iOS'un kendi davranışı da bu: gösterge kaydırırken var, bırakınca kayboluyor.
 */
const GOSTERGE_MS = 2000;

/**
 * Yön kararı verilmeden önce gereken en küçük hareket — HIG'in histerezisi.
 * Bunun altındaki oynamalar dokunmanın kendi titremesidir, jest değil.
 */
const ESIK = 10;

/** Sheet ekrandan çıktıktan sonra bırakılan pay; hareketin sonu görünmesin. */
const CIKIS_PAYI = 16;

/**
 * Sürüklemenin kapanışa dönmesi için gereken oran — sheet yüksekliğinin yarısı.
 * Karar bırakma noktasına değil, hızın İZDÜŞÜMÜNE bakılarak veriliyor
 * (`lib/yay.ts › izdusum`), yani kısa ama hızlı bir fiske de kapatır.
 */
const KAPANIS_ORANI = 0.5;

/** Perdenin sürükleme başlangıcındaki opaklığı. */
const PERDE_TAM = 0.4;

/** Hız ölçümünde kullanılan pencere (ms) — daha uzunu ivmelenmeyi yutuyor. */
const HIZ_PENCERESI = 100;

/** Mobil "havada duran kart" düzeni — Tailwind `md` kırılımının aynadaki hâli. */
const MOBIL = "(max-width: 767px)";

/** Öğenin EKRANDAKİ dikey ötelemesi — hedef değeri değil, o anki değeri. */
function anlikY(el: HTMLElement): number {
  const d = getComputedStyle(el).transform;
  if (d === "none") return 0;
  return new DOMMatrixReadOnly(d).m42;
}

export function Sheet({ acik, kapat, baslik, boy = "tam", children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const govdeRef = useRef<HTMLDivElement>(null);
  const gostergeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Çalışan yayın iptali. Yeni bir dokunuş geldiğinde ÇAĞRILIR — hareket
     bitmesini beklemez, kullanıcı hareketin ortasında yönü çevirebilir. */
  const yayIptalRef = useRef<(() => void) | null>(null);

  /* Sürükleme durumu ref'te, state'te DEĞİL: her `pointermove`da render
     tetiklemek jestin en kritik anında ana thread'e React işi bindirirdi.
     Ekrandaki değer doğrudan DOM'a yazılıyor. */
  const surukleRef = useRef<{
    isaretci: number;
    baslangicY: number;
    /* Tutulduğu ANDAKİ öteleme — sıfır olmak zorunda değil. Giriş animasyonunun
       ortasında yakalanan sheet buradan devam eder (kesilebilirlik). */
    ofset: number;
    karar: boolean;
    /* Son örnekler: hız bırakma anındaki eğimden okunuyor, tek noktadan değil. */
    gecmis: { y: number; t: number }[];
  } | null>(null);

  /* Kapanış hareketi başladı mı — ikinci bir Esc ya da ikinci bir tıklama
     ikinci bir yay başlatmasın. */
  const kapaniyorRef = useRef(false);

  /* `kapat` prop'u her render'da yeni bir kimlik olabiliyor; jest işleyicileri
     ref üzerinden okusun ki dinleyiciler boşuna sökülüp takılmasın. */
  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;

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
      yayIptalRef.current?.();
    },
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (acik && !dialog.open) {
      /* 🔴 Açılışta öteleme SIFIRLANIR. Sheet kapanışta ekranın altına
         sürülüyor ve o değer inline stilde kalıyor; monte kalan bir sheet
         (ör. ayarlardaki avatar seçici) sıfırlanmadan yeniden açılsaydı
         ekranın dışında, görünmez biçimde açılırdı. */
      kapaniyorRef.current = false;
      yayIptalRef.current?.();
      yayIptalRef.current = null;
      dialog.style.transform = "";
      dialog.style.setProperty("--perde", `${PERDE_TAM}`);
      dialog.showModal();
    } else if (!acik && dialog.open) dialog.close();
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

  /** Ekrana yaz: öteleme + perdenin sürüklemeyle sönmesi. Tek yerden. */
  const yaz = (dialog: HTMLDialogElement, y: number, tamYol: number) => {
    dialog.style.transform = `translate3d(0, ${y}px, 0)`;
    /* Perde jestle birlikte SÜREKLİ sönüyor: geri bildirim yalnızca sonda
       değil hareketin her karesinde. Kullanıcı yarıya kadar çekip vazgeçerse
       perde de geri koyulaşıyor — ne kadar yaklaştığı görünüyor. */
    const oran = tamYol > 0 ? Math.min(1, Math.max(0, y / tamYol)) : 0;
    dialog.style.setProperty("--perde", `${PERDE_TAM * (1 - oran)}`);
  };

  /*
   * ── Kapanış hareketi ────────────────────────────────────────────────
   *
   * 🔴 GİRİŞ VE ÇIKIŞ AYNI YOLDAN. Sheet aşağıdan yukarı kayarak geliyordu ama
   * kapanırken bir karede yok oluyordu (`dialog.close()` anında `display:none`
   * uyguluyor). WWDC'nin kuralı: bir şey nereden geldiyse oraya döner; yoksa
   * kullanıcı onu nereye koyduğunu öğrenemiyor ve geri getirmenin yolunu
   * aramıyor.
   *
   * Hareket bir YAY, sabit süreli bir eğri değil — çünkü aynı kod yolu hem
   * "kapat düğmesine basıldı" (hız 0) hem "aşağı fırlatıldı" (hız parmaktan
   * geliyor) durumunu çözüyor. Tek yol olması iki kapanışın aynı hissi
   * vermesini garanti ediyor.
   */
  const kapanisiBaslat = (hiz = 0) => {
    const dialog = dialogRef.current;
    if (!dialog || kapaniyorRef.current) return;
    kapaniyorRef.current = true;

    if (hareketKisitli()) {
      kapatRef.current();
      return;
    }

    const suanY = anlikY(dialog);
    /* Dinlenme konumu = ekrandaki üst kenar − o anki öteleme. Hedef, o kenarın
       görünen alanın altına inmesi. */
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

  /* Dinleyiciler bir kez kuruluyor ama `kapanisiBaslat` her render'da yeni bir
     kimlik; bağımlılığa yazmak onları her render'da söküp taktırırdı, yazmamak
     bayat closure bırakırdı. Ref üçüncü yol: kimlik sabit, gövde güncel.
     `kapatRef` ile aynı desen. */
  const kapanisRef = useRef(kapanisiBaslat);
  kapanisRef.current = kapanisiBaslat;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    /*
     * Backdrop'a tıklayınca kapat. Native `click` dinleyicisi kullanılıyor:
     * <dialog>'un backdrop'u ayrı bir düğüm değil, tıklama dialog'un kendisine
     * gelir — hedef dialog ise içerik dışına basılmıştır.
     * Klavye yolu ayrıca var: Esc (aşağıdaki `cancel`) ve kapat butonu.
     */
    const backdropTikla = (olay: MouseEvent) => {
      if (olay.target === dialog) kapanisRef.current();
    };

    /*
     * 🔴 Esc TARAYICIDAN DEVRALINIYOR. Varsayılan davranış dialog'u o karede
     * kapatıyor, yani çıkış hareketi hiç oynamıyordu. `preventDefault` ile
     * kapanış bize geçiyor; sheet aşağı kayıyor ve yay oturunca `kapat()`
     * çağrılıyor. Klavye kullanıcısı fare kullanıcısıyla aynı yolu görüyor.
     */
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

  /* ── Sürükleyip kapatma ──────────────────────────────────────────────
   *
   * Grabber bugüne kadar bir SÖZDÜ: iOS'ta o çubuk "beni aşağı çek" demek,
   * burada yalnızca çiziliydi. Jest eklenince söz tutuluyor.
   *
   * 🔴 YALNIZCA BAŞLIK BÖLGESİNDEN. Gövde kaydırılabilir; aynı parmak hareketi
   * orada hem listeyi kaydırmak hem sheet'i kapatmak anlamına gelebilir ve
   * ayrımı yapmak kaydırma konumunu jestle senkronlamayı gerektirir. Başlık
   * bloğu kaydırılmıyor, yani belirsizlik hiç doğmuyor. Grabber da zaten orada.
   *
   * 🔴 YALNIZCA MOBİL DÜZENDE. Masaüstünde sheet ekranın ortasında duran bir
   * modal; onu aşağı sürüklemek geldiği yere değil rastgele bir yere iter.
   */
  const tutuldu = (olay: ReactPointerEvent<HTMLDivElement>) => {
    const dialog = dialogRef.current;
    if (!dialog || kapaniyorRef.current) return;
    /* Kapat düğmesi de bu bölgede: onun üstündeki basış jest değil tıklamadır. */
    if ((olay.target as HTMLElement).closest("button")) return;
    if (!window.matchMedia(MOBIL).matches) return;

    /* 🔴 Giriş animasyonu İPTAL EDİLİYOR, bitmesi beklenmiyor. Kullanıcı sheet
       hâlâ yukarı kayarken onu yakalayabilmeli; CSS animasyonu çalışırken
       inline transform yazmak işe yaramaz (animasyon inline stili ezer).
       Yakalanan değer EKRANDAN okunuyor, hedeften değil. */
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
    /* Pencere dışındaki örnekler atılıyor; dizi büyümüyor. `?.` yalnızca
       `noUncheckedIndexedAccess` için — döngü koşulu diziyi ikinin altına
       düşürmüyor, yani eleman her zaman var. */
    while (s.gecmis.length > 2 && olay.timeStamp - (s.gecmis[0]?.t ?? 0) > HIZ_PENCERESI) {
      s.gecmis.shift();
    }

    if (!s.karar) {
      if (Math.abs(dy) < ESIK) return;
      s.karar = true;
    }

    const ham = s.ofset + dy;
    /* Yukarı çekiş SINIRDA: sheet zaten en üstte, daha yukarısı yok. Sert
       durdurmak yerine giderek artan direnç — "duyarlı, ama burası son". */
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

    /* Hız son örneklerin EĞİMİNDEN: tek noktadan okumak bırakma anındaki
       titremeyi hız sanıyor. */
    const ilk = s.gecmis[0];
    const son = s.gecmis.at(-1);
    /* İkisi de her zaman dolu (dizi `tutuldu`da bir örnekle kuruluyor); dallanma
       `noUncheckedIndexedAccess` içindir. Ölçüm alınamazsa hız 0 — jest konum
       eşiğiyle değerlendirilir, yanlış bir fırlatmaya dönüşmez. */
    const sure = ilk && son ? son.t - ilk.t : 0;
    const hiz = ilk && son && sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;

    const suanY = anlikY(dialog);
    /* 🔴 Karar bırakma noktasına değil, momentumun GÖTÜRECEĞİ noktaya bakıyor.
       Kısa ama sert bir fiske de kapatır; yavaşça yarıya çekip bırakmak geri
       döner. Küçük girdi, büyük çıktı. */
    const varis = suanY + izdusum(hiz);

    if (varis > dialog.offsetHeight * KAPANIS_ORANI) {
      /* Hız devri: yay parmağın son hızıyla DEVAM ediyor, sıfırdan başlamıyor.
         Sürükleme ile animasyon arasındaki dikiş burada kayboluyor. */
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
        "sheet-giris sheet-perde hidden flex-col open:flex",
        // Mobil: havada duran kart. Sidebar `left-3` kullanıyor, aynı ritim.
        "fixed inset-x-3 top-auto bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        "m-0 w-auto max-w-none overflow-hidden rounded-ios-xl p-0",
        boy === "yarim" ? "max-h-[62svh]" : "max-h-[86svh]",
        // Materyal: büyük yüzey = kalın cam (Frost 16). Gerekçe dosya başında.
        "glass glass-medium text-[var(--label)]",
        // Masaüstü: ortalanmış modal, yine içerik kadar yüksek
        "md:inset-0 md:m-auto md:h-fit md:max-h-[80svh] md:w-[min(520px,calc(100vw-3rem))] md:rounded-ios-lg",
      )}
    >
      {/* Başlık — kaydırma kabının dışında, bu yüzden shrink-0 yeter.
          Aynı zamanda sürükleme tutamağı: `touch-none` olmadan tarayıcı dikey
          hareketi kendi kaydırmasına kaptırır ve jest hiç başlamaz. */}
      <div
        className="shrink-0 touch-none"
        onPointerDown={tutuldu}
        onPointerMove={surukleniyor}
        onPointerUp={birakildi}
        onPointerCancel={birakildi}
      >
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
            onClick={() => kapanisiBaslat()}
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
