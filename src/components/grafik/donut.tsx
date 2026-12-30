"use client";

import { useId, useState } from "react";
import { kompakt, pay, tl } from "@/lib/bicimle";
import { type Kurus, kurusaCevir } from "@/lib/para";
import { sinif } from "@/lib/sinif";
import { type Dilim, dilimleriHesapla, KOSE_YARICAP, VARSAYILAN_EN_FAZLA } from "./seri";

/* Asset allocation donut in plain SVG; it needs no axes or scaling. */

const BOY = 176;
const KALINLIK = 20;
const ARALIK = 3;
const EN_KISA_YAY = 6;

const DIS_YARICAP = BOY / 2;
const IC_YARICAP = DIS_YARICAP - KALINLIK;

const MERKEZ_MAKS_KARAKTER = 11;

function nokta(r: number, aci: number): string {
  return `${(BOY / 2 + r * Math.cos(aci)).toFixed(2)} ${(BOY / 2 + r * Math.sin(aci)).toFixed(2)}`;
}

function dilimYolu(a0: number, a1: number): string {
  const acilim = a1 - a0;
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
  merkezEtiket?: string;
  enFazla?: number;
  className?: string;
}

const kurusa = (n: number): Kurus => kurusaCevir(n / 100);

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

  const bosluk = tek ? 0 : ARALIK;
  const yaylar = hesaplanan.map((d) => Math.max(d.oran * cevre - bosluk, EN_KISA_YAY));
  const fazla = yaylar.reduce((t, u) => t + u, 0) + bosluk * hesaplanan.length - cevre;
  if (fazla > 0) {
    const enBuyukIdx = yaylar.indexOf(Math.max(...yaylar));
    // biome-ignore lint/style/noNonNullAssertion: indexOf returns an index of a non-empty array
    yaylar[enBuyukIdx] = Math.max(yaylar[enBuyukIdx]! - fazla, EN_KISA_YAY);
  }

  const toplamTam = tl(kurusa(toplam)).split(",")[0] ?? "";
  const merkezToplam =
    toplamTam.length > MERKEZ_MAKS_KARAKTER ? `${kompakt(toplam / 100)} ₺` : `${toplamTam} ₺`;

  let imlec = 0;
  const ozet = hesaplanan
    .slice(0, 3)
    .map((d) => `${d.ad} ${pay(d.oran)}`)
    .join(", ");

  return (
    <div className={sinif("@container", className)}>
      <div className="flex flex-col items-center gap-5 @sm:flex-row @sm:gap-6">
        <div className="relative shrink-0" style={{ width: BOY, height: BOY }}>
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
              // biome-ignore lint/style/noNonNullAssertion: both arrays have the same length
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

              return (
                <path
                  key={d.ad}
                  d={dilimYolu(offset / yaricap, (offset + uzunluk) / yaricap)}
                  {...ortak}
                />
              );
            })}
          </svg>

          {/* Centre label */}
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
