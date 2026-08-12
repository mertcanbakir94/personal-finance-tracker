"use client";

import type { AnimationEventHandler, CSSProperties } from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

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
      role={ton === "hata" ? "alert" : "status"}
      aria-live={ton === "hata" ? "assertive" : "polite"}
      onClick={kapat}
      style={style}
      onAnimationEnd={onAnimationEnd}
      className={sinif(
        "glass pointer-events-auto flex min-h-16 w-full select-none items-center gap-2.5 p-3.5 text-left",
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
        {aciklama && (
          <span className="block truncate text-subhead text-[var(--label-2)]">{aciklama}</span>
        )}
      </span>
    </output>
  );
}
