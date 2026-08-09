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

/** Bir serinin veri boyunca işareti — yuvarlanacak uç bundan belirleniyor. */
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

/**
 * Yığının DIŞ köşelerini yuvarlar: her segmente ayrı yarıçap verilseydi iç
 * dikişler de yuvarlanır, yığın tek parça okunmaz olurdu.
 *
 * Hangi serinin uçta olduğu sabit indeksten DEĞİL veriden okunuyor. İşaretli
 * yığında bir bileşen bir ay pozitif, ertesi ay negatif olabilir; sabit indekse
 * verilen yuvarlama o zaman sıfırın altındaki çubuğun tepesine düşer. Bir seri
 * işaret değiştiriyorsa (karışık) yuvarlama tamamen kapanır — yanlış köşeyi
 * yuvarlamaktansa düz bırakmak doğru.
 *
 * Recharts yığını Bar sırasına göre dizer: ilk Bar sıfıra en yakın, sonrakiler
 * dışa doğru. Dolayısıyla son pozitif seri en üstte, son negatif seri en altta.
 */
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

  /*
   * ⚠️ Negatif seride de ÜST indeksler veriliyor, alt değil — sezgiye aykırı
   * ama ölçülmüş davranış: Recharts negatif değerde dikdörtgeni ters yükseklikle
   * üretip normalize ediyor, bu da yarıçap dizisini dikeyde aynalıyor.
   * `[0,0,K,K]` verildiğinde yaylar turuncu barın kutusunun (y 159→194)
   * tepesine, y≈158,5–162,5'e düşüyordu. `[K,K,0,0]` görünen dibi yuvarlıyor.
   */
  if (enAlt) sonuc.set(enAlt.anahtar, [KOSE_YARICAP, KOSE_YARICAP, 0, 0]);
  return sonuc;
}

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

export function YiginBar({ veri, seriler, yukseklik = GRAFIK_YUKSEKLIK }: YiginBarProps) {
  if (veri.length === 0 || seriler.length === 0) return null;

  const yaricaplar = koseYaricaplari(veri, seriler);

  return (
    <div style={{ height: yukseklik }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...veri]}
          stackOffset="sign"
          // right: son X etiketinin yarısı kart kenarından taşıyordu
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
          {/* Yuvarlama yalnızca yığının uçlarında — gerekçe `koseYaricaplari`de.
              ⚠️ Bir ayda uçtaki serinin değeri 0 ise o segment hiç çizilmez ve
              yuvarlama o çubukta görünmez; yığın grafiklerin bilinen sınırı. */}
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
