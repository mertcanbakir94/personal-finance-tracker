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
/**
 * Dar aralıkta ızgara çizgisi sayısı.
 *
 * 🔴 Beş çizgi 1 ₺'lik bir aralığa sıkıştığında ızgara veriden çok kendini
 * gösteriyor (kullanıcı bildirdi, 12 Ağu 2026). Aralık daraldıkça okunacak
 * bilgi de azalıyor; üç çizgi tabanı, ortayı ve tavanı söylüyor, fazlası
 * gürültü.
 */
const DAR_TICK_SAYISI = 3;

/** Eksende yazılacak en çok ondalık — mikro-lira, fiyatın kendi hassasiyeti. */
const EN_COK_HANE = 6;

/** Adımı tam yazmak için gereken ondalık hane — `0,005` → 3, `0,0025` → 4. */
function adimOndaligi(adim: number): number {
  for (let hane = 0; hane < EN_COK_HANE; hane++) {
    const olcekli = adim * 10 ** hane;
    if (Math.abs(olcekli - Math.round(olcekli)) < 1e-9 * Math.max(1, olcekli)) return hane;
  }
  return EN_COK_HANE;
}

/**
 * Ekseni kur: alan, tick'ler, biçim ve genişlik.
 *
 * 🔴 TICK'LER YUVARLAK DEĞERLERE OTURUYOR (17 Ağu 2026). Önceki kurgu alanı
 * ham veriden veriyordu (`domain={[enAz − pay, enCok + pay]}`) ve bölmeyi
 * Recharts'a bırakıyordu; ekranda çıkan şey `40,9 B · 90,9 B · 140,9 B ·
 * 190,9 B · 230,6 B` idi. Hiçbiri yuvarlak değil, üstelik ritim de bozuk
 * (50 · 50 · 50 · **39,7**) çünkü Recharts son tick'i alan sınırına kırpıyor.
 *
 * Artık alanı `lib/eksen.ts` yuvarlak adımın katlarına genişletiyor, tick'leri
 * de biz veriyoruz. Y'nin 0'dan başlamama kuralı korunuyor — yuvarlanan şey
 * alanın kendisi değil ADIM.
 *
 * 🔴 BİÇİM KARARI DA ARTIK ADIMDAN. Eskiden ham aralıktan türüyordu; adım
 * yuvarlandığı için ikisi ayrışabiliyordu. Tek doğru soru şu: iki komşu tick'i
 * ayırmak için kaç hane gerekiyor — cevabı adımın kendisi veriyor.
 */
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
  /* Kompakt biçim hangi birimde yazacaksa adım da o birimde ölçülmeli:
     "2,85 Mn"de bir ondalık 100 bin ₺, "11,3 B"de 100 ₺ demek. */
  const birim = buyukluk >= 1e9 ? 1e9 : buyukluk >= 1e6 ? 1e6 : buyukluk >= 1e3 ? 1e3 : 1;

  /* Önce beş tick'le dene. Adım kompakt biçimin ayrıştıramayacağı kadar küçük
     kalıyorsa (birimin yüzde birinden az) hem düz sayıya hem üç tick'e
     düşülüyor — ikisi aynı kararın parçası. */
  const genisAlan = eksenAlani(enAzTl, enCokTl, PAY_ORANI, TICK_SAYISI);
  const kompaktYeter = genisAlan.adim / birim >= 0.01;
  const alan = kompaktYeter ? genisAlan : eksenAlani(enAzTl, enCokTl, PAY_ORANI, DAR_TICK_SAYISI);

  /* Düz sayıda ondalık, tick adımından: adım 1 ₺'nin üstündeyse kuruş hanesi
     bilgi taşımıyor, altındaysa iki tick'i ayıran tek şey o.
     🔴 KURUŞ TABAN, TAVAN DEĞİL (29 Eyl 2026, grafik testi). Fon fiyatı
     1,31–1,33 ₺ arasında oynarken adım 0,005 ₺ çıkıyor; iki haneyle üç tick
     de "1,32" yazıyordu. Hane sayısı adımın kendi ondalığından geliyor. */
  const duzBasamak =
    alan.adim >= 1 ? adimOndaligi(alan.adim) : Math.max(2, adimOndaligi(alan.adim));

  /* 🔴 Bin ₺'nin altında kompakt biçim hiçbir şeyi kısaltmıyor (ek yok) ama
     sondaki sıfırı yutuyordu: fon ekseni "1,29 · 1,3 · 1,31" yazıyordu
     (29 Eyl 2026, grafik testi). Orada düz sayı, sabit haneyle.
     Kompakt hane de adımdan: 250 ₺'lik adım tek haneyle "5,3 B · 5,8 B"
     basıyordu — gerçekte 5,25 ve 5,75 B. */
  const kompaktBasamak = Math.max(1, adimOndaligi(alan.adim / birim));
  const bicimle =
    kompaktYeter && birim > 1
      ? (v: number) => kompakt(v / 100, kompaktBasamak)
      : (v: number) => eksenSayisi(v / 100, duzBasamak);

  /* Genişlik BÜTÜN tick'lerden ölçülüyor, yalnızca uçlardan değil: yuvarlanmış
     alanda en uzun etiket ortada olabiliyor. `bicimle` kuruş bekliyor, TL
     değerleri ölçüm için geri kuruşa çevriliyor. */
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

  /* Y ekseni önce hesaplanıyor: genişliği X ekseninin sığan etiket sayısını da
     belirliyor (çizim alanı = kap − Y ekseni − sağ pay). */
  const {
    bicimle: eksenBicimi,
    genislik: yEkseni,
    alt: eksenAlt,
    ust: eksenUst,
    tickler,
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

            {/* Yalnızca yatay ızgara — dikey çizgiler veriyle yarışıyor.

                🔴 `syncWithTicks` ŞART. Recharts varsayılanda ızgarayı tick'lerden
                BAĞIMSIZ üretiyor ve alanın iki ucuna birer çizgi daha ekliyor:
                ölçüldü, dört etiketin yanında altı çizgi vardı ve uçlardaki
                aralıklar 14px ile 47px'e düşüyordu (diğerleri 77px). Etiketsiz,
                ritmi bozan iki çizgi — ızgaranın işi veriyi okutmak, kendini
                göstermek değil. Bu bayrak ızgarayı tick listesine kilitliyor. */}
            <CartesianGrid vertical={false} stroke="var(--grafik-izgara)" syncWithTicks />
            <XAxis
              dataKey="etiket"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--grafik-eksen)", fontSize: 12 }}
              interval={atlama}
              dy={6}
            />
            {/*
              🔴 `ticks` AÇIKÇA VERİLİYOR, `tickCount` DEĞİL. `tickCount` bir
              DİLEK: Recharts alanı kendi bölüyor ve son tick'i sınıra kırpıyor,
              o yüzden hem yuvarlak olmayan hem eşit aralıklı olmayan bir eksen
              çıkıyordu (`40,9 · 90,9 · 140,9 · 190,9 · 230,6 B`).

              Alan veriye SIKI kalıyor (Y 0'dan başlamaz — AGENTS), tick'ler
              onun İÇİNDEKİ yuvarlak değerlere düşüyor. Bu yüzden en üstteki
              tick alanın tam tepesinde değil; olması da gerekmiyor — Apple'ın
              Stocks grafiğinde de ızgara uçlara değil yuvarlak değerlere oturur.

              Değerler kuruş — alan TL hesaplanıp burada geri çevriliyor.
            */}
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
