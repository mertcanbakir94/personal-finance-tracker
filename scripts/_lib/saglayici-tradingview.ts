/**
 * BIST sembol listesi ve günün AÇILIŞ fiyatı — TradingView scanner.
 *
 * Uç 12 Ağu 2026'da canlı doğrulandı: tek POST, auth yok, 619 hisse.
 * `01-arastirma/veri-kaynaklari/2026-08-12-bist-ve-fon-veri-cekme.md` §4.2.
 *
 * İki işi birden görüyor:
 *   1. **Açılış fiyatı** — İş Yatırım'ın tarihsel ucunda açılış alanı YOK
 *      (ölçüldü: HGDG_KAPANIS/AOF/MIN/MAX var, açılış yok). Açılışı veren
 *      tek ücretsiz kaynak bu.
 *   2. **Katalog** — 619 hissenin kodu ve tam şirket adı; arama kutusunun
 *      hisse tarafı buradan doluyor.
 *
 * ⚠️ YALNIZCA İÇİNDE BULUNULAN GÜN. Tarihsel açılış serisi vermiyor. Geçmişe
 *    dönük doldurulan günlerde `acilis` boş kalır — bu bir eksiklik değil,
 *    ücretsiz kaynaklarda o veri yok.
 *
 * ⚠️ VERİ 15 DAKİKA GECİKMELİ. Yanıttaki `update_mode` alanı bunu açıkça
 *    söylüyor: `delayed_streaming_900` (900 sn). Akşam 19:30'da çalıştığımız
 *    için kapanış çoktan oturmuş oluyor; gün içi kullanımda önemli olurdu.
 *
 * ⚠️ Yahoo Finance BİLEREK kullanılmadı: `query1.finance.yahoo.com` temiz bir
 *    IP'den yapılan İLK istekte HTTP 429 döndü (ölçüldü). Yedek değil.
 */

import { istekAt } from "./ag";

const URL_TARAYICI = "https://scanner.tradingview.com/turkey/scan";

/** BIST'te işlem gören hisse sayısı ~619; tavanı bolca üstte tutuyoruz. */
const UST_SINIR = 2000;

export type BistKalemi = {
  sembol: string;
  /** Tam şirket adı — arama kutusu buna da bakıyor */
  ad: string;
  /** Günün açılışı; `null` = kaynak vermedi */
  acilis: number | null;
  /** Son/kapanış fiyatı; `null` = kaynak vermedi */
  kapanis: number | null;
};

type HamSatir = { d?: unknown };

function govde(): string {
  return JSON.stringify({
    filter: [{ left: "type", operation: "equal", right: "stock" }],
    columns: ["name", "description", "open", "close", "currency"],
    range: [0, UST_SINIR],
    markets: ["turkey"],
  });
}

/** 0 ve sayı olmayan → null. Piyasada sıfır fiyat yoktur; sıfır "veri yok"tur. */
function pozitifSayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger <= 0) return null;
  return deger;
}

/**
 * BIST'te işlem gören tüm hisseler — tek istek.
 *
 * Yalnızca TRY kotasyonlular alınır: yabancı para cinsinden satır gelirse
 * `fiyatlar.para_birimi` varsayımımız (TRY) sessizce yanlış olurdu.
 */
export async function tradingviewBist(): Promise<BistKalemi[]> {
  const yanit = await istekAt(
    "TradingView",
    URL_TARAYICI,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      },
      body: govde(),
    },
    async (res) => (await res.json()) as { data?: unknown },
  );
  const satirlar = Array.isArray(yanit.data) ? (yanit.data as HamSatir[]) : [];

  /* Boş liste HATADIR — 619 hisselik bir piyasa bir anda boşalmaz. Sessizce
     geçilseydi katalog silinir, arama kutusu boş kalırdı. */
  if (satirlar.length === 0) throw new Error("TradingView: boş sonuç (beklenen ~619 hisse)");

  const kalemler: BistKalemi[] = [];
  for (const satir of satirlar) {
    if (!Array.isArray(satir.d)) continue;
    const [sembol, ad, acilis, kapanis, paraBirimi] = satir.d as unknown[];
    if (typeof sembol !== "string" || sembol === "") continue;
    if (paraBirimi !== "TRY") continue;

    kalemler.push({
      sembol,
      ad: typeof ad === "string" && ad !== "" ? ad : sembol,
      acilis: pozitifSayiVeyaNull(acilis),
      kapanis: pozitifSayiVeyaNull(kapanis),
    });
  }

  if (kalemler.length === 0) throw new Error("TradingView: hiçbir satır çözümlenemedi");
  return kalemler;
}
