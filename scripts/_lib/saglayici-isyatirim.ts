/**
 * BIST hisse kapanışı — İş Yatırım `HisseTekil`.
 *
 * Auth yok, API anahtarı yok, özel header yok. Sembol başına bir GET.
 * Uçlar ve davranışlar 12 Ağu 2026'da canlı ölçüldü:
 * `01-arastirma/veri-kaynaklari/2026-08-12-bist-ve-fon-veri-cekme.md` §2.
 *
 * 🔴 HAM FİYAT SAKLANIR (`HG_KAPANIS`), DÜZELTİLMİŞ DEĞİL (`HGDG_KAPANIS`).
 *
 *    İsimlendirme sezgiye aykırı: "HGDG" öneki asıl alan gibi duruyor ama
 *    geriye dönük DÜZELTİLMİŞ olan odur. Ölçüm: ASELS 2 Oca 2023'te gerçekte
 *    64,60 ₺'den işlem gördü; 25 Ağu 2023'teki 1:1 bedelsizden sonra
 *    `HGDG_KAPANIS` o günü 32,15 ₺ gösteriyor.
 *
 *    Düzeltilmiş seriyi saklamak iki kez yanlış olurdu: (1) geçmiş portföy
 *    değeri yarıya iner, (2) seri her kurumsal aksiyonda yeniden yazıldığı için
 *    aynı günün değeri zamanla DEĞİŞİR. Ham fiyat sabittir.
 *
 *    Düzeltilmiş seri yalnızca kurumsal aksiyon tespitinde kullanılır ve
 *    tabloya hiç girmez (§2.2).
 *
 * ⚠️ Geçersiz sembol HTTP 200 + boş dizi döner — `ok: true`, hata alanı null.
 *    Başarı ölçütü `value.length > 0` (§2.3).
 */

import { geciciMi, hataMetni, istekAt, uyu } from "./ag";
import { gizli } from "./rapor";

/** İstek başına gecikme. Yayımlanmış bir kota yok; kibar davranıyoruz. */
const ISTEKLER_ARASI_MS = 300;

/**
 * Geçici hatayla düşen semboller için tur arası bekleme. Sembol başına değil
 * tur başına bekleniyor: kaynak tamamen düştüyse toplam süre sembol sayısıyla
 * çarpılmasın.
 */
const TUR_BEKLEMELERI_MS = [30_000, 90_000] as const;

const TEMEL_URL =
  "https://www.isyatirim.com.tr/_layouts/15/Isyatirim.Website/Common/Data.aspx/HisseTekil";

/** Kurumsal aksiyon sayılacak en küçük oran sapması. */
const ORAN_ESIGI = 0.001;

/** Hata metinlerinin başı — sembol portföyü ele verdiği için Actions'ta yazılmaz. */
const kaynakEtiketi = (sembol: string): string => gizli(`İş Yatırım ${sembol}`, "İş Yatırım");

export type HisseGunu = {
  sembol: string;
  /** ISO `YYYY-MM-DD` — kaynağın söylediği gün, sistem tarihi DEĞİL */
  price_date: string;
  /** HAM kapanış (`HG_KAPANIS`) */
  kapanis: number;
  /**
   * `HG_KAPANIS / HGDG_KAPANIS`. Tabloya YAZILMAZ — yalnızca bu oranın
   * günden güne kırılması kurumsal aksiyonu ele veriyor.
   */
  oran: number | null;
};

export type KurumsalAksiyonBayragi = {
  sembol: string;
  price_date: string;
  /** 0,5 = adet iki katına çıkmış (1:1 bedelsiz); 0,96 civarı = temettü */
  imaEdilenCarpan: number;
};

type HamGun = {
  HGDG_HS_KODU?: unknown;
  HGDG_TARIH?: unknown;
  HG_KAPANIS?: unknown;
  HGDG_KAPANIS?: unknown;
};

/** `03-08-2026` → `2026-08-03`. Kaynak ISO kullanmıyor. */
function tarihiIsoyaCevir(gunAyYil: string): string {
  const parcalar = gunAyYil.split("-");
  if (parcalar.length !== 3) throw new Error(`İş Yatırım tarihi çözümlenemedi: ${gunAyYil}`);
  const [gg, aa, yyyy] = parcalar;
  return `${yyyy}-${aa}-${gg}`;
}

/** `2026-08-03` → `03-08-2026`. İstek bu biçimi istiyor. */
export function isoyuIsyatirimBicimine(iso: string): string {
  const [yyyy, aa, gg] = iso.split("-");
  return `${gg}-${aa}-${yyyy}`;
}

function pozitifSayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger <= 0) return null;
  return deger;
}

/**
 * Bir sembolün verilen aralıktaki günlük HAM kapanışları.
 *
 * @param baslangic ISO `YYYY-MM-DD`
 * @param bitis     ISO `YYYY-MM-DD`
 */
