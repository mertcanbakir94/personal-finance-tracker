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

/** Ağ beklemesinin üst sınırı. Sayfa yükünü tek bir yavaş servise bağlamıyoruz. */
const ZAMAN_ASIMI_MS = 6000;

/** Önbellek ömrü. Truncgil'in yayımlanmış bir kotası yok; kibar davranıyoruz. */
const ONBELLEK_SN = 300;

const TRUNCGIL_URL = "https://finans.truncgil.com/v4/today.json";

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
/**
 * Kaynağın BİLİNÇLİ reddi — HTTP 4xx/5xx.
 *
 * Ağ katmanı hatasından ayrı tutuluyor çünkü ikisine verilecek cevap farklı:
 * soket koptuysa yeniden denemek işe yarar, sunucu 429 döndüyse yalnızca yük
 * bindirir.
 */
class KaynakReddi extends Error {}

/** Tek deneme. Retry kararı `truncgil()`de. */
async function truncgilIstek(taze: boolean): Promise<{
  kalem: (kod: string) => TruncgilKalem | null;
  zaman: string | null;
}> {
  const yanit = await fetch(TRUNCGIL_URL, {
    signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    headers: { accept: "application/json" },
    ...(taze ? { cache: "no-store" as const } : { next: { revalidate: ONBELLEK_SN } }),
  });
  if (!yanit.ok) throw new KaynakReddi(`${TRUNCGIL_URL} → HTTP ${yanit.status}`);

  const ham = (await yanit.json()) as Record<string, unknown>;
  const hamZaman = typeof ham.Update_Date === "string" ? ham.Update_Date : null;

  return {
    kalem: (kod) => {
      const k = ham[kod];
      return k !== null && typeof k === "object" ? (k as TruncgilKalem) : null;
    },
    zaman: gecerliZaman(hamZaman === null ? null : `${hamZaman.replace(" ", "T")}+03:00`),
  };
}

/**
 * 🔴 ÖLÜ KEEP-ALIVE SOKETİNE KARŞI TEK RETRY.
 *
 * Bildirilen hata: *"canlı piyasa verilerinde … sıfırlanma durumu var … her
 * seferinde yenile yapmak gerekiyor."* Kullanıcı bunu tema değişimiyle
 * ilişkilendirmişti; tema tamamen istemcide yaşıyor (`lib/tema.ts` —
 * localStorage + `data-tema`) ve sunucuya hiç dokunmuyor. Gerçek tetikleyici
 * **bekleme süresi**: başka bir ekranda oyalanıp Özet'e dönmek.
 *
 * Sunucu logundan yakalandı:
 *
 *   TypeError: fetch failed
 *     [cause] SocketError: other side closed  (UND_ERR_SOCKET)
 *     remoteAddress: 185.149.103.198 · bytesWritten: 204 · bytesRead: 0
 *
 * Node'un `undici` istemcisi keep-alive bağlantı havuzu tutuyor. Truncgil boşta
 * bekleyen soketi kapatıyor ama havuz bunu bilmiyor; sonraki istek ölü sokete
 * yazılıyor (204 bayt gitti, 0 bayt geldi) ve bağlantı kopuyor. `curl` ile
 * yeniden üretilemedi çünkü o her seferinde yeni bağlantı açıyor — kaynağın
 * kendisi sağlıklı (ölçüldü: 8/8 başarılı, 30–40 ms).
 *
 * Ölçülen etki: önbellek soğukken ilk çağrı **0/6** kalemle dönüyordu, hemen
 * ardındakiler **6/6**. Yani hata tam da ağa çıkılan anda oluyor; önbellek
 * doluyken görünmüyor, 300 sn dolup yeniden çıkılınca geri geliyor.
 *
 * İkinci deneme havuzdan yeni bağlantı alıyor ve geçiyor. `KaynakReddi`
 * TEKRARLANMIYOR: sunucu bilinçli reddettiyse (429, 5xx) hemen yeniden sormak
 * yalnızca yük bindirir. İkinci deneme de düşerse hata yukarı gidiyor ve
 * `piyasaVerisi` bugünkü davranışına — "fiyat yok" satırları — düşüyor.
 */
async function truncgil(taze: boolean): Promise<{
  kalem: (kod: string) => TruncgilKalem | null;
  zaman: string | null;
}> {
  try {
    return await truncgilIstek(taze);
  } catch (hata) {
    if (hata instanceof KaynakReddi) throw hata;
    return await truncgilIstek(taze);
  }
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

  let pano: Awaited<ReturnType<typeof truncgil>> | null = null;
  try {
    pano = await truncgil(taze);

    /*
     * 🔴 ÖNBELLEK "ESKİ AMA SUNULABİLİR" DÖNEBİLİYOR (29 Eyl 2026, ölçüldü).
     * Next'in veri önbelleği `revalidate`i stale-while-revalidate olarak
     * uyguluyor: süresi dolmuş kayıt SUNULUYOR, tazelemesi arka planda
     * yapılıyor. Seyrek açılan bir kişisel uygulamada bu, günün ilk
     * açılışında kaydın ne kadar eski olursa olsun gösterilmesi demek —
     * kart "USD 48,10 ₺ · 35 gün önce" gösterirken kaynak 49,00'ı veriyordu.
     * Rozet dürüsttü ama rakam bayattı ve yenilemeye basmak gerekiyordu.
     *
     * Çözüm: kaydın KENDİ zaman damgasına bakmak. Önbellek ömrünün iki
     * katından eskiyse bir kez canlı çekiliyor; o da düşerse elimizdeki bayat
     * pano rozetiyle birlikte gösteriliyor (hiç göstermemekten iyi).
     */
    const zamanMs = pano.zaman === null ? Number.NaN : new Date(pano.zaman).getTime();
    const bayat = !(Date.now() - zamanMs <= ONBELLEK_SN * 2 * 1000);
    if (!taze && bayat) {
      const onbellekten = pano;
      pano = await truncgil(true).catch(() => onbellekten);
    }
  } catch {
    /*
     * Kaynak düştü. Kart yine de altı satırıyla çiziliyor, hepsi "fiyat yok"
     * diyor — boş bir kart göstermek kullanıcıya neyin eksik olduğunu
     * anlatmazdı.
     */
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
        ? { not: "Kaynak bu sembol için değer döndürmedi.", notTonu: "hata" as const }
        : {}),
    };
  });

  kalemler.push(spotAltin(pano.kalem("GRA"), pano.kalem("USD"), pano.zaman));

  return { kalemler, alindi };
}
