"use client";

import { useId, useState } from "react";
import { pay, tl } from "@/lib/bicimle";
import { type Kurus, kurusaCevir } from "@/lib/para";
import { sinif } from "@/lib/sinif";
import { type Dilim, dilimleriHesapla, VARSAYILAN_EN_FAZLA } from "./seri";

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

  let imlec = 0;
  const ozet = hesaplanan
    .slice(0, 3)
    .map((d) => `${d.ad} ${pay(d.oran)}`)
    .join(", ");

  return (
    <div className={sinif("flex flex-col items-center gap-5 sm:flex-row sm:gap-6", className)}>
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
            return (
              <circle
                key={d.ad}
                cx={BOY / 2}
                cy={BOY / 2}
                r={yaricap}
                fill="none"
                stroke={d.renk}
                strokeWidth={KALINLIK}
                strokeDasharray={`${uzunluk} ${cevre - uzunluk}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                opacity={sonuk ? 0.35 : 1}
                className="transition-opacity duration-[var(--sure-hizli)] ease-ios motion-reduce:transition-none"
              />
            );
          })}
        </svg>

        {/* Merkez — HIG Charts: "the data itself should be most prominent" */}
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="text-caption-1 text-[var(--label-2)]">{merkezEtiket}</span>
          <span className="num text-title-3 font-[590] tabular-nums">{tl(kurusa(toplam))}</span>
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
  );
}
