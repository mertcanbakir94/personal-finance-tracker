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
import { kompakt } from "@/lib/bicimle";
import { Ipucu } from "./ipucu";
import { GRAFIK_YUKSEKLIK, Y_EKSEN_GENISLIK } from "./seri";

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

/** Çizim alanının sağında bırakılan pay — son etiket kartın dışına taşmasın. */
const SAG_PAY = 14;

export interface AlanNoktasi {
  /** X ekseninde görünecek etiket (ör. "Oca") */
  etiket: string;
  /** Kuruş */
  deger: number;
}

/** 12px SF Pro'da bir karakterin ortalama genişliği — etiket eni kestirimi. */
const KARAKTER_PX = 7;

/**
 * İki etiket arasında bırakılacak en az boşluk.
 *
 * 16'dan 10'a indirildi: ölçümde "20 Tem" gerçekte 39px kaplıyor, eski
 * hesap ona 58px'lik yuva ayırıyordu ve 329px'lik kartta Aylık görünüm 3
 * etikete düşüyordu (istenen 4–8).
 */
const ETIKET_ARASI_PX = 10;

/** Ölçüm gelmeden önceki tahmin — ilk boyamada eksen boş kalmasın. */
const OLCUMSUZ_ETIKET = 6;

/** Etiket sayısının alt ve üst sınırı. Altı okunmaz, üstü kalabalık. */
const EN_AZ_ETIKET = 2;
const EN_COK_ETIKET = 12;

interface AlanGrafikProps {
  veri: readonly AlanNoktasi[];
  /** Seri adı — ipucunda görünür */
  seriAdi?: string;
  renk?: string;
  yukseklik?: number;
  /**
   * Sabit yükseklik yerine KABI doldurur.
   *
   * Kart ızgarada yanındaki komşusu kadar uzuyor; grafik 240px'de sabit
   * kalınca altında ölü alan kalıyordu. Esnek modda kap `flex-1` ile büyüyor,
   * grafik onunla birlikte. Taban yine 240px — kart kısaldığında eksenler
   * üst üste binmesin.
   */
  esnek?: boolean;
  /**
   * En uzun X etiketinin karakter sayısı.
   *
   * Grafik kaç etiketin sığacağını kendi genişliğini ölçüp buradan kestiriyor.
   * Sabit bir sayı kullanılamaz: "Pzt" (3) ile "5 Tem" (5) aynı yeri kaplamaz,
   * aynı sayı birinde seyrek diğerinde üst üste binmiş çıkardı.
   */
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

  /*
   * Kaç etiketin sığdığı KABIN genişliğine bağlı, ekranınkine değil: aynı
   * grafik masaüstünde 546px, 1029px'lik pencerede 329px, mobilde 287px
   * kaplıyor. Medya sorgusu bu üçünü ayırt edemezdi.
   */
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
  const pay = (enCok - enAz || Math.abs(enCok) || 1) * PAY_ORANI;

  /*
   * Sığan etiket sayısı = çizim alanı ÷ (etiket eni + boşluk).
   * Ölçüm gelmeden önce güvenli bir tahminle başlıyoruz; `ResizeObserver`
   * ilk karede gerçek değeri getiriyor.
   */
  const cizimGenisligi = Math.max(0, genislik - Y_EKSEN_GENISLIK - SAG_PAY);
  const etiketPx = etiketUzunlugu * KARAKTER_PX + ETIKET_ARASI_PX;
  const sigan =
    genislik === 0
      ? OLCUMSUZ_ETIKET
      : Math.min(EN_COK_ETIKET, Math.max(EN_AZ_ETIKET, Math.floor(cizimGenisligi / etiketPx)));

  /*
   * 🔴 Adım, mümkünse SON İNDEKSİ TAM BÖLEN bir sayıya yuvarlanıyor.
   *
   * Recharts tick'leri 0'dan başlayıp adım adım ilerletiyor; adım son indeksi
   * bölmüyorsa serinin SON noktası etiketsiz kalıyor. Aylık görünümde eksen
   * "9 Tem … 31 Tem" diye bitiyordu — bugünün tarihi, yani kullanıcının en çok
   * baktığı nokta hiç yazmıyordu (ölçüldü).
   *
   * Bölen bulmak etiket sayısını yarıdan fazla düşürüyorsa vazgeçiliyor: son
   * etiketi kazanmak için ekseni boşaltmak kötü bir takas.
   */
  const sonIndeks = veri.length - 1;
  const idealAdim = Math.max(1, Math.ceil(sonIndeks / Math.max(1, sigan - 1)));

  let bolenAdim = idealAdim;
  while (bolenAdim < sonIndeks && sonIndeks % bolenAdim !== 0) bolenAdim++;

  const bolenEtiketSayisi = Math.floor(sonIndeks / bolenAdim) + 1;
  const yeterli = bolenEtiketSayisi >= Math.max(3, Math.floor(sigan / 2));

  /* Recharts `interval` "atlanacak nokta sayısı" istiyor, gösterilecek değil. */
  const atlama = Math.max(0, (yeterli ? bolenAdim : idealAdim) - 1);

  /*
   * Dar aralıkta Y ekseni iki ondalığa geçiyor. Günlük net servet görünümünde
   * aralık 2,73–2,85 Mn; tek ondalıkla beş tick'ten üçü birden "2,8 Mn"
   * basıyor ve eksen hiçbir şey söylemiyordu (ölçüldü). Eşik %20: bunun
   * üstündeki aralıklarda ikinci hane yalnızca gürültü.
   */
  const eksenBasamagi = enCok !== 0 && (enCok - enAz) / Math.abs(enCok) < 0.2 ? 2 : 1;

  return (
    /*
     * ResponsiveContainer ilk render'da 0px döner; bir yükseklik verilmek
     * zorunda. Esnek modda bunu `flex-1` + `min-height` sağlıyor: kap büyürse
     * grafik büyüyor, kart kısaldığında taban devreye giriyor ve CLS yine
     * oluşmuyor.
     */
    <div
      ref={kapRef}
      className={esnek ? "relative flex-1" : undefined}
      style={esnek ? { minHeight: GRAFIK_YUKSEKLIK } : { height: yukseklik }}
    >
      {/*
       * 🔴 Esnek modda iç katman MUTLAK konumlu.
       *
       * `ResponsiveContainer` kendine `height: 100%` yazıyor ve yüzde, ebeveynin
       * `height`'ına göre çözülüyor — `min-height`'a göre değil. Kap `flex-1` +
       * `min-height` ile 240px'e ulaşsa bile hesaplanmış `height` hâlâ `auto`
       * olduğu için grafik 0px kalıyordu (ölçüldü: kap 240, grafik 0).
       * `absolute inset-0` kesin bir yükseklik veriyor ve yüzde çözülüyor.
       */}
      <div className={esnek ? "absolute inset-0" : "h-full"}>
        <ResponsiveContainer width="100%" height="100%">
          {/* right: son X etiketi son noktada ortalanır; 4px'te "Ağu"nun yarısı
            kartın dışına taşıyordu. Yarım etiket genişliği kadar pay bırakılır. */}
          <AreaChart data={[...veri]} margin={{ top: 4, right: SAG_PAY, bottom: 0, left: 0 }}>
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
              interval={atlama}
              dy={6}
            />
            <YAxis
              width={Y_EKSEN_GENISLIK}
              domain={[enAz - pay, enCok + pay]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
              tickFormatter={(v: number) => kompakt(v / 100, eksenBasamagi)}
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
    </div>
  );
}
