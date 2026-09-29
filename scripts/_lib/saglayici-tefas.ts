/**
 * TEFAS fon fiyatları (birim pay değeri).
 *
 * Uç ve payload 12 Ağu 2026'da canlı doğrulandı:
 * `01-arastirma/veri-kaynaklari/2026-08-12-bist-ve-fon-veri-cekme.md` §3.
 *
 * ⚠️ ESKİ UÇ ÖLDÜ. `POST /api/DB/BindHistoryInfo` artık
 *    `ERR-006 Method not found or disabled!` dönüyor. Yeni uç yalnızca
 *    **POST** kabul ediyor — GET 404.
 *
 * ⚠️ TÜM ALANLAR GÖNDERİLMEK ZORUNDA, null olacaklar bile. Eksik alanla
 *    istek HTTP 200 + `"Hata:java.lang.NullPointerException"` döner.
 *
 * ⭐ `fonKodu: null` ile TEK İSTEKTE tüm fonlar geliyor (YAT tipinde 2.031
 *    kayıt, ~472 KB). "6 istek/dk" limiti bu yüzden bizim için konu dışı:
 *    fon başına çağrı yapmıyoruz, tip başına bir çağrı yapıyoruz.
 *
 * ⚠️ FİYAT T−1'DİR. Fon birim pay değeri SPK III-52.1 Madde 14 gereği günde
 *    bir kez hesaplanır ve ertesi iş günü ilan edilir. 12 Ağustos'ta çekilen
 *    en güncel kayıt 11 Ağustos'undur (ölçüldü). `price_date` bu yüzden
 *    YANITTAKİ `tarih` alanından okunur — `bugün − 1` HESAPLANMAZ: uzun tatil
 *    sonrası fark bir günden fazla olur ve tüm seri kayar.
 *
 * 🔴 İSTEK KISITI GERÇEK (29 Eyl 2026'da ölçüldü). Art arda 7. istek
 *    `HTTP 429` + `ERR-224 "Because of reaching Throttling limit, message is
 *    BLOCKED!"` döndü; ~45 sn sonra kendiliğinden açıldı. `Retry-After` yok.
 *    GitHub runner'larında (yurt dışı IP) aynı kısıt daha sert: ilk istek
 *    geçiyor, sonrakiler hiç bağlanamıyor (`UND_ERR_CONNECT_TIMEOUT`). O yüzden
 *    (1) çağıranlar yalnızca GEREKEN tipleri sorar, (2) düşen istek pencere
 *    sıfırlanana kadar bekleyip yeniden denenir.
 */

import { istekAt, type YenidenDeneme } from "./ag";

const URL_FON = "https://www.tefas.gov.tr/api/funds/fonGnlBlgSiraliGetir";

/**
 * İlk bekleme 45 sn: ölçülen kısıt penceresi ~45 sn'de açıldı, daha kısa
 * beklemek aynı 429'u tekrar almak. 30 günlük YAT yanıtı ~10 MB — gövde
 * okuması için bol süre.
 */
const DENEME: Partial<YenidenDeneme> = { deneme: 3, beklemeMs: 45_000, zamanAsimiMs: 120_000 };

/** TEFAS'ın WAF'ı gerçek bir tarayıcı imzası bekliyor. */
const BASLIKLAR: Record<string, string> = {
  Accept: "*/*",
  "Content-Type": "application/json",
  Origin: "https://www.tefas.gov.tr",
  Referer: "https://www.tefas.gov.tr/tr/fon-verileri",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
};

/**
 * YAT  — yatırım fonu (bankadan alınan fonların neredeyse tamamı)
 * EMK  — emeklilik / BES
 * BYF  — borsa yatırım fonu (ETF)
 * GYF  — gayrimenkul ve girişim sermayesi
 */
export const FON_TIPLERI = ["YAT", "EMK", "BYF", "GYF"] as const;
export type FonTipi = (typeof FON_TIPLERI)[number];

/** Ardışık çağrılar arası bekleme — ölçülen 6 istek/dk kısıtının altında kal. */
export const TEFAS_ISTEKLER_ARASI_MS = 11_000;

export type FonKaydi = {
  sembol: string;
  ad: string;
  tur: FonTipi;
  /** ISO `YYYY-MM-DD` — yanıttaki `tarih`, sistem tarihi DEĞİL */
  price_date: string;
  kapanis: number;
};

type HamFon = {
  fonKodu?: unknown;
  fonUnvan?: unknown;
  tarih?: unknown;
  fiyat?: unknown;
};

type Yanit = {
  errorMessage?: unknown;
  resultList?: unknown;
};

/** `2026-08-11` → `20260811`. İstek bu biçimi istiyor. */
function isoyuTefasBicimine(iso: string): string {
  return iso.replaceAll("-", "");
}

/**
 * Yanıtın "veri yok" işaretleri. Tatil ve hafta sonunda TEFAS
 * `Index 0 out of bounds for length 0` gibi mesajlar dönebiliyor; bunlar
 * gerçek hata değil, boş sonuçtur.
 */
function bosSonucMu(mesaj: string): boolean {
  const kucuk = mesaj.toLowerCase();
  return kucuk.includes("out of bounds") || kucuk.includes("veri bulunamadı");
}

function govdeOlustur(tip: FonTipi, baslangic: string, bitis: string): string {
  return JSON.stringify({
    fonTipi: tip,
    fonKodu: null,
    aramaMetni: null,
    fonTurKod: null,
    fonGrubu: null,
    sfonTurKod: null,
    fonTurAciklama: null,
    kurucuKod: null,
    basTarih: isoyuTefasBicimine(baslangic),
    bitTarih: isoyuTefasBicimine(bitis),
    basSira: 1,
    bitSira: 100_000,
    dil: "TR",
    sFonTurKod: "",
    fonKod: "",
    fonGrup: "",
    fonUnvanTip: "",
  });
}

/**
 * Bir fon tipinin verilen aralıktaki tüm fiyatları — TEK istek.
 *
 * @param baslangic ISO `YYYY-MM-DD`
 * @param bitis     ISO `YYYY-MM-DD` (aralık ~28 günü aşmamalı)
 */
export async function tefasFiyatlari(
  tip: FonTipi,
  baslangic: string,
  bitis: string,
): Promise<FonKaydi[]> {
  const govde = await istekAt(
    `TEFAS ${tip}`,
    URL_FON,
    { method: "POST", headers: BASLIKLAR, body: govdeOlustur(tip, baslangic, bitis) },
    async (res) => (await res.json()) as Yanit,
    DENEME,
  );

  const mesaj = typeof govde.errorMessage === "string" ? govde.errorMessage : "";
  if (mesaj !== "" && !bosSonucMu(mesaj)) throw new Error(`TEFAS ${tip}: ${mesaj}`);

  const satirlar = Array.isArray(govde.resultList) ? (govde.resultList as HamFon[]) : [];

  const kayitlar: FonKaydi[] = [];
  for (const satir of satirlar) {
    const { fonKodu, fonUnvan, tarih, fiyat } = satir;
    if (typeof fonKodu !== "string" || typeof tarih !== "string") continue;
    if (typeof fiyat !== "number" || !Number.isFinite(fiyat) || fiyat <= 0) continue;

    kayitlar.push({
      sembol: fonKodu,
      ad: typeof fonUnvan === "string" ? fonUnvan : fonKodu,
      tur: tip,
      price_date: tarih, // ⭐ zaten ISO; T−1 olması normaldir
      kapanis: fiyat,
    });
  }

  return kayitlar;
}
