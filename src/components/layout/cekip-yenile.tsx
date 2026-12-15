"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * Çekip yenile — yalnızca ana ekrana eklenmiş (standalone) uygulamada.
 *
 * 🔴 iOS, Safari sekmesinde sayfanın en üstünden aşağı çekince yeniliyor ama
 * "Ana Ekrana Ekle" ile açılan standalone pencerede bu davranış YOK: sayfa
 * esniyor (rubber-band) ve hiçbir şey olmadan geri dönüyor.
 *
 * Tarayıcı sekmesinde ÇALIŞMAZ: orada sistemin kendi yenilemesi var, ikisi
 * birden olsaydı sayfa iki kez yüklenirdi.
 *
 * Hazır kütüphaneler (kullanıcı kararı 16 Ara 2026; elle yazılan sürümler
 * telefonda kötü göründü):
 *   · `pulltorefreshjs` (MIT) — hareketi izliyor, eşiği ve durumları yönetiyor.
 *   · `ldrs › line-spinner` (MIT) — iOS'un 12 çubuklu etkinlik göstergesi.
 *   (`react-simple-pull-to-refresh` elendi: içeriği `overflow: hidden` +
 *   `transform` bir kaba sarıyor, üst barın `sticky`sini ve `fixed`
 *   katmanları kırıyor.)
 *
 * 🔴 ESNEMEYİ iOS YAPIYOR, KÜTÜPHANE DEĞİL (`setPassiveMode(true)`).
 * Kütüphanenin varsayılanı touchmove'u `preventDefault()` ile kesip sayfayı
 * kendi `min-height` alanıyla aşağı itmek. Telefonda sert duruyordu: her karede
 * tüm sayfanın düzeni yeniden hesaplanıyor ve iOS'un kendi esneme fiziği
 * kayboluyordu. Şimdi sayfa sistemin lastik hareketiyle (GPU'da, Safari'deki
 * gibi) esniyor; kütüphanenin alanı `fixed` ve yalnızca açılan boşlukta
 * göstergeyi taşıyor — içeriği hiç itmiyor.
 *
 * 🔴 TAM YÜKLEME DEĞİL, `router.refresh()`. `location.reload()` sayfayı söküp
 * yeniden çiziyordu: ekran bir an boşalıyor ya da (sönme denemesinde) bir
 * saniye soluk kalıyordu. `refresh()` sunucu bileşenlerini yerinde tazeliyor;
 * ekran hiç boşalmıyor, gösterge iş bitince yumuşakça kapanıyor. Prop'tan
 * `useState`e veri alan tek bileşen (piyasa kartı) yeni prop'u izleyecek
 * şekilde düzeltildi.
 *
 * Kütüphane modül düzeyinde `window`a dokunuyor; bu yüzden dinamik import ile
 * yalnızca istemcide ve yalnızca standalone'da yükleniyor.
 */

const GOSTERGE =
  '<l-line-spinner size="26" stroke="2.5" speed="1" color="var(--label-2)"></l-line-spinner>';

/** Kütüphanenin varsayılan kutusu: metin yok, yalnızca gösterge. */
const ISKELET = `
<div class="__PREFIX__box">
  <div class="__PREFIX__content">
    <div class="__PREFIX__icon"></div>
  </div>
</div>`;

/** Gösterge bu kadar inince bırakış yenilemeyi tetikler (px). */
const ESIK = 64;
/** Göstergenin inebileceği en uzak mesafeye asimptot (px). */
const EN_UZAK = 110;
/** Yumuşaklık sabiti: büyüdükçe direnç geç başlar. */
const YUMUSAKLIK = 120;
/** Yenileme ne kadar hızlı biterse bitsin göstergenin en az görünme süresi (ms). */
const EN_AZ_GOSTERIM = 450;
/** Sunucu yanıt vermezse göstergeyi en geç bu sürede kapat (ms). */
const ZAMAN_ASIMI = 10_000;

/**
 * Parmak mesafesi → göstergenin inişi. iOS'un lastik eğrisi gibi üstel: başta
 * parmağı yakından izliyor, uzadıkça yavaşça `EN_UZAK`a yaklaşıyor. Böylece
 * gösterge sistemin esnettiği içeriğin açtığı boşlukla birlikte iniyor.
 *
 * Kütüphane sonucu `f(t) × min(distMax, mesafe)` diye çarptığı için istenen
 * eğri bu çarpana bölünerek veriliyor.
 */
function inis(mesafe: number): number {
  return EN_UZAK * (1 - Math.exp(-mesafe / YUMUSAKLIK));
}

