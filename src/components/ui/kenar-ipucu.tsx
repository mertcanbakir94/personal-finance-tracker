"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { sinif } from "@/lib/sinif";
import { IPUCU_BOSLUGU, useIpucuDurumu } from "./ipucu-durumu";

/**
 * Okun kare kenarı. 45° döndüğü için dışa taşma ≈ `OK × 0,707`, yani ~7px.
 *
 * Önce 5px'ti: taşma 3,5px'te kalıyor ve çıkıntı gözle seçilmiyordu. Referans
 * popover'da da çıkıntı balonun köşe yarıçapıyla benzer ölçekte.
 */
const OK = 10;

/**
 * Balonun tetikleyicinin sağ kenarından İÇERİ kaydığı miktar.
 *
 * İpucu sidebar'ın üstüne biniyor: pozitif bir boşluk balonu panelin dışına
 * atıyordu, negatif kaydırma gövdeyi panelin üstüne getiriyor.
 *
 * Daraltılmış satırda 28px'lik ikon 48px'lik satırın ortasında duruyor, yani
 * her iki yanda 10px pay var. Bindirme doğrudan okun ucuyla ikon arasındaki
 * boşluğu belirliyor:
 *
 *   10 → 1px  (yapışık)
 *    6 → 5px  (hâlâ yakın)
 *    2 → 9px  ← burada
 *
 * 2'de balon panelin 7px içinde kalmaya devam ediyor, yani "sidebar'ın üstüne
 * binsin" isteği bozulmuyor.
 */
const BINDIRME = 2;

interface KenarIpucuProps {
  metin: string;
  /** Kapalıyken ipucu hiç bağlanmaz — genişletilmiş menüde etiket zaten yazıyor */
  etkin?: boolean;
  children: ReactNode;
}

/**
 * Kenar ipucu — tetikleyicinin SAĞINDA, sol kenarında oklu balon.
 *
 * Geometri Apple'ın macOS 27 kitindeki `Popover` bileşeninden (dosya
 * wfAgnb5RBzMAy5EyhkZlSl, `Mode=Dark, Edge=Leading (Middle)`, node
 * 4336:13301): balon sola doğru ok kadar taşıyor, ok dikeyde ortalı.
 *
 * ⚠️ Figma'nın verdiği iki SVG (Fill + Shadow, Glass Effect) 200×200'lük
 * yeniden boyutlanabilir sembolün kendi çizimi — ikon değil, bileşenin ŞEKLİ.
 * 28px yüksekliğindeki bir balona o SVG'yi germek okun oranını bozardı; şekil
 * burada yarıçap + döndürülmüş kare olarak yeniden kuruluyor. Tipografi ve
 * dolgu projedeki `AracIpucu` ile aynı (Apple `Tooltip/macOS`, 11/13).
 *
 * 🔴 **Popover API şart.** Sidebar `overflow-hidden` bir cam panel; normal bir
 * `absolute` katman panelin kenarında kırpılırdı. `popover` niteliği düğümü
 * tarayıcının top layer'ına taşıyor, hiçbir atanın overflow'u kesemiyor.
 *
 * 🔴 Tetikleyiciye `title` KOYULMAZ: native `title` ile birlikte tarayıcı kendi
 * kutusunu da açar ve iki ipucu üst üste biner.
 */
