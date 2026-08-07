"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { kompakt } from "@/lib/bicimle";
import { Ipucu } from "./ipucu";

/*
 * İşaretli yığın bar — "Bu artış gerçek mi, kur mu?" (feature-listesi §6,
 * widget 2 ⭐). Aylık değişimi bileşenlerine ayırır: pozitifler sıfırın
 * üstünde, negatifler altında yığılır (`stackOffset="sign"`).
 *
 * ⚠️ Bar grafik 0'DAN BAŞLAR (AGENTS) — burada sıfır çizgisi anlamın kendisi:
 * üstü kazanç, altı kayıp. Alan grafiğindeki "0'dan başlamama" istisnası buraya
 * UYGULANMAZ; orada değişim, burada miktar okunuyor.
 *
 * Renk tek sinyal değil: ipucunda her bileşen adı ve tutarıyla, net toplam ayrı
 * satırda yazılı (WCAG 1.4.1).
 */

const MIN_YUKSEKLIK = 240;

export interface YiginSeri {
  /** Veri nesnesindeki alan adı */
  anahtar: string;
  ad: string;
  renk: string;
}

/** Bir sütun: etiket + her serinin kuruş değeri (negatif olabilir). */
export type YiginNoktasi = { etiket: string } & Record<string, number | string>;

interface YiginBarProps {
  veri: readonly YiginNoktasi[];
  seriler: readonly YiginSeri[];
  yukseklik?: number;
}

export function YiginBar({ veri, seriler, yukseklik = MIN_YUKSEKLIK }: YiginBarProps) {
  if (veri.length === 0 || seriler.length === 0) return null;

  return (
    <div style={{ height: yukseklik }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...veri]}
          stackOffset="sign"
          margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grafik-izgara)" />
          <XAxis
            dataKey="etiket"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
            dy={6}
          />
          <YAxis
            width={52}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
            tickFormatter={(v: number) => kompakt(v / 100)}
          />
          {/* Sıfır çizgisi ızgaradan belirgin: kazanç/kayıp sınırı */}
          <ReferenceLine y={0} stroke="var(--grafik-eksen)" strokeWidth={1} />
          <Tooltip
            cursor={{ fill: "var(--hover-yuzey)" }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const satirlar = seriler.map((s) => ({
                ad: s.ad,
                renk: s.renk,
                deger: Number(payload.find((p) => p.dataKey === s.anahtar)?.value ?? 0),
              }));
              return (
                <Ipucu
                  baslik={String(label)}
                  satirlar={satirlar}
                  toplam={satirlar.reduce((t, s) => t + s.deger, 0)}
                />
              );
            }}
          />
          {/* Köşe yuvarlaması YOK. İşaretli yığında "en üst seri" veriye göre
              değişir — bir ay pozitif olan bileşen ertesi ay negatif olabilir,
              o zaman sabit bir indekse verilen yuvarlama sıfırın altındaki
              çubuğun tepesine düşer. Düz köşe hem doğru hem de yığının tek
              parça okunmasını sağlıyor. */}
          {seriler.map((s) => (
            <Bar
              key={s.anahtar}
              dataKey={s.anahtar}
              stackId="a"
              fill={s.renk}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
