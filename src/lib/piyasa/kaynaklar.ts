import "server-only";

import type { PiyasaKalemi, PiyasaSonucu } from "./tipler";

/**
 * Canlı piyasa kaynağı — adaptör katmanı.
 *
 * 🔴 **Neden adaptör:** araştırma notu (`01-arastirma/teknik/…:546`) bu
 * servisler için "ücretsiz servisler kaybolabilir — adapter katmanı yaz"
 * diyor ve haklı: TEFAS 2026'da eski API'yi tamamen kapattı, EVDS
 * evds2→evds3'e taşındı. Kaynak değiştiğinde yalnızca bu dosya değişsin.
 *
 * 🔴 **`server-only`:** bu modül istemciye SIZAMAZ. Şu an anahtar taşımıyor
 * ama bir gün taşırsa (ör. ücretli bir fiyat kaynağı) yanlış bir import onu
 * tarayıcı paketine indirirdi; sınır ileride değil şimdi konuyor.
 *
 * 🔴 **TEK KAYNAK.** Önce spot altın ayrı bir servisten (gold-api) çekiliyordu;
 * fiyatı doğruydu ama günlük değişim alanı yoktu ve o satır deltasız kalıyordu.
 * Değişimi başka beslemeden alıp fiyatın yanına yazmak iki kaynağı tek satırda
 * karıştırmak olurdu — ikisi günü farklı kapattığında satır sessizce yalan
 * söyler. Çözüm: ons fiyatını da BU kaynaktan türetmek (aşağıda).
 */

/** Tek denemenin üst sınırı. Kaynak sağlıklıyken 30–100 ms'de dönüyor. */
const DENEME_ZAMAN_ASIMI_MS = 3000;

/**
 * Bütün denemelerin toplam bütçesi. Sayfa bu veriyi beklerken çiziliyor;
 * kaynak bozukken kullanıcıyı saniyelerce bekletmektense son iyi veriyi
 * göstermek daha iyi.
 */
const TOPLAM_BUTCE_MS = 2500;

/** Denemeler arası bekleme (ms) — artan. İlk deneme beklemesiz. */
const BEKLEMELER_MS = [300, 900] as const;

/**
 * Bellekteki panonun ömrü. Truncgil'in yayımlanmış bir kotası yok; kibar
 * davranıyoruz. Kullanıcı Yenile'ye basarsa (`taze`) atlanıyor.
 *
 * ⚠️ Bir dakika, beş değil: çekip-yenile (`router.refresh()`) sayfayı
 * `taze` OLMADAN yeniden çiziyor. Uzun ömürde aşağı çekmek fiyatları
 * tazelemez, kullanıcı hareketin işe yaramadığını düşünürdü.
 */
const ONBELLEK_MS = 60_000;

const TRUNCGIL_URL = "https://finans.truncgil.com/v4/today.json";

/**
 * Aynı sağlayıcının eski ucu — YEDEK. Ölçümde (16 Ara 2026, 58 istek) hiç
 * düşmedi ama v4ten seyrek tazeleniyor (ölçümde 15 dk), BIST 100 içermiyor ve sayıları Türkçe
 * metin olarak veriyor ("6.104,17", "%-0,01"). Yalnızca v4 bütçesi içinde
 * cevap vermezse kullanılıyor; satırların zamanı v3'ün kendi zamanı, yani
 * tazelik rozeti verinin yaşını dürüstçe gösteriyor.
 */
const TRUNCGIL_YEDEK_URL = "https://finans.truncgil.com/v3/today.json";

/** v4 kodu → v3 anahtarı. Listede olmayan (BIST 100) yedekte yok. */
const YEDEK_ANAHTAR: Readonly<Record<string, string>> = {
  USD: "USD",
  EUR: "EUR",
  GBP: "GBP",
  GRA: "gram-altin",
};

/** Bir troy ons kaç gram. Gram altın ↔ ons dönüşümünün sabiti. */
const ONS_GRAM = 31.1035;

const KAYNAK = "Serbest piyasa · Truncgil";

