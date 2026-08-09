"use client";

import { useId, useState } from "react";
import { kompakt, pay, tl } from "@/lib/bicimle";
import { type Kurus, kurusaCevir } from "@/lib/para";
import { sinif } from "@/lib/sinif";
import { type Dilim, dilimleriHesapla, KOSE_YARICAP, VARSAYILAN_EN_FAZLA } from "./seri";

/*
 * Varlık dağılımı donut'u — "Hangi sepetlerde?" (feature-listesi §6, widget 3).
 *
 * Recharts DEĞİL, saf SVG: bu grafiğin eksene, ölçeklemeye veya tooltip
 * altyapısına ihtiyacı yok; halka `stroke-dasharray` ile çiziliyor ve maliyeti
 * 0 KB. Recharts, ekseni gerçekten olan grafiklere saklanıyor (bundle bütçesi
 * ~130 KB — AGENTS "Yasak" listesi).
 *
 * Dilimler arasında AÇIKLIK var, kontur değil: boşluktan kart zemini görünür,
 * böylece iki seri hiçbir zaman temas etmez. Komşu renk ayrımı yapısal olarak
 * çözülür ve palet hue'ları bozulmadan kalır (gerekçe: tokens.css `--seri-*`).
 */

const BOY = 176;
const KALINLIK = 20;
/** Dilimler arası açıklık — yay uzunluğu (px) cinsinden. */
const ARALIK = 3;
/**
 * Bir dilim bundan kısa çizilemez; aksi hâlde %0,2'lik bir pay yalnızca
 * açıklık kadar yer kaplayıp görünmez olur. Kırpılan fark en büyük dilimden
 * geri alınır, böylece toplam çevre korunur.
 */
const EN_KISA_YAY = 6;

const DIS_YARICAP = BOY / 2;
const IC_YARICAP = DIS_YARICAP - KALINLIK;

/**
 * Merkezdeki toplam bu uzunluğu aşarsa kompakt yazılır. Halkanın iç çapı
 * 136px; 16px tabular rakamda ~11 glif sığıyor. Aşınca "2,9 Mn ₺"ye düşer —
 * kırpmak yerine ölçek değiştirmek, çünkü kırpılan rakam yanlış okunur.
 */
const MERKEZ_MAKS_KARAKTER = 11;

/** Kutupsal → kartezyen. Merkez halkanın ortası. */
function nokta(r: number, aci: number): string {
  return `${(BOY / 2 + r * Math.cos(aci)).toFixed(2)} ${(BOY / 2 + r * Math.sin(aci)).toFixed(2)}`;
}

/**
 * Köşeleri yuvarlatılmış halka dilimi.
 *
 * Neden `<path>`: `stroke-dasharray` ile çizilen yay köşe yarıçapı kabul etmez —
 * `stroke-linecap` yalnızca "düz" (butt) veya "tam yarım daire" (round) verir,
 * aradaki 4px'lik değer yoktur. Bu yüzden her dilim iki büyük yay (dış + iç) ve
 * dört köşe yayından oluşan kendi yolunu taşıyor.
 *
 * Köşe çemberi hem yarıçap doğrusuna hem halkanın kenarına teğet olmak zorunda;
 * bu da merkezini dış köşede `Ro − c`, iç köşede `Ri + c` uzaklığa oturtuyor,
 * açısal kaymayı da `asin(c / merkez uzaklığı)` yapıyor.
 */