/**
 * Kütüphanenin varsayılan stili yerine. `__PREFIX__` kütüphanenin yer tutucusu.
 *
 * Alan `fixed`: içeriği itmiyor, sistemin esnettiği sayfanın üstünde boşlukta
 * duruyor. Gösterge `--ilerleme` (0…1) ile sürekli belirip büyüyor.
 *
 * ⚠️ Yenilenirken değerler `--ilerleme` üzerinden değil doğrudan yazılıyor:
 * değişken satır içi stilde ve satır içi değer sınıf kuralını ezerdi.
 *
 * ⚠️ Kütüphanenin `.ptr--top { touch-action: pan-down … }` kuralı KALDIRILDI:
 * iOS Safari yönlü `pan-down`ı tanımıyor, pasif kipte zaten gereksiz.
 */
const STIL = `
.__PREFIX__ptr {
  --ilerleme: 0;
  position: fixed;
  inset: 0 0 auto;
  z-index: 35;
  padding-top: env(safe-area-inset-top, 0px);
  pointer-events: none;
  height: 0;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transition: min-height 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}
.__PREFIX__pull { transition: none; }
.__PREFIX__box { padding: 12px 0; }
.__PREFIX__icon {
  display: flex;
  opacity: clamp(0, calc(var(--ilerleme) * 1.4 - 0.1), 1);
  transform: scale(calc(0.55 + var(--ilerleme) * 0.45));
  transition: opacity 0.35s ease-out, transform 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}
.__PREFIX__pull .__PREFIX__icon { transition: none; }
.__PREFIX__refresh .__PREFIX__icon { opacity: 1; transform: scale(1); }
`;

function standaloneMi(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

/**
 * Hareket başlayabilir mi. Açık bir sheet/diyalog varken ya da sayfa kilitliyken
 * (`kaydirma-kilidi.ts`) arkadaki sayfa yenilenmemeli — kullanıcı sheet'in
 * içinde kaydırıyordur.
 */
function cekilebilir(): boolean {
  if (window.scrollY > 0) return false;
  if (document.querySelector("dialog[open]")) return false;
  return document.documentElement.style.overflow !== "hidden";
}

const bekle = (ms: number) => new Promise<void>((coz) => window.setTimeout(coz, ms));

/**
 * `router.refresh()` bitince çözülen bir söz. `refresh()` hiçbir şey
 * döndürmüyor; bitişi geçişin `isPending`i `false`a döndüğünde anlıyoruz.
 */
function useYerindeYenile(): () => Promise<void> {
  const router = useRouter();
  const [suruyor, gecis] = useTransition();
  const coz = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (suruyor || !coz.current) return;
    coz.current();
    coz.current = null;
  }, [suruyor]);

  return () => {
    const bitti = new Promise<void>((c) => {
      coz.current = c;
      gecis(() => router.refresh());
    });
    return Promise.all([Promise.race([bitti, bekle(ZAMAN_ASIMI)]), bekle(EN_AZ_GOSTERIM)]).then(
      () => undefined,
    );
  };
}

export function CekipYenile() {
  const yenile = useYerindeYenile();
  // Kütüphane bir kez kuruluyor; her render'daki güncel fonksiyonu ref taşıyor.
  const yenileRef = useRef(yenile);
  yenileRef.current = yenile;

  useEffect(() => {
    if (!standaloneMi()) return;

    let iptal = false;
    let kaldir: (() => void) | undefined;

    Promise.all([import("pulltorefreshjs"), import("ldrs")])
      .then(([{ default: PullToRefresh }, { lineSpinner }]) => {
        if (iptal) return;
        lineSpinner.register();
        PullToRefresh.setPassiveMode(true);
        PullToRefresh.init({
          mainElement: "body",
          distThreshold: ESIK,
          distMax: EN_UZAK,
          distReload: 56,
          // Bırakıştan yenilemeye kütüphanenin beklemesi; 500 ms "takıldı mı?"
          // diye düşündürüyordu.
          refreshTimeout: 150,
          resistanceFunction: (t: number) => {
            const mesafe = t * ESIK;
            const asagi = inis(mesafe);
            document
              .querySelector<HTMLElement>(".ptr--ptr")
              ?.style.setProperty("--ilerleme", Math.min(1, asagi / ESIK).toFixed(3));
            return asagi / Math.min(EN_UZAK, mesafe);
          },
          iconArrow: GOSTERGE,
          iconRefreshing: GOSTERGE,
          getMarkup: () => ISKELET,
          getStyles: () => STIL,
          shouldPullToRefresh: cekilebilir,
          onRefresh: () => yenileRef.current(),
        });
        kaldir = () => PullToRefresh.destroyAll();
      })
      .catch(() => {
        // Yüklenemezse sayfa çekip-yenilesiz çalışmaya devam eder; kullanıcıya
        // gösterilecek bir hata değil, Safari'deki hâliyle aynı.
      });

    return () => {
      iptal = true;
      kaldir?.();
    };
  }, []);

  return null;
}