/**
 * 🔴 Sıfırı ve sayı olmayanı `null`'a çevirir.
 *
 * Truncgil'in `ONS` alanı gerçekten `0` dönüyor (9 Ağu 2026'da ölçüldü) —
 * zaten bu yüzden ons fiyatını ondan okumuyor, türetiyoruz. Ham değeri geçiren
 * bir adaptör ekrana "0,00 $" basar; kullanıcı bunu fiyat sanır. Piyasada
 * sıfır fiyat diye bir şey yok — sıfır "veri yok" demektir.
 */
function sayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger === 0) return null;
  return deger;
}

/** Yüzde → oran. `2.59` → `0.0259`. Sıfır GEÇERLİ bir değişimdir, elenmez. */
function oran(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger)) return null;
  return deger / 100;
}

/** ISO metni geçerliyse döndürür, değilse `null` — bozuk tarih rozete düşmesin. */
function gecerliZaman(metin: string | null): string | null {
  if (metin === null) return null;
  return Number.isNaN(new Date(metin).getTime()) ? null : metin;
}

interface TruncgilKalem {
  Buying?: unknown;
  Selling?: unknown;
  Change?: unknown;
}

/** Satış fiyatı; yoksa alışa düşer. Kullanıcı almak istediğinde ödeyeceği rakam. */
function fiyat(kalem: TruncgilKalem | null): number | null {
  return sayiVeyaNull(kalem?.Selling) ?? sayiVeyaNull(kalem?.Buying);
}

/**
 * Truncgil serbest piyasa panosu.
 *
 * `Update_Date` saat dilimi TAŞIMIYOR ("2026-08-09 14:57:01"). Türkiye saati
 * kabul edip +03:00 ekliyoruz; olduğu gibi `new Date()`'e vermek sunucunun
 * saat dilimine göre yorumlanır ve Vercel'de (UTC) üç saat geriye kayardı.
 */
/** Çözülmüş ve doğrulanmış pano. */
interface Pano {
  kalem: (kod: string) => TruncgilKalem | null;
  zaman: string | null;
  /** v3 yedeğinden mi geldi. */
  yedek: boolean;
}

/** Ham JSON'dan kalem okuyucu kurar. v4 ve v3 burada ayrışıyor. */
type KalemOkuyucu = (kayit: Record<string, unknown>) => (kod: string) => TruncgilKalem | null;

const v4Okuyucu: KalemOkuyucu = (kayit) => (kod) => {
  const k = kayit[kod];
  return k !== null && typeof k === "object" ? (k as TruncgilKalem) : null;
};

/**
 * Türkçe sayı metni → sayı. "6.104,17" → 6104.17, "%-0,01" → -0.01.
 * Çözülemeyen değer `undefined` — aşağıdaki `sayiVeyaNull`/`oran` onu zaten
 * "veri yok" sayıyor.
 */
function trSayi(deger: unknown): number | undefined {
  if (typeof deger === "number") return deger;
  if (typeof deger !== "string") return undefined;
  const temiz = deger.replace("%", "").replaceAll(".", "").replace(",", ".").trim();
  if (temiz === "") return undefined;
  const sayi = Number(temiz);
  return Number.isFinite(sayi) ? sayi : undefined;
}

const v3Okuyucu: KalemOkuyucu = (kayit) => (kod) => {
  const anahtar = YEDEK_ANAHTAR[kod];
  const k = anahtar === undefined ? null : kayit[anahtar];
  if (k === null || typeof k !== "object") return null;
  const ham = k as Record<string, unknown>;
  return { Buying: trSayi(ham.Buying), Selling: trSayi(ham.Selling), Change: trSayi(ham.Change) };
};

/**
 * Kaynağın BİLİNÇLİ reddi — HTTP 4xx (429 dâhil). Tekrar sormak düzeltmez,
 * yalnızca yük bindirir; hemen vazgeçiliyor. 5xx bundan ayrı: sunucu o an
 * hazır değil demek, geçici sayılıyor.
 */
class KaynakReddi extends Error {}

/** Gövde geldi ama kullanılamaz: yarım JSON ya da beklenen kalemler yok. */
class BozukYanit extends Error {}

const bekle = (ms: number) => new Promise<void>((coz) => setTimeout(coz, ms));