export async function isyatirimGunluk(
  sembol: string,
  baslangic: string,
  bitis: string,
): Promise<HisseGunu[]> {
  const url =
    `${TEMEL_URL}?hisse=${encodeURIComponent(sembol)}` +
    `&startdate=${isoyuIsyatirimBicimine(baslangic)}` +
    `&enddate=${isoyuIsyatirimBicimine(bitis)}`;

  // Tek deneme — yeniden deneme `isyatirimCoklu`nun turlarında
  const govde = await istekAt(
    kaynakEtiketi(sembol),
    url,
    { headers: { "User-Agent": "finance.mertcanbakir.com" } },
    async (res) => (await res.json()) as { value?: unknown },
    { deneme: 1, zamanAsimiMs: 20_000 },
  );
  const satirlar = Array.isArray(govde.value) ? (govde.value as HamGun[]) : [];

  /* 🔴 Boş dizi HATADIR. Kaynak bunu HTTP 200 ve `ok: true` ile döndürüyor;
     sessizce geçilirse o sembolün fiyatı haftalarca güncellenmez. */
  if (satirlar.length === 0) {
    throw new Error(
      `${kaynakEtiketi(sembol)}: veri yok (HTTP 200, boş dizi). Sembol yanlış ya da işlem görmüyor olabilir.`,
    );
  }

  const gunler: HisseGunu[] = [];
  for (const satir of satirlar) {
    const ham = pozitifSayiVeyaNull(satir.HG_KAPANIS);
    if (typeof satir.HGDG_TARIH !== "string" || ham === null) continue;

    const duzeltilmis = pozitifSayiVeyaNull(satir.HGDG_KAPANIS);
    gunler.push({
      sembol,
      price_date: tarihiIsoyaCevir(satir.HGDG_TARIH),
      kapanis: ham,
      oran: duzeltilmis === null ? null : ham / duzeltilmis,
    });
  }

  if (gunler.length === 0) throw new Error(`${kaynakEtiketi(sembol)}: hiçbir satır çözümlenemedi`);
  return gunler.sort((a, b) => a.price_date.localeCompare(b.price_date));
}

/**
 * Ham/düzeltilmiş oranının kırıldığı günler = kurumsal aksiyon.
 *
 * Ek istek gerektirmez; iki alan zaten aynı yanıtta. Hangi olay olduğunu
 * SÖYLEMEZ — 0,5 net bir bedelsiz, 0,96 civarı temettü. Ayrımı kullanıcı
 * yapar; otomatik sınıflandırma bilerek yazılmadı (§2.2).
 */
export function kurumsalAksiyonBayraklari(gunler: readonly HisseGunu[]): KurumsalAksiyonBayragi[] {
  const bayraklar: KurumsalAksiyonBayragi[] = [];
  for (let i = 1; i < gunler.length; i++) {
    const onceki = gunler[i - 1];
    const simdiki = gunler[i];
    if (onceki?.oran == null || simdiki?.oran == null || onceki.oran === 0) continue;

    const carpan = simdiki.oran / onceki.oran;
    if (Math.abs(carpan - 1) > ORAN_ESIGI) {
      bayraklar.push({
        sembol: simdiki.sembol,
        price_date: simdiki.price_date,
        imaEdilenCarpan: carpan,
      });
    }
  }
  return bayraklar;
}

/**
 * Sembol listesini sırayla çeker; biri patlarsa diğerleri devam eder.
 *
 * Geçici hatayla (bağlantı, zaman aşımı, 5xx) düşenler tur sonunda yeniden
 * sorulur. 4 Eyl 2026'da iki sembol art arda `fetch failed` aldı ve job
 * kırmızı bitti — kaynak birkaç saniyelik bir kesintideydi. "Veri yok" gibi
 * kalıcı hatalar tekrarlanmaz.
 */
export async function isyatirimCoklu(
  semboller: readonly string[],
  baslangic: string,
  bitis: string,
): Promise<{ gunler: HisseGunu[]; hatalar: string[] }> {
  const gunler: HisseGunu[] = [];
  const hatalar: string[] = [];
  let bekleyenler: readonly string[] = semboller;

  for (let tur = 0; bekleyenler.length > 0; tur++) {
    const sonTur = tur >= TUR_BEKLEMELERI_MS.length;
    const tekrar: string[] = [];
    for (const sembol of bekleyenler) {
      try {
        gunler.push(...(await isyatirimGunluk(sembol, baslangic, bitis)));
      } catch (e) {
        if (!sonTur && geciciMi(e)) {
          tekrar.push(sembol);
          console.log(`↻ ${hataMetni(e, kaynakEtiketi(sembol))}`);
        } else {
          hatalar.push(hataMetni(e, kaynakEtiketi(sembol)));
        }
      }
      await uyu(ISTEKLER_ARASI_MS);
    }

    bekleyenler = tekrar;
    if (bekleyenler.length > 0) {
      const bekleme = TUR_BEKLEMELERI_MS[tur] ?? 0;
      console.log(`↻ İş Yatırım: ${bekleyenler.length} sembol ${bekleme / 1000} sn sonra tekrar`);
      await uyu(bekleme);
    }
  }

  return { gunler, hatalar };
}