function dilimYolu(a0: number, a1: number): string {
  const acilim = a1 - a0;
  // Dar dilimde tam yarıçap köşeleri birbirine geçirir; sığdığı kadarına kırpılır.
  const c = Math.min(KOSE_YARICAP, (0.45 * acilim) / (1 / DIS_YARICAP + 1 / IC_YARICAP));

  const disKayma = Math.asin(c / (DIS_YARICAP - c));
  const icKayma = Math.asin(c / (IC_YARICAP + c));
  const disKenar = (DIS_YARICAP - c) * Math.cos(disKayma);
  const icKenar = (IC_YARICAP + c) * Math.cos(icKayma);

  const buyukDis = a1 - disKayma - (a0 + disKayma) > Math.PI ? 1 : 0;
  const buyukIc = a1 - icKayma - (a0 + icKayma) > Math.PI ? 1 : 0;

  return [
    `M ${nokta(disKenar, a0)}`,
    `A ${c} ${c} 0 0 1 ${nokta(DIS_YARICAP, a0 + disKayma)}`,
    `A ${DIS_YARICAP} ${DIS_YARICAP} 0 ${buyukDis} 1 ${nokta(DIS_YARICAP, a1 - disKayma)}`,
    `A ${c} ${c} 0 0 1 ${nokta(disKenar, a1)}`,
    `L ${nokta(icKenar, a1)}`,
    `A ${c} ${c} 0 0 1 ${nokta(IC_YARICAP, a1 - icKayma)}`,
    `A ${IC_YARICAP} ${IC_YARICAP} 0 ${buyukIc} 0 ${nokta(IC_YARICAP, a0 + icKayma)}`,
    `A ${c} ${c} 0 0 1 ${nokta(icKenar, a0)}`,
    "Z",
  ].join(" ");
}

interface DonutProps {
  dilimler: readonly Dilim[];
  /** Halkanın ortasında ne yazacak — varsayılan "Toplam" */
  merkezEtiket?: string;
  /** Kaç dilimden sonra "Diğer"e toplanacağı */
  enFazla?: number;
  className?: string;
}

/** Kuruş (number) → Kurus; grafik verisi sayı taşır, gösterim bigint ister. */
const kurusa = (n: number): Kurus => kurusaCevir(n / 100);

/**
 * Dağılım donut'u — halka + merkez toplam + lejant.
 *
 * Renk asla tek sinyal değil (WCAG 1.4.1): her dilimin adı, tutarı ve payı
 * lejantta metin olarak var. Halka bu bilginin görsel özeti.
 */
