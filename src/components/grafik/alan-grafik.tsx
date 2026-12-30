"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { eksenSayisi, kompakt } from "@/lib/bicimle";
import { eksenAlani, TICK_SAYISI } from "@/lib/eksen";
import { Ipucu } from "./ipucu";
import { GRAFIK_YUKSEKLIK, Y_EKSEN_GENISLIK } from "./seri";

/* Net worth trend chart. */

const PAY_ORANI = 0.08;

const SAG_PAY = 14;

export interface AlanNoktasi {
  etiket: string;
  deger: number;
}

const KARAKTER_PX = 7;

const ETIKET_ARASI_PX = 10;

const OLCUMSUZ_ETIKET = 6;

const EN_AZ_ETIKET = 2;
const EN_COK_ETIKET = 12;

const DAR_TICK_SAYISI = 3;

const EN_COK_HANE = 6;

function adimOndaligi(adim: number): number {
  for (let hane = 0; hane < EN_COK_HANE; hane++) {
    const olcekli = adim * 10 ** hane;
    if (Math.abs(olcekli - Math.round(olcekli)) < 1e-9 * Math.max(1, olcekli)) return hane;
  }
  return EN_COK_HANE;
}

function eksenOlcegi(
  enAzTl: number,
  enCokTl: number,
): {
  bicimle: (v: number) => string;
  genislik: number;
  alt: number;
  ust: number;
  tickler: number[];
} {
  const buyukluk = Math.max(Math.abs(enAzTl), Math.abs(enCokTl));
  const birim = buyukluk >= 1e9 ? 1e9 : buyukluk >= 1e6 ? 1e6 : buyukluk >= 1e3 ? 1e3 : 1;

  const genisAlan = eksenAlani(enAzTl, enCokTl, PAY_ORANI, TICK_SAYISI);
  const kompaktYeter = genisAlan.adim / birim >= 0.01;
  const alan = kompaktYeter ? genisAlan : eksenAlani(enAzTl, enCokTl, PAY_ORANI, DAR_TICK_SAYISI);

  const duzBasamak =
    alan.adim >= 1 ? adimOndaligi(alan.adim) : Math.max(2, adimOndaligi(alan.adim));

  const kompaktBasamak = Math.max(1, adimOndaligi(alan.adim / birim));
  const bicimle =
    kompaktYeter && birim > 1
      ? (v: number) => kompakt(v / 100, kompaktBasamak)
      : (v: number) => eksenSayisi(v / 100, duzBasamak);

  const enUzun = Math.max(...alan.tickler.map((t) => bicimle(t * 100).length));
  return {
    bicimle,
    genislik: Math.max(Y_EKSEN_GENISLIK, enUzun * KARAKTER_PX + 10),
    alt: alan.alt,
    ust: alan.ust,
    tickler: alan.tickler,
  };
}

interface AlanGrafikProps {
  veri: readonly AlanNoktasi[];
  seriAdi?: string;
  renk?: string;
  yukseklik?: number;
  esnek?: boolean;
  etiketUzunlugu?: number;
}

export function AlanGrafik({
  veri,
  seriAdi = "Net servet",
  renk = "var(--seri-blue)",
  yukseklik = GRAFIK_YUKSEKLIK,
  esnek = false,
  etiketUzunlugu = 5,
}: AlanGrafikProps) {
  const gradyanId = useId();
  const kapRef = useRef<HTMLDivElement>(null);
  const [genislik, setGenislik] = useState(0);

  useEffect(() => {
    const el = kapRef.current;
    if (!el) return;

    const olc = () => setGenislik(el.clientWidth);
    olc();
    const gozlemci = new ResizeObserver(olc);
    gozlemci.observe(el);
    return () => gozlemci.disconnect();
  }, []);

  if (veri.length === 0) return null;

  const degerler = veri.map((n) => n.deger);
  const enAz = Math.min(...degerler);
  const enCok = Math.max(...degerler);

  const {
    bicimle: eksenBicimi,
    genislik: yEkseni,
    alt: eksenAlt,
    ust: eksenUst,
    tickler,
  } = eksenOlcegi(enAz / 100, enCok / 100);

  const cizimGenisligi = Math.max(0, genislik - yEkseni - SAG_PAY);
  const etiketPx = etiketUzunlugu * KARAKTER_PX + ETIKET_ARASI_PX;
  const sigan =
    genislik === 0
      ? OLCUMSUZ_ETIKET
      : Math.min(EN_COK_ETIKET, Math.max(EN_AZ_ETIKET, Math.floor(cizimGenisligi / etiketPx)));

  const sonIndeks = veri.length - 1;
  const idealAdim = Math.max(1, Math.ceil(sonIndeks / Math.max(1, sigan - 1)));

  let bolenAdim = idealAdim;
  while (bolenAdim < sonIndeks && sonIndeks % bolenAdim !== 0) bolenAdim++;

  const bolenEtiketSayisi = Math.floor(sonIndeks / bolenAdim) + 1;
  const yeterli = bolenEtiketSayisi >= Math.max(3, Math.floor(sigan / 2));

  const atlama = Math.max(0, (yeterli ? bolenAdim : idealAdim) - 1);

  return (
    <div
      ref={kapRef}
      className={esnek ? "relative flex-1" : undefined}
      style={esnek ? { minHeight: GRAFIK_YUKSEKLIK } : { height: yukseklik }}
    >
      <div className={esnek ? "absolute inset-0" : "h-full"}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={[...veri]} margin={{ top: 4, right: SAG_PAY, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradyanId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={renk} stopOpacity={0.28} />
                <stop offset="100%" stopColor={renk} stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid vertical={false} stroke="var(--grafik-izgara)" syncWithTicks />
            <XAxis
              dataKey="etiket"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
              interval={atlama}
              dy={6}
            />
            <YAxis
              width={yEkseni}
              domain={[eksenAlt * 100, eksenUst * 100]}
              ticks={tickler.map((t) => t * 100)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
              tickFormatter={eksenBicimi}
            />
            <Tooltip
              cursor={{ stroke: "var(--grafik-eksen)", strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <Ipucu
                    baslik={String(label)}
                    satirlar={[{ ad: seriAdi, renk, deger: Number(payload[0]?.value ?? 0) }]}
                  />
                ) : null
              }
            />
            <Area
              type="monotone"
              dataKey="deger"
              stroke={renk}
              strokeWidth={2}
              fill={`url(#${gradyanId})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--bg-card)" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
