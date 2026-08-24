"use client";

import {
  type AnimationEventHandler,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useRef,
} from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";
import { hareketKisitli, izdusum, lastik, YAY_SHEET, yayla } from "@/lib/yay";

/**
 * Bildirim — tamamlanan bir eylemin geçici onayı.
 *
 * Kaynak tasarım: Apple "iOS and iPadOS 27" kiti, *Notifications ›
 * Notification - Collapsed › Stack=1* (`0:11292`). Anatomi birebir alındı:
 * 14px dolgu, 10px boşluk, 64px asgari yükseklik, 15px başlık (SF Pro Semibold,
 * −0,23pt) + 15px gövde, önde kare ikon yuvası.
 *
 * 🔴 SİSTEM BİLDİRİMİ DEĞİL, UYGULAMA İÇİ ONAY.
 *
 * HIG *Notifications* açıkça şunu söylüyor: **"Your app's notifications don't
 * appear when your app is in the front"** — uygulama öndeyken sistem bildirimi
 * gösterilmez, bilgi "discoverable but not distracting" bir biçimde sunulur.
 * Bu bileşen tam olarak o boşluğu dolduruyor: görünüşü Apple'ın banner'ı,
 * kaynağı ise kullanıcının az önce yaptığı eylem.
 *
 * 🔴 HATA MESAJI BURAYA GİRMEZ — HIG: **"Use an alert — not a notification —
 * to display an error message."**
 *
 * Bu yüzden bloklayan form hataları (geçersiz adet, boş fiyat) satır içinde,
 * alanın yanında kalıyor; `hata` tonu yalnızca **eylem tamamlanamadı** haberi
 * için var (ör. "Kayıt silinemedi"), yani kullanıcının düzeltmesi gereken bir
 * girdi değil, sistemin bildirdiği bir sonuç.
 *
 * 🔴 İKON YUVASI PROJENİN TON DİLİNDE, uygulama ikonu değil. HIG: **"Avoid
 * including your app name or icon"** — zaten uygulamanın içindeyiz, ikon hangi
 * uygulama olduğunu değil sonucun ne olduğunu söylüyor. Renk şeması `Rozet` ile
 * aynı: ham sistem renginin %15 tint'i + aksiyon ailesinden metin rengi. Ham
 * rengin üstüne beyaz glif konsaydı 2,28:1'de kalırdı (ölçüldü); tint +
 * `-metin` ikilisi 5,40:1 / 4,99:1 veriyor ve WCAG 1.4.11'i geçiyor.
 *
 * 🔴 ANLAMI METİN TAŞIYOR, RENK DEĞİL (WCAG 1.4.1). Başlık sonucu yazıyor;
 * renk ve glif yalnızca destek. Ekran okuyucu için `role` da tona bağlı:
 * `hata` → `alert` (kesintili), diğerleri → `status` (kibar).
 */

export type BildirimTonu = "basari" | "hata" | "uyari" | "bilgi";

interface TonTanimi {
  ikon: IkonAdi;
  /** Yuva zemini + glif rengi — `Rozet` ile aynı tint kuralı. */
  yuva: string;
  /** Ekran okuyucuya tonun ne olduğunu söyleyen görünmez ön ek. */
  sesli: string;
}

const TON: Record<BildirimTonu, TonTanimi> = {
  basari: {
    ikon: "check",
    yuva: "bg-[color-mix(in_srgb,var(--green)_15%,transparent)] text-[var(--green-metin)]",
    sesli: "Başarılı:",
  },
  hata: {
    ikon: "circle-xmark",
    yuva: "bg-[color-mix(in_srgb,var(--red)_15%,transparent)] text-[var(--red-metin)]",
    sesli: "Hata:",
  },
  uyari: {
    ikon: "triangle-warning",
    yuva: "bg-[color-mix(in_srgb,var(--orange)_15%,transparent)] text-[var(--orange-metin)]",
    sesli: "Uyarı:",
  },
  bilgi: {
    ikon: "info",
    yuva: "bg-[var(--fill-3)] text-[var(--label-2)]",
    sesli: "Bilgi:",
  },
};

