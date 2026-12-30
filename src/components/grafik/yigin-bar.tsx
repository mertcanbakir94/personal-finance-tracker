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
import { GRAFIK_YUKSEKLIK, KOSE_YARICAP, Y_EKSEN_GENISLIK } from "./seri";

type Isaret = "pozitif" | "negatif" | "karisik";

/** Sign of a series, which decides the end that gets rounded. */
function seriIsareti(veri: readonly YiginNoktasi[], anahtar: string): Isaret {
  let poz = false;
  let neg = false;
  for (const nokta of veri) {
    const deger = Number(nokta[anahtar] ?? 0);
    if (deger > 0) poz = true;
    if (deger < 0) neg = true;
  }
  if (poz && neg) return "karisik";
  return neg ? "negatif" : "pozitif";
}

function koseYaricaplari(
  veri: readonly YiginNoktasi[],
  seriler: readonly YiginSeri[],
): Map<string, [number, number, number, number]> {
  const isaretler = new Map(seriler.map((s) => [s.anahtar, seriIsareti(veri, s.anahtar)]));
  const sonuc = new Map<string, [number, number, number, number]>();
  if ([...isaretler.values()].includes("karisik")) return sonuc;

  const enUst = seriler.filter((s) => isaretler.get(s.anahtar) === "pozitif").at(-1);
  const enAlt = seriler.filter((s) => isaretler.get(s.anahtar) === "negatif").at(-1);

  if (enUst) sonuc.set(enUst.anahtar, [KOSE_YARICAP, KOSE_YARICAP, 0, 0]);

  if (enAlt) sonuc.set(enAlt.anahtar, [KOSE_YARICAP, KOSE_YARICAP, 0, 0]);
  return sonuc;
}

export interface YiginSeri {
  anahtar: string;
  ad: string;
  renk: string;
}

export type YiginNoktasi = { etiket: string } & Record<string, number | string>;

interface YiginBarProps {
  veri: readonly YiginNoktasi[];
  seriler: readonly YiginSeri[];
  yukseklik?: number;
}

export function YiginBar({ veri, seriler, yukseklik = GRAFIK_YUKSEKLIK }: YiginBarProps) {
  if (veri.length === 0 || seriler.length === 0) return null;

  const yaricaplar = koseYaricaplari(veri, seriler);

  return (
    <div style={{ height: yukseklik }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...veri]}
          stackOffset="sign"
          margin={{ top: 4, right: 14, bottom: 0, left: 0 }}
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
            width={Y_EKSEN_GENISLIK}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
            tickFormatter={(v: number) => kompakt(v / 100)}
          />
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
          {seriler.map((s) => (
            <Bar
              key={s.anahtar}
              dataKey={s.anahtar}
              stackId="a"
              fill={s.renk}
              radius={yaricaplar.get(s.anahtar)}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
