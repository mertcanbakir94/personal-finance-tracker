"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { kompakt } from "@/lib/bicimle";
import { Ipucu } from "./ipucu";

/*
 * Net servet trendi — "Zenginleşiyor muyum?" (feature-listesi §6, widget 1).
 *
 * Recharts BURADA hak ediyor: gerçek eksen, tick biçimlendirme, hover yakalama
 * ve responsive ölçekleme var. Donut/sparkline gibi eksensiz grafikler saf SVG
 * kaldı (bundle bütçesi ~130 KB).
 *
 * ⚠️ Y ekseni 0'DAN BAŞLAMAZ (AGENTS): net servet 2,5 Mn civarındayken 0'dan
 * başlayan eksen bütün dalgalanmayı düz çizgiye ezer. Okunan şey MİKTAR değil
 * DEĞİŞİM — Apple'ın Stocks uygulamasıyla aynı tercih.
 */

/** Veri aralığının altına/üstüne bırakılan pay — çizgi kenara yapışmasın. */
const PAY_ORANI = 0.08;
const MIN_YUKSEKLIK = 240;

export interface AlanNoktasi {
  /** X ekseninde görünecek etiket (ör. "Oca") */
  etiket: string;
  /** Kuruş */
  deger: number;
}

interface AlanGrafikProps {
  veri: readonly AlanNoktasi[];
  /** Seri adı — ipucunda görünür */
  seriAdi?: string;
  renk?: string;
  yukseklik?: number;
}

export function AlanGrafik({
  veri,
  seriAdi = "Net servet",
  renk = "var(--seri-blue)",
  yukseklik = MIN_YUKSEKLIK,
}: AlanGrafikProps) {
  const gradyanId = useId();
  if (veri.length === 0) return null;

  const degerler = veri.map((n) => n.deger);
  const enAz = Math.min(...degerler);
  const enCok = Math.max(...degerler);
  const pay = (enCok - enAz || Math.abs(enCok) || 1) * PAY_ORANI;

  return (
    // ResponsiveContainer ilk render'da 0px döner; sabit yükseklik CLS'i keser
    <div style={{ height: yukseklik }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={[...veri]} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradyanId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={renk} stopOpacity={0.28} />
              <stop offset="100%" stopColor={renk} stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* Yalnızca yatay ızgara — dikey çizgiler veriyle yarışıyor */}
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
            domain={[enAz - pay, enCok + pay]}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
            tickFormatter={(v: number) => kompakt(v / 100)}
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
            // Nokta yalnızca hover'da — 12 aylık seride sürekli nokta gürültü
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--bg-card)" }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