export function Donut({
  dilimler,
  merkezEtiket = "Toplam",
  enFazla = VARSAYILAN_EN_FAZLA,
  className,
}: DonutProps) {
  const [vurgulu, setVurgulu] = useState<number | null>(null);
  const baslikId = useId();
  const { dilimler: hesaplanan, toplam } = dilimleriHesapla(dilimler, enFazla);

  if (hesaplanan.length === 0) return null;

  const yaricap = (BOY - KALINLIK) / 2;
  const cevre = 2 * Math.PI * yaricap;
  const tek = hesaplanan.length === 1;

  // Tek dilimde açıklık yok — halkada sebepsiz bir çentik olurdu
  const bosluk = tek ? 0 : ARALIK;
  const yaylar = hesaplanan.map((d) => Math.max(d.oran * cevre - bosluk, EN_KISA_YAY));
  const fazla = yaylar.reduce((t, u) => t + u, 0) + bosluk * hesaplanan.length - cevre;
  if (fazla > 0) {
    const enBuyukIdx = yaylar.indexOf(Math.max(...yaylar));
    // biome-ignore lint/style/noNonNullAssertion: indexOf dolu diziden geliyor
    yaylar[enBuyukIdx] = Math.max(yaylar[enBuyukIdx]! - fazla, EN_KISA_YAY);
  }

  /*
   * Merkezdeki toplam kuruşsuz: "2.890.220,00 ₺" 20px'te ~150px sürüyor, oysa
   * halkanın iç çapı 136px — taşıyordu. Kuruş burada bilgi taşımıyor zaten,
   * lejantta her dilimin tam tutarı kuruşuyla duruyor.
   */
  const toplamTam = tl(kurusa(toplam)).split(",")[0] ?? "";
  const merkezToplam =
    toplamTam.length > MERKEZ_MAKS_KARAKTER ? `${kompakt(toplam / 100)} ₺` : `${toplamTam} ₺`;

  let imlec = 0;
  const ozet = hesaplanan
    .slice(0, 3)
    .map((d) => `${d.ad} ${pay(d.oran)}`)
    .join(", ");

  return (
    /*
     * Kırılım viewport'a değil KABIN genişliğine bakar: aynı donut Özet'te
     * 4 kolonluk dar bir kartta, başka yerde geniş bir kartta duruyor. `sm:`
     * viewport eşiğiyle dar kartta da yan yana diziliyor ve lejant taşıyordu
     * (ölçüldü: 1440'ta kart iç genişliği ~300px, sayılar kırpılıyor).
     */
    <div className={sinif("@container", className)}>
      <div className="flex flex-col items-center gap-5 @sm:flex-row @sm:gap-6">
        <div className="relative shrink-0" style={{ width: BOY, height: BOY }}>
          {/* -90°: dağılım okuması saat 12'den başlar */}
          <svg
            width={BOY}
            height={BOY}
            viewBox={`0 0 ${BOY} ${BOY}`}
            role="img"
            aria-labelledby={baslikId}
            className="-rotate-90"
          >
            <title id={baslikId}>{`Varlık dağılımı: ${ozet}`}</title>
            {hesaplanan.map((d, i) => {
              // biome-ignore lint/style/noNonNullAssertion: yaylar hesaplananla aynı uzunlukta
              const uzunluk = yaylar[i]!;
              const offset = imlec;
              imlec += uzunluk + bosluk;
              const sonuk = vurgulu !== null && vurgulu !== i;
              const ortak = {
                fill: d.renk,
                opacity: sonuk ? 0.35 : 1,
                className:
                  "transition-opacity duration-[var(--sure-hizli)] ease-ios motion-reduce:transition-none",
              };

              /*
               * Tek dilim tam çemberi kaplar; yuvarlatılmış yolun başlangıç ve
               * bitiş kenarı üst üste düşer ve yol dejenere olur. O durumda
               * halka konturla çiziliyor — köşe zaten yok.
               */
              if (tek) {
                return (
                  <circle
                    key={d.ad}
                    cx={BOY / 2}
                    cy={BOY / 2}
                    r={yaricap}
                    fill="none"
                    stroke={d.renk}
                    strokeWidth={KALINLIK}
                    opacity={ortak.opacity}
                    className={ortak.className}
                  />
                );
              }

              // Yay uzunluğundan açıya: merkez çizgi yarıçapı üzerinden
              return (
                <path
                  key={d.ad}
                  d={dilimYolu(offset / yaricap, (offset + uzunluk) / yaricap)}
                  {...ortak}
                />
              );
            })}
          </svg>

          {/* Merkez — HIG Charts: "the data itself should be most prominent" */}
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <span className="text-caption-1 text-[var(--label-2)]">{merkezEtiket}</span>
            <span className="num text-callout font-[590] tabular-nums">{merkezToplam}</span>
          </div>
        </div>

        <ul className="w-full min-w-0 flex-1 space-y-1">
          {hesaplanan.map((d, i) => (
            <li key={d.ad}>
              <button
                type="button"
                onMouseEnter={() => setVurgulu(i)}
                onMouseLeave={() => setVurgulu(null)}
                onFocus={() => setVurgulu(i)}
                onBlur={() => setVurgulu(null)}
                className={sinif(
                  "flex w-full items-center gap-2.5 rounded-ios-sm px-2 py-1.5 text-left",
                  "transition-colors duration-[var(--sure-hizli)] motion-reduce:transition-none",
                  "hover:bg-[var(--hover-yuzey)]",
                  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                )}
              >
                {/* Yuvarlak, kare değil — halkanın parçası olduğu okunsun */}
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: d.renk }}
                />
                <span className="min-w-0 flex-1 truncate text-subhead">{d.ad}</span>
                <span className="num shrink-0 text-subhead tabular-nums text-[var(--label-2)]">
                  {tl(kurusa(d.deger))}
                </span>
                <span className="num w-14 shrink-0 text-right text-subhead font-[590] tabular-nums">
                  {pay(d.oran)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