export function KenarIpucu({ metin, etkin = true, children }: KenarIpucuProps) {
  const id = useId();
  const sarmalRef = useRef<HTMLSpanElement>(null);
  const balonRef = useRef<HTMLDivElement>(null);
  const { acik, ac, kapat } = useIpucuDurumu();

  useEffect(() => {
    const balon = balonRef.current;
    const sarmal = sarmalRef.current;
    if (!balon || !sarmal) return;

    if (!acik) {
      balon.hidePopover();
      return;
    }

    /*
     * Önce göster, sonra ölç: gizliyken `getBoundingClientRect` sıfır döner.
     * Top layer `fixed` koordinat uzayında olduğu için viewport koordinatları
     * doğrudan kullanılabiliyor.
     */
    balon.showPopover();
    const t = sarmal.getBoundingClientRect();
    const b = balon.getBoundingClientRect();

    /*
     * Balon sidebar'ın ÜSTÜNE biniyor: tetikleyicinin sağ kenarından
     * `BINDIRME` kadar içeri kayıyor. Okun kendi taşması (`OK × 0,707`) geri
     * ekleniyor ki gövde değil OKUN UCU o noktaya otursun.
     */
    const sol = t.right - BINDIRME + OK * Math.SQRT1_2;
    // Dikeyde tetikleyicinin ortasına hizala, sonra viewport'a kırp
    const ust = Math.min(
      Math.max(IPUCU_BOSLUGU, t.top + t.height / 2 - b.height / 2),
      window.innerHeight - b.height - IPUCU_BOSLUGU,
    );

    balon.style.left = `${Math.round(sol)}px`;
    balon.style.top = `${Math.round(ust)}px`;
  }, [acik]);

  if (!etkin) return <>{children}</>;

  return (
    <>
      {/*
        Gerçek bir kutu gerekiyor: konum ölçmek için bir dikdörtgen şart.

        `justify-center`: sarmalayıcı bir satır ekseni getiriyor ve daha önce
        ebeveynin `stretch`/`justify-center`'ıyla hizalanan çocuklar sola
        yaslanıyordu — daraltılmış sidebar'da ikonlar ortadan kaçmıştı. Tam
        genişlik isteyen çocuklar kendi `w-full`'unu taşıyor; bu sınıf yalnızca
        sabit boyutluları (daralt butonu, tema anahtarı) ortalıyor.

        ⚠️ Aşağıdaki `biome-ignore` bu bloğun SON satırı olmak zorunda; araya
        başka bir yorum girerse suppression hedefini kaybediyor.

        biome-ignore lint/a11y/noStaticElementInteractions: bu sarmalayıcı
        etkileşimli DEĞİL — içindeki gerçek kontrolün (Link/button) etrafındaki
        hover bölgesi. Kural bir `role` istiyor ama buraya rol vermek ekran
        okuyucuya var olmayan bir denetim uydurur; odak ve tıklama zaten çocuğa
        ait, `aria-describedby` de ipucunu ona bağlıyor.
      */}
      <span
        ref={sarmalRef}
        className="flex w-full justify-center"
        onMouseEnter={() => ac(true)}
        onMouseLeave={kapat}
        onFocusCapture={() => ac(false)}
        onBlurCapture={kapat}
        onKeyDown={(o) => o.key === "Escape" && kapat()}
        aria-describedby={acik ? id : undefined}
      >
        {children}
      </span>

      <div
        ref={balonRef}
        id={id}
        role="tooltip"
        // `manual`: açma/kapama tamamen bizde — `auto`nun light-dismiss
        // mantığı hover davranışıyla çakışırdı.
        popover="manual"
        className={sinif(
          // Popover varsayılanı `margin:auto` + `inset:0`; ikisi de sıfırlanmalı,
          // yoksa hesaplanan left/top hiç uygulanmaz.
          /*
           * 🔴 `overflow-visible` ŞART. Tarayıcının `[popover]` için verdiği
           * varsayılan stil kutuyu kırpıyor; ok kutunun DIŞINA taştığı için
           * çizilmiş olmasına rağmen görünmüyordu (ölçümde 6px dışarıda
           * konumlanmış çıkıyor ama ekranda yok).
           */
          "pointer-events-none fixed inset-auto m-0 overflow-visible",
          /*
           * Metin 11px'ten 13px'e (`footnote`) çıktı — 11 gerçekten zor
           * okunuyordu. Dolgu da ölçeklendi: 10/4 yerine 6/3 kalsaydı balon
           * metne yapışırdı.
           *
           * `border`, `outline` DEĞİL: outline kutunun DIŞINA çizilir ve okun
           * tabanından geçip görünür bir dikiş bırakıyordu. Border kutunun
           * kenarında kalıyor, okun iç yarısı da onun üstünü örtüyor.
           */
          "rounded-[8px] border-[0.5px] border-[var(--separator-v)] bg-[var(--bg-card)]",
          /*
           * Yükseklik dolguyla değil SABİT: `h-7` = 28px, sidebar ikon
           * karesinin ölçülen boyuyla birebir aynı (`border-box` olduğu için
           * kenarlık de bu 28'in içinde).
           *
           * 🔴 Dikey ortalama `flex items-center` ile YAPILAMAZ: `display`
           * yazan her sınıf, tarayıcının kapalı `[popover]`'a verdiği
           * `display: none`'ı ezer ve DOKUZ balonun hepsi aynı anda ekranda
           * kalır (ölçüldü). Satır yüksekliği display'e dokunmadan aynı işi
           * görüyor: 27px = 28 − 2×0,5 kenarlık.
           */
          // `whitespace-nowrap`: yükseklik sabit, sarılan ikinci satır taşardı
          "h-7 whitespace-nowrap px-2.5 text-[13px] font-[510] leading-[27px] text-[var(--label)]",
          "shadow-[0_2px_8px_rgb(0_0_0/0.24),0_0_2px_rgb(0_0_0/0.12)]",
        )}
      >
        {/*
          Ok: 45° döndürülmüş kare. Döndükten sonra SOL ve ALT kenarları dışa
          bakıyor, kontur yalnızca o ikisinde. Kare çocuk olduğu için balonun
          zemininin ÜSTÜNE boyanıyor; iç yarısı balonun sol kenarlığını örtüyor
          ve referanstaki kesintisiz çerçeve çıkıyor.

          Köşe yarıçapı 2px: referanstaki çıkıntı sivri bir üçgen değil,
          yumuşatılmış bir dil.
        */}
        <span
          aria-hidden
          className="absolute top-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-b-[0.5px] border-l-[0.5px] border-[var(--separator-v)] bg-[var(--bg-card)]"
          style={{ left: -OK / 2, width: OK, height: OK }}
        />
        {metin}
      </div>
    </>
  );
}