export interface BildirimProps {
  ton?: BildirimTonu;
  /** Tek satır, sonucu SÖYLEYEN cümle — "Yatırım eklendi". Sonda nokta yok. */
  baslik: string;
  /** İsteğe bağlı ikinci satır: hangi kayıt, ne kadar. Kısa tutulur. */
  aciklama?: string;
  /** Kapatma — yüzeyin tamamına bağlı, ayrı bir düğme yok. */
  kapat?: () => void;
  className?: string;
  /**
   * 🔴 GİRİŞ ANİMASYONU BU ELEMANIN ÜSTÜNDE ÇALIŞMAK ZORUNDA — bu yüzden
   * `style` ve `onAnimationEnd` dışarıdan geçiyor.
   *
   * Önce animasyon bir sarmalayıcı `div`deydi ve **cam efekti hiç
   * çalışmıyordu** (kullanıcı bildirdi, 12 Ağu 2026). Sebep: `transform` alan
   * eleman kendi *backdrop root*'unu kuruyor; `backdrop-filter` o noktadan
   * sonra sayfayı değil sarmalayıcının kendi (boş) içeriğini örnekliyor.
   * `translate3d(0,0,0)` gibi birim dönüşüm bile bunu tetikliyor ve
   * `animation-fill-mode: both` son kareyi kalıcı tuttuğu için efekt animasyon
   * bittikten sonra da geri gelmiyordu.
   *
   * Elemanın KENDİ dönüşümü kendi backdrop'unu bozmuyor; ikisi tek elemanda
   * birleşince cam yeniden arkasındaki sayfayı örneklemeye başlıyor.
   */
  style?: CSSProperties;
  onAnimationEnd?: AnimationEventHandler<HTMLElement>;
}

/** Yön kararı öncesi histerezis — HIG'in ~10px eşiği. */
const ESIK = 10;

/** Kart ekrandan çıktıktan sonra bırakılan pay. */
const CIKIS_PAYI = 16;

/** Kapanışa dönmek için gereken oran — kart yüksekliğinin yarısı. */
const KAPANIS_ORANI = 0.5;

/** Hız ölçüm penceresi (ms). */
const HIZ_PENCERESI = 100;

/**
 * İzdüşümün yavaşlama katsayısı — sheet'in 0,998'i DEĞİL.
 *
 * 🔴 Ölçüldü (17 Ağu 2026): 0,998 hızı 499 katına çıkarıyor ve bu, bir sayfa
 * kaydırmasının ölçeğine göre ayarlanmış bir sayı. 70px'lik bir kartta aynı
 * katsayı 20px'lik yavaş bir itişi bile (125 px/sn → 62px izdüşüm) kapanış
 * eşiğinin ötesine taşıyordu; kullanıcı kartı hafifçe iteklediğinde bildirim
 * uçuyordu.
 *
 * 0,99 çarpanı 99'a indiriyor: aynı yavaş itiş 12px'e düşüp geri oturuyor,
 * gerçek bir fiske (≈1900 px/sn → 185px) hâlâ rahatça kapatıyor. Katsayı
 * jestin ölçeğine göre seçilir — sheet ekran boyunda, bu kart bir çipin
 * biraz üstünde.
 */
const YAVASLAMA = 0.99;

/** Giriş hareketlerinin adları — sürüklerken iptal edilecek olanlar. */
const GIRIS_ANIMASYONLARI = new Set(["bildirim-in", "bildirim-belir"]);

/** Ömür sayacı — sürükleme boyunca duraklatılır, bırakılınca sürer. */
const OMUR_ANIMASYONU = new Set(["bildirim-omur"]);

/** Öğenin EKRANDAKİ dikey ötelemesi — hedef değeri değil, o anki değeri. */
function anlikY(el: HTMLElement): number {
  const d = getComputedStyle(el).transform;
  if (d === "none") return 0;
  return new DOMMatrixReadOnly(d).m42;
}

/**
 * Öğenin CSS animasyonlarını ada göre süz.
 *
 * `instanceof CSSAnimation`, `"animationName" in h` kontrolünden iyi: ikincisi
 * TypeScript'te adı `unknown` bırakıyor, ayrıca `element.animate()` ile kurulan
 * script animasyonlarını da yanlışlıkla kapsayabilir — burada aranan şey
 * yalnızca stil sayfasından gelen adlandırılmış animasyonlar.
 */
