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

/**
 * Y ekseninin BİÇİMİ, genişliği ve ızgara çizgisi sayısı — hepsi aralıktan.
 *
 * 🔴 DAR ARALIKTA KOMPAKT BİÇİM BIRAKILIYOR.
 *
 * Kompakt gösterimin bir tabanı var: "B" bin demek, dolayısıyla bir ondalık
 * 100 ₺. Günlük pencerede portföy 11.386,86 → 11.387,81 ₺ oynuyor; kompakt
 * kalmak dört ondalık istiyordu ve eksen `11,3879 B` yazıyordu — sayı gibi
 * değil hata gibi okunuyor (kullanıcı bildirdi, 12 Ağu 2026). Aynı değer düz
 * yazılınca `11.386,86`: daha kısa, tam ve tereddütsüz.
 *
 * Sıra: geniş aralık → `11,3 B` · orta → `2,85 Mn` · dar → `11.386,86`.
 *
 * 🔴 ÖNCEKİ DENEME — "aralık daraldıkça ondalık ekle" — YETMEDİ. Basamağı
 * artırmak sayıyı ayrıştırıyordu ama okunur yapmıyordu; sorun hassasiyet değil,
 * yanlış birimdi.
 *
 * 🔴 GENİŞLİK TABAN, SABİT DEĞİL. `Y_EKSEN_GENISLIK` alt alta duran grafiklerin
 * çizim alanı hizalı kalsın diye ortak (`seri.ts`). Uzun etiketi kırpmak
 * `11.386,86`yı `11.38…` yapardı; genişleme yalnızca gerçekten gerektiğinde
 * oluyor, normal aralıklarda hizalama bozulmuyor.
 */
/** Normal aralıkta ızgara çizgisi sayısı — Recharts varsayılanı. */
const TICK_SAYISI = 5;
/**
 * Dar aralıkta ızgara çizgisi sayısı.
 *
 * 🔴 Beş çizgi 1 ₺'lik bir aralığa sıkıştığında ızgara veriden çok kendini
 * gösteriyor (kullanıcı bildirdi, 12 Ağu 2026). Aralık daraldıkça okunacak
 * bilgi de azalıyor; üç çizgi tabanı, ortayı ve tavanı söylüyor, fazlası
 * gürültü.
 */
const DAR_TICK_SAYISI = 3;

function eksenOlcegi(
  enAzTl: number,
  enCokTl: number,
): { bicimle: (v: number) => string; genislik: number; tickSayisi: number } {
  const aralik = enCokTl - enAzTl;
  const buyukluk = Math.max(Math.abs(enAzTl), Math.abs(enCokTl));
  /* Kompakt biçim hangi birimde yazacaksa adım da o birimde ölçülmeli:
     "2,85 Mn"de bir ondalık 100 bin ₺, "11,3 B"de 100 ₺ demek. */
  const birim = buyukluk >= 1e9 ? 1e9 : buyukluk >= 1e6 ? 1e6 : buyukluk >= 1e3 ? 1e3 : 1;
  const adim = aralik / birim / (TICK_SAYISI - 1);

  /* Kompakt biçimin ayrıştırabildiği en küçük adım: iki ondalık = birimin
     yüzde biri. Bunun altında düz sayıya geçiliyor. */
  const kompaktYeter = adim >= 0.01;
  const tickSayisi = kompaktYeter ? TICK_SAYISI : DAR_TICK_SAYISI;

  /* Düz sayıda ondalık, tick adımından: adım 1 ₺'nin üstündeyse kuruş hanesi
     bilgi taşımıyor, altındaysa iki tick'i ayıran tek şey o. */
  const duzBasamak = aralik / (DAR_TICK_SAYISI - 1) >= 1 ? 0 : 2;

  const bicimle = kompaktYeter
    ? (v: number) => kompakt(v / 100, adim >= 0.1 ? 1 : 2)
    : (v: number) => eksenSayisi(v / 100, duzBasamak);

  /* `bicimle` kuruş bekliyor; ölçüm için TL değerleri geri kuruşa çevriliyor. */
  const enUzun = Math.max(bicimle(enAzTl * 100).length, bicimle(enCokTl * 100).length);
  return { bicimle, genislik: Math.max(Y_EKSEN_GENISLIK, enUzun * KARAKTER_PX + 10), tickSayisi };
}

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

  /* Y ekseni önce hesaplanıyor: genişliği X ekseninin sığan etiket sayısını da
     belirliyor (çizim alanı = kap − Y ekseni − sağ pay). */
  const {
    bicimle: eksenBicimi,
    genislik: yEkseni,
    tickSayisi,
  } = eksenOlcegi(enAz / 100, enCok / 100);

  /*
   * Sığan etiket sayısı = çizim alanı ÷ (etiket eni + boşluk).
   * Ölçüm gelmeden önce güvenli bir tahminle başlıyoruz; `ResizeObserver`
   * ilk karede gerçek değeri getiriyor.
   */
  const cizimGenisligi = Math.max(0, genislik - yEkseni - SAG_PAY);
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
              width={yEkseni}
              domain={[enAz - pay, enCok + pay]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
              tickCount={tickSayisi}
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