/**
 * Tek deneme. Gövde `json()` ile değil METİN olarak okunup elle çözülüyor:
 * bozukluk `BozukYanit` olarak sınıflansın, yeniden denensin.
 *
 * `cache: "no-store"` — Next'in veri önbelleği KULLANILMIYOR. Önbellek
 * yanıtı çözülmeden, HAM saklıyor; yarım gelen bir gövde 200 döndüğü için
 * olduğu gibi kaydediliyor ve ömrü boyunca her açılışta aynı hata
 * tekrarlanıyordu. Önbellek artık aşağıda, yalnızca DOĞRULANMIŞ panoyu tutuyor.
 */
async function truncgilIstek(url: string, okuyucu: KalemOkuyucu): Promise<Pano> {
  const yanit = await fetch(url, {
    signal: AbortSignal.timeout(DENEME_ZAMAN_ASIMI_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (yanit.status >= 400 && yanit.status < 500) {
    throw new KaynakReddi(`HTTP ${yanit.status}`);
  }
  if (!yanit.ok) throw new Error(`HTTP ${yanit.status}`);

  const metin = await yanit.text();
  let ham: unknown;
  try {
    ham = JSON.parse(metin);
  } catch {
    throw new BozukYanit(`yarım JSON (${metin.length} bayt)`);
  }
  if (ham === null || typeof ham !== "object") throw new BozukYanit("gövde nesne değil");

  const kayit = ham as Record<string, unknown>;
  const kalem = okuyucu(kayit);
  // Dolar yoksa pano işe yaramaz (ons da ondan türüyor) — geçici sayılıyor
  if (fiyat(kalem("USD")) === null) throw new BozukYanit("USD kalemi yok");

  const hamZaman = typeof kayit.Update_Date === "string" ? kayit.Update_Date : null;
  return {
    kalem,
    zaman: gecerliZaman(hamZaman === null ? null : `${hamZaman.replace(" ", "T")}+03:00`),
    yedek: okuyucu === v3Okuyucu,
  };
}

/** Hata zincirindeki ilk `code` — `fetch failed`ın asıl sebebi `cause`ta. */
function hataOzeti(hata: unknown): string {
  const parcalar: string[] = [];
  let simdiki: unknown = hata;
  for (let d = 0; d < 3 && simdiki instanceof Error; d++) {
    const kod = (simdiki as Error & { code?: unknown }).code;
    parcalar.push(typeof kod === "string" ? `${simdiki.message} [${kod}]` : simdiki.message);
    simdiki = simdiki.cause;
  }
  return parcalar.join(" ← ") || String(hata);
}

/**
 * 🔴 KAYNAK SIK SIK GEÇİCİ OLARAK BOZUK (16 Ara 2026, ölçüldü).
 *
 * Bildirilen: *"Bazen piyasa verilerini alırken hata veriyor ilk
 * yenilemede."* 3 saniye arayla 58 istekte v4 uç noktası **10 kez** düştü:
 *
 *   · 6 × `UND_ERR_SOCKET` "other side closed" — art arda ~15 sn.
 *   · 4 × YARIM JSON: HTTP 200, gövde ~6.730 baytta kesik (tam hâli
 *     ~6.900). Kaynak dosyayı yerinde yeniden yazarken okunuyor gibi;
 *     bir ölçümde aynı bozuk gövde 25+ sn sürdü.
 *
 * Önceki savunma tek bir ANINDA yeniden denemeydi (ölü keep-alive soketi
 * için yazılmıştı, o vaka hâlâ kapsanıyor). İkisine de yetmiyordu: ikinci
 * deneme aynı bozuk dosyaya çarpıyor, pano "fiyat yok"a düşüyordu.
 *
 * Şimdi: artan beklemeyle birkaç deneme, toplam `TOPLAM_BUTCE_MS` içinde;
 * olmazsa aynı sağlayıcının v3 ucu (`TRUNCGIL_YEDEK_URL`); o da olmazsa
 * `piyasaVerisi` bellekteki son iyi panoya düşüyor.
 *
 * ⚠️ Bellek yedeği tek başına yetmiyordu: Vercel'de soğuk başlayan bir
 * örneğin belleği boş — "ilk yenilemede hata" tam olarak bu. v3 ise her
 * örnekte erişilebilir.
 */
async function truncgil(): Promise<Pano> {
  const bitis = Date.now() + TOPLAM_BUTCE_MS;
  let sonHata: unknown;

  for (let deneme = 0; deneme <= BEKLEMELER_MS.length; deneme++) {
    if (deneme > 0) {
      const ara = BEKLEMELER_MS[deneme - 1] ?? 0;
      if (Date.now() + ara + DENEME_ZAMAN_ASIMI_MS / 2 > bitis) break;
      await bekle(ara);
    }
    try {
      return await truncgilIstek(TRUNCGIL_URL, v4Okuyucu);
    } catch (hata) {
      sonHata = hata;
      console.error(`[piyasa] truncgil ${deneme + 1}. deneme düştü — ${hataOzeti(hata)}`);
      if (hata instanceof KaynakReddi) break;
    }
  }

  try {
    const yedek = await truncgilIstek(TRUNCGIL_YEDEK_URL, v3Okuyucu);
    console.error("[piyasa] v4 düştü, v3 yedeğinden sunuluyor");
    return yedek;
  } catch (hata) {
    console.error(`[piyasa] v3 yedeği de düştü — ${hataOzeti(hata)}`);
    throw sonHata;
  }
}

/**
 * Son DOĞRULANMIŞ pano — süreç belleğinde.
 *
 * İki iş görüyor: (1) `ONBELLEK_MS` boyunca kaynağa tekrar gitmeden sunmak,
 * (2) kaynak düştüğünde "fiyat yok" yerine son iyi veriyi göstermek. İkinci
 * durumda satırların `fiyatZamani` panonun kendi zamanı olduğu için tazelik
 * rozeti verinin yaşını dürüstçe söylüyor.
 *
 * ⚠️ Sunucusuz ortamda her örneğin kendi belleği var; soğuk başlayan bir
 * örnekte bu yedek boş. Kaynak o anda da bozuksa tek çare yeniden denemeler.
 */
let sonIyi: { pano: Pano; alinmaMs: number } | null = null;

/** Panonun kaynak zamanı (ms); bilinmiyorsa en eski sayılır. */
function zamanMs(pano: Pano): number {
  const ms = pano.zaman === null ? Number.NaN : new Date(pano.zaman).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

/** Doğrudan okunan beş satırın tanımı. Sıra ekrandaki sıradır. */
const DOGRUDAN = [
  { anahtar: "usdtry", kod: "USD", sembol: "USD/TRY", ad: "Amerikan doları", bicim: "try" },
  { anahtar: "eurtry", kod: "EUR", sembol: "EUR/TRY", ad: "Euro", bicim: "try" },
  { anahtar: "gbptry", kod: "GBP", sembol: "GBP/TRY", ad: "İngiliz sterlini", bicim: "try" },
  { anahtar: "gramaltin", kod: "GRA", sembol: "Gram altın", ad: "Gram altın", bicim: "try" },
  {
    anahtar: "bist100",
    kod: "XU100",
    sembol: "BIST 100",
    ad: "Borsa İstanbul 100 endeksi",
    bicim: "endeks",
  },
] as const;

const XAU_TASLAK = {
  anahtar: "xauusd",
  sembol: "XAU/USD",
  ad: "Spot altın (ons)",
  bicim: "usd" as const,
  kaynak: `${KAYNAK} · türetilmiş`,
};

const XAU_NOTU =
  "Gram altından türetildi: gram × 31,1035 ÷ USD. Türk serbest piyasasının makasını taşır, uluslararası spot fiyattan ~%0,1 sapabilir.";

/**
 * 🔴 SPOT ALTIN TÜRETİLİYOR, ayrı bir servisten çekilmiyor.
 *
 *   ons = gram × 31,1035 ÷ usd            (karar-gunlugu 2026-08-06'daki formül)
 *   değişim = (1+gram_değişim) / (1+usd_değişim) − 1
 *
 * İkinci satır yaklaşıklık değil, cebir: ons_t/ons_{t−1} sadeleştirildiğinde
 * tam olarak bu çıkıyor. Yani gösterilen fiyat ile gösterilen değişim aynı
 * seriyi anlatıyor — ayrı kaynaklardan birleştirilseydi bu garanti yoktu.
 *
 * Ampirik doğrulama: türetilen %2,41, Truncgil'in kendi `ONS.Change` alanı
 * %2,4 diyor — 0,006 puan fark (9 Ağu 2026). Kaynak gram altını gerçekten bu
 * formülle hesaplıyor.
 */
function spotAltin(
  gram: TruncgilKalem | null,
  usd: TruncgilKalem | null,
  zaman: string | null,
): PiyasaKalemi {
  const gramFiyat = fiyat(gram);
  const usdFiyat = fiyat(usd);

  if (gramFiyat === null || usdFiyat === null) {
    return {
      ...XAU_TASLAK,
      deger: null,
      degisimOrani: null,
      fiyatZamani: null,
      not: "Gram altın ya da dolar kuru alınamadığı için ons fiyatı türetilemedi.",
      notTonu: "hata",
    };
  }

  const gramDegisim = oran(gram?.Change);
  const usdDegisim = oran(usd?.Change);

  return {
    ...XAU_TASLAK,
    deger: (gramFiyat * ONS_GRAM) / usdFiyat,
    /*
     * İki bileşenden biri eksikse değişim de yok. Birini 0 varsaymak sessizce
     * yanlış bir yüzde üretirdi — ki bu kartın en baştaki günahıydı.
     */
    degisimOrani:
      gramDegisim === null || usdDegisim === null ? null : (1 + gramDegisim) / (1 + usdDegisim) - 1,
    fiyatZamani: zaman,
    not: XAU_NOTU,
    notTonu: "bilgi",
  };
}

/**
 * Panonun tamamı.
 *
 * @param taze `true` ise önbellek atlanır (kullanıcı yenile'ye bastı).
 */
export async function piyasaVerisi(taze = false): Promise<PiyasaSonucu> {
  const alindi = new Date().toISOString();

  let pano: Pano | null = null;
  if (!taze && sonIyi && Date.now() - sonIyi.alinmaMs < ONBELLEK_MS) {
    pano = sonIyi.pano;
  } else {
    try {
      const gelen = await truncgil();
      /*
       * Yedek (v3) bellekteki ana kaynak panosundan daha eskiyse onu EZMESİN:
       * v3 daha seyrek tazeleniyor ve BIST 100 taşımıyor. Önbellek zamanı da
       * güncellenmiyor ki bir sonraki istek v4'ü yeniden denesin.
       */
      const eldeki = sonIyi?.pano;
      if (gelen.yedek && eldeki && !eldeki.yedek && zamanMs(eldeki) >= zamanMs(gelen)) {
        pano = eldeki;
      } else {
        pano = gelen;
        sonIyi = { pano, alinmaMs: Date.now() };
      }
    } catch {
      // Ayrıntı `truncgil()` içinde günlüğe yazıldı. Son iyi pano varsa o
      // gösteriliyor; yoksa aşağıda altı satır da "fiyat yok" diyor.
      pano = sonIyi?.pano ?? null;
    }
  }

  if (pano === null) {
    const sebep = "Piyasa kaynağına ulaşılamadı. Yenilemeyi dene.";
    return {
      alindi,
      kalemler: [
        ...DOGRUDAN.map((t) => ({
          anahtar: t.anahtar,
          sembol: t.sembol,
          ad: t.ad,
          bicim: t.bicim,
          kaynak: KAYNAK,
          deger: null,
          degisimOrani: null,
          fiyatZamani: null,
          not: sebep,
          notTonu: "hata" as const,
        })),
        {
          ...XAU_TASLAK,
          deger: null,
          degisimOrani: null,
          fiyatZamani: null,
          not: sebep,
          notTonu: "hata" as const,
        },
      ],
    };
  }

  const kalemler: PiyasaKalemi[] = DOGRUDAN.map((t) => {
    const ham = pano.kalem(t.kod);
    const deger = fiyat(ham);

    return {
      anahtar: t.anahtar,
      sembol: t.sembol,
      ad: t.ad,
      bicim: t.bicim,
      kaynak: KAYNAK,
      deger,
      degisimOrani: deger === null ? null : oran(ham?.Change),
      fiyatZamani: deger === null ? null : pano.zaman,
      ...(deger === null
        ? {
            not: pano.yedek
              ? "Ana kaynağa şu an ulaşılamıyor; yedek kaynakta bu sembol yok."
              : "Kaynak bu sembol için değer döndürmedi.",
            notTonu: "hata" as const,
          }
        : {}),
    };
  });

  kalemler.push(spotAltin(pano.kalem("GRA"), pano.kalem("USD"), pano.zaman));

  return { kalemler, alindi };
}