function animasyonlar(el: HTMLElement, adlar: ReadonlySet<string>): CSSAnimation[] {
  return el
    .getAnimations()
    .filter((h): h is CSSAnimation => h instanceof CSSAnimation && adlar.has(h.animationName));
}

export function Bildirim({
  ton = "basari",
  baslik,
  aciklama,
  kapat,
  className,
  style,
  onAnimationEnd,
}: BildirimProps) {
  const t = TON[ton];
  const kartRef = useRef<HTMLOutputElement>(null);
  const yayIptalRef = useRef<(() => void) | null>(null);
  const kapaniyorRef = useRef(false);
  /* Sürükleme gerçekleştiyse bırakıştan sonra gelen `click` yutulur — yoksa
     kullanıcı kartı geri bıraktığı hâlde kart kapanırdı. */
  const suruklendiRef = useRef(false);
  const surukleRef = useRef<{
    isaretci: number;
    baslangicY: number;
    ofset: number;
    karar: boolean;
    gecmis: { y: number; t: number }[];
  } | null>(null);

  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;

  /* Ekrana yaz: öteleme + yukarı çıktıkça sönen opaklık. Geri bildirim
     hareketin sonunda değil HER KARESİNDE — kullanıcı ne kadar yaklaştığını
     görüyor, yarıda vazgeçerse kart geri koyulaşıyor. */
  const yaz = (kart: HTMLElement, y: number, tamYol: number) => {
    kart.style.transform = `translate3d(0, ${y}px, 0)`;
    const oran = tamYol > 0 ? Math.min(1, Math.abs(y) / tamYol) : 0;
    kart.style.opacity = `${1 - oran}`;
  };

  /* Ömür sayacını duraklat/sürdür. Kart parmağın altındayken kendiliğinden
     kaybolamaz: CSS zaten `:hover` ve `:focus-within` için duraklatıyor
     (WCAG 2.2.1) ama dokunmatikte hover yok — jest kendi duraklatmasını
     getirmek zorunda. */
  const omur = (kart: HTMLElement, calissin: boolean) => {
    for (const h of animasyonlar(kart, OMUR_ANIMASYONU)) {
      if (calissin) h.play();
      else h.pause();
    }
  };

  const kapanisiBaslat = (hiz = 0) => {
    const kart = kartRef.current;
    if (!kart || kapaniyorRef.current) return;
    kapaniyorRef.current = true;

    if (hareketKisitli()) {
      kapatRef.current?.();
      return;
    }
    const suanY = anlikY(kart);
    /* Hedef: kartın alt kenarı görünen alanın üstüne çıksın. Geldiği yerden
       (yukarıdan) gidiyor — giriş ve çıkış aynı yol. */
    const dinlenmeAlt = kart.getBoundingClientRect().bottom - suanY;
    const hedef = -(dinlenmeAlt + CIKIS_PAYI);

    yayIptalRef.current?.();
    yayIptalRef.current = yayla(
      suanY,
      hedef,
      (y) => yaz(kart, y, Math.abs(hedef)),
      { ...YAY_SHEET, hiz },
      () => kapatRef.current?.(),
    );
  };

  /* ── Yukarı kaydırıp kapatma ────────────────────────────────────────
   *
   * Bu bileşenin "ayrı X düğmesi yok" gerekçesi (yukarıdaki yorum) zaten
   * Apple'ın banner davranışına dayanıyordu: *"kendiliğinden gider, dokununca
   * açılır, YUKARI KAYDIRINCA KAPANIR"*. İlk ikisi vardı, üçüncüsü yoktu —
   * yani gerekçe uygulanmamış bir davranışa yaslanıyordu.
   *
   * Fizik sheet'le aynı (`lib/yay.ts`): 1:1 takip, ters yönde rubber-band,
   * bırakışta momentum izdüşümü, yaya hız devri, her an kesilebilirlik.
   */
  const tutuldu = (olay: ReactPointerEvent<HTMLElement>) => {
    const kart = kartRef.current;
    if (!kart || kapaniyorRef.current || !kapat) return;

    /* 🔴 Giriş animasyonu İPTAL, ömür sayacı DURAKLAT. İkisi aynı elemanda
       ama işleri farklı: biri hareket, diğeri zamanlayıcı. Hepsini birden
       iptal etmek kartı ölümsüz yapardı; hiçbirine dokunmamak ise inline
       transform'un çalışmamasına yol açardı — animasyon inline stili ezer. */
    const ofset = anlikY(kart);
    for (const h of animasyonlar(kart, GIRIS_ANIMASYONLARI)) h.cancel();
    omur(kart, false);
    yayIptalRef.current?.();
    yayIptalRef.current = null;
    kart.style.transform = `translate3d(0, ${ofset}px, 0)`;

    olay.currentTarget.setPointerCapture(olay.pointerId);
    suruklendiRef.current = false;
    surukleRef.current = {
      isaretci: olay.pointerId,
      baslangicY: olay.clientY,
      ofset,
      karar: false,
      gecmis: [{ y: olay.clientY, t: olay.timeStamp }],
    };
  };

  const surukleniyor = (olay: ReactPointerEvent<HTMLElement>) => {
    const s = surukleRef.current;
    const kart = kartRef.current;
    if (!s || !kart || olay.pointerId !== s.isaretci) return;

    const dy = olay.clientY - s.baslangicY;
    s.gecmis.push({ y: olay.clientY, t: olay.timeStamp });
    while (s.gecmis.length > 2 && olay.timeStamp - (s.gecmis[0]?.t ?? 0) > HIZ_PENCERESI) {
      s.gecmis.shift();
    }

    if (!s.karar) {
      if (Math.abs(dy) < ESIK) return;
      s.karar = true;
      suruklendiRef.current = true;
    }

    const ham = s.ofset + dy;
    /* Aşağı çekiş SINIRDA: kart zaten en üstte duruyor, aşağısı yok. Sert
       durdurmak yerine artan direnç. */
    const y = ham <= 0 ? ham : lastik(ham, kart.offsetHeight);
    yaz(kart, y, window.innerHeight);
  };

  const birakildi = (olay: ReactPointerEvent<HTMLElement>) => {
    const s = surukleRef.current;
    const kart = kartRef.current;
    if (!s || !kart || olay.pointerId !== s.isaretci) return;
    surukleRef.current = null;
    if (olay.currentTarget.hasPointerCapture(olay.pointerId)) {
      olay.currentTarget.releasePointerCapture(olay.pointerId);
    }
    if (!s.karar) {
      omur(kart, true);
      return;
    }

    const ilk = s.gecmis[0];
    const son = s.gecmis.at(-1);
    const sure = ilk && son ? son.t - ilk.t : 0;
    const hiz = ilk && son && sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;

    const suanY = anlikY(kart);
    /* Karar bırakma noktasına değil momentumun GÖTÜRECEĞİ noktaya bakıyor:
       kısa ama sert bir fiske de kapatır. */
    const varis = suanY + izdusum(hiz, YAVASLAMA);

    if (varis < -kart.offsetHeight * KAPANIS_ORANI) {
      kapanisiBaslat(hiz);
      return;
    }

    omur(kart, true);
    if (hareketKisitli()) {
      yaz(kart, 0, window.innerHeight);
      return;
    }
    yayIptalRef.current?.();
    yayIptalRef.current = yayla(suanY, 0, (y) => yaz(kart, y, window.innerHeight), {
      ...YAY_SHEET,
      hiz,
    });
  };

  return (
    /*
     * 🔴 TÜMÜ TIKLANABİLİR, AYRI "X" DÜĞMESİ YOK. Apple'ın banner'ında da kapat
     * düğmesi yok: banner kendiliğinden gider, dokununca açılır, yukarı
     * kaydırınca kapanır. 64px'lik bir yüzeye 44px'lik ikinci bir hedef koymak
     * hem tasarımı hem dokunma alanını bölerdi.
     *
     * `button` DEĞİL canlı bölge: duyuruyu düğme semantiğiyle sarmak ekran
     * okuyucuda mesajı "buton" diye okutuyor ve kartı sekme sırasına sokardı —
     * her onaydan sonra beklenmedik bir durak. Kapatmanın klavye yolu belge
     * seviyesinde Esc (`layout/bildirimler.tsx`); lint kuralı o dinleyiciyi
     * göremediği için burada bastırılıyor.
     */
    // biome-ignore lint/a11y/useKeyWithClickEvents: klavye yolu belge seviyesinde Esc — kart bilerek odaklanabilir değil (canlı bölge sekme sırasına girmemeli)
    <output
      ref={kartRef}
      role={ton === "hata" ? "alert" : "status"}
      aria-live={ton === "hata" ? "assertive" : "polite"}
      /* Sürüklemeden sonraki tıklamayı yut: kullanıcı kartı geri bıraktığı
         hâlde kapanması, jestin iptal edilemez olduğu anlamına gelirdi. */
      onClick={() => {
        if (suruklendiRef.current) {
          suruklendiRef.current = false;
          return;
        }
        kapat?.();
      }}
      onPointerDown={tutuldu}
      onPointerMove={surukleniyor}
      onPointerUp={birakildi}
      onPointerCancel={birakildi}
      style={style}
      onAnimationEnd={onAnimationEnd}
      className={sinif(
        "glass pointer-events-auto flex min-h-16 w-full select-none items-center gap-2.5 p-3.5 text-left",
        /* `touch-none`: bu kart sayfanın üstünde yüzüyor ve dikey jest,
           altındaki sayfanın kaydırmasıyla yarışıyor. Olmadan tarayıcı
           hareketi kendi kaydırmasına kaptırıyor ve jest hiç başlamıyor. */
        kapat && "touch-none",
        /* Yarıçap FIGMA'NIN DEĞERİ: 24px.
           Bir ara `rounded-ios-xl` (28) kullanıldı çünkü ölçeğimizde 24 yok
           (8/12/18/28) ve komşuya yuvarlamak ölçeği bozmuyordu. Ekranda fazla
           yuvarlak durdu (kullanıcı bildirdi, 12 Ağu 2026): kartımız 70px, yani
           Apple'ın 64'ünden yüksek — aynı yarıçap burada daha baskın okunuyor.
           Kaynak tasarımın sayısı hem daha doğru hem daha sakin. */
        "rounded-[24px]",
        kapat && "cursor-pointer",
        className,
      )}
    >
      <span
        aria-hidden
        className={sinif(
          /* 38px + 10px yarıçap: Apple'ın uygulama ikonu yuvasının oranı
             (≈0,22×kenar). Figma'daki 38,333px'in tam sayıya yuvarlanmışı. */
          "grid size-[38px] shrink-0 place-items-center rounded-[10px]",
          t.yuva,
        )}
      >
        <Ikon ad={t.ikon} boy={20} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-subhead font-[590] text-[var(--label)]">
          <span className="sr-only">{t.sesli} </span>
          {baslik}
        </span>
        {/*
          🔴 AÇIKLAMA İKİ SATIRA SARIYOR, `truncate` DEĞİL (20 Ağu 2026).
          `truncate` (`white-space: nowrap`) cümleyi ilk satırın sonunda
          kesiyordu: 360px'lik yığında ikon ve dolgu düştükten sonra metne
          ~284px kalıyor, yani ~36 karakter. "Hesabın yeni açılmış hâlinde —
          hesap ekleyerek baştan başlayabilirsin." orada "hesap ekl…" diye
          kesiliyor ve bildirimin TEK işi olan "ne oldu, şimdi ne yapayım"
          cevabı yarıda kalıyordu.

          İki satır Apple'ın kendi banner'ıyla aynı: başlık tek satır, gövde
          toplanmış hâlde iki satır, gerisi kırpılır. `line-clamp-2` üst sınırı
          koruyor, yani kart yığında sınırsız büyüyemiyor.

          ⚠️ Başlıktaki `truncate` KALIYOR: başlık zaten kısa olmak zorunda ve
          iki satıra sarması ikon hizasını bozardı.

          Yalnızca metni kısaltmak yetmezdi: uzunluk hesap adına, sayıya ve
          ileride çeviriye göre değişiyor. Sarma sorunu kaynağında çözüyor.
        */}
        {aciklama && (
          <span className="line-clamp-2 block text-subhead text-[var(--label-2)]">{aciklama}</span>
        )}
      </span>
    </output>
  );
}
