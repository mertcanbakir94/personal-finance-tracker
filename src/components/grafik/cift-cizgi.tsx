"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GRAFIK_YUKSEKLIK, Y_EKSEN_GENISLIK } from "./seri";

/*
 * Reel getiri — "Enflasyonu yendim mi?" (feature-listesi §6, widget 5).
 *
 * İki seri üst üste: nominal getiri ve TÜFE ile düzeltilmiş reel getiri.
 * Aradaki boşluk enflasyonun yediği kısım; asıl okunan şey o mesafe.
 *
 * ⚠️ `Ipucu` burada kullanılamıyor: o bileşen değerleri kuruş kabul edip `tl()`
 * ile biçimlendiriyor, buradaki seriler ise YÜZDE. Kendi küçük ipucu kutusu
 * aynı yüzey diliyle kuruldu.
 *
 * ⚠️ Y ekseni 0'dan başlamaz (HIG Charts: sıfır alt sınır bar chart içindir) —
 * ama negatif reel getiri anlamlı olduğu için sıfır ızgarada görünür kalır.
 */

export interface CiftCizgiNoktasi {
  etiket: string;
  nominal: number;
  reel: number;
}

interface CiftCizgiProps {
  veri: readonly CiftCizgiNoktasi[];
  yukseklik?: number;
}

const SERILER = [
  { anahtar: "nominal" as const, ad: "Nominal", renk: "var(--seri-blue)" },
  { anahtar: "reel" as const, ad: "Reel", renk: "var(--seri-green)" },
];

const yuzdeMetni = (v: number) => `%${v.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;

export function CiftCizgi({ veri, yukseklik = GRAFIK_YUKSEKLIK }: CiftCizgiProps) {
  if (veri.length === 0) return null;

  return (
    // ResponsiveContainer ilk render'da 0px döner; sabit yükseklik CLS'i keser
    <div style={{ height: yukseklik }}>
      <ResponsiveContainer width="100%" height="100%">
        {/* right: son X etiketinin yarısı kart kenarından taşıyordu */}
        <LineChart data={[...veri]} margin={{ top: 4, right: 14, bottom: 0, left: 0 }}>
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
            tickFormatter={(v: number) => yuzdeMetni(v)}
          />
          <Tooltip
            cursor={{ stroke: "var(--grafik-eksen)", strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="min-w-40 rounded-ios-md bg-[var(--bg-card)] px-3 py-2 shadow-[0_6px_20px_rgb(0_0_0/0.18)]">
                  <p className="mb-1 text-caption-1 text-[var(--label-2)]">{String(label)}</p>
                  <ul className="space-y-0.5">
                    {SERILER.map((s) => {
                      const nokta = payload.find((p) => p.dataKey === s.anahtar);
                      return (
                        <li key={s.anahtar} className="flex items-center gap-2 text-subhead">
                          <span
                            aria-hidden
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: s.renk }}
                          />
                          <span className="min-w-0 flex-1 truncate text-[var(--label-2)]">
                            {s.ad}
                          </span>
                          <span className="num shrink-0 font-[590]">
                            {yuzdeMetni(Number(nokta?.value ?? 0))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null
            }
          />
          {SERILER.map((s) => (
            <Line
              key={s.anahtar}
              type="monotone"
              dataKey={s.anahtar}
              name={s.ad}
              stroke={s.renk}
              strokeWidth={2}
              // Reel seri kesikli: renk körlüğünde iki çizgi yalnızca renkle
              // ayrılmasın (HIG: "Avoid relying solely on color").
              strokeDasharray={s.anahtar === "reel" ? "5 4" : undefined}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--bg-card)" }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
