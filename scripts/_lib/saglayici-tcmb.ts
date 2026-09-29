/**
 * TCMB gösterge niteliğindeki kurlar.
 *
 * ⚠️ Günde BİR kez, saat 15:30'da yayınlanır. "Açılış/kapanış kuru" diye
 *    resmî bir kavram YOK.
 * ⚠️ Resmî tatil, hafta sonu ve yarım günlerde kur BELİRLENMEZ.
 * ⚠️ today.xml bayat kalabilir — XML'deki Tarih attribute'unu oku,
 *    sistem tarihine GÜVENME.
 * ⭐ Geçmiş günler arşivde: `/kurlar/YYYYMM/DDMMYYYY.xml` (29 Eyl 2026'da
 *    ölçüldü — biçim today.xml ile aynı; hafta sonu/tatil ve henüz
 *    yayınlanmamış gün 404). Kaçırılan cron'un kurları buradan doldurulur.
 */

import { HttpHatasi, istekAt } from "./ag";

const BASLIKLAR = { "User-Agent": "finance.mertcanbakir.com" };

export type KurKaydi = {
  kaynak_pb: string;
  hedef_pb: "TRY";
  price_date: string; // YYYY-MM-DD
  kur: number;
  kaynak: "tcmb";
};

const ILGILENDIGIMIZ = ["USD", "EUR", "GBP"] as const;

/** XML → kur kayıtları. Dosyanın kendi Tarih'ini kullanır. */
function xmlKurlari(xml: string): KurKaydi[] {
  // <Tarih_Date Tarih="06.08.2026" ...>
  const tarihEsleme = xml.match(/Tarih="(\d{2})\.(\d{2})\.(\d{4})"/);
  if (!tarihEsleme) throw new Error("TCMB XML'inde Tarih bulunamadı");
  const [, gg, aa, yyyy] = tarihEsleme;
  const price_date = `${yyyy}-${aa}-${gg}`;

  const kayitlar: KurKaydi[] = [];
  for (const pb of ILGILENDIGIMIZ) {
    const blok = xml.match(new RegExp(`<Currency[^>]*CurrencyCode="${pb}"[\\s\\S]*?</Currency>`));
    if (!blok) continue;
    const satis = blok[0].match(/<ForexSelling>([\d.]+)<\/ForexSelling>/);
    if (!satis?.[1]) continue;
    kayitlar.push({
      kaynak_pb: pb,
      hedef_pb: "TRY",
      price_date,
      kur: Number.parseFloat(satis[1]),
      kaynak: "tcmb",
    });
  }
  if (kayitlar.length === 0) throw new Error("TCMB XML'inden hiç kur çıkarılamadı");
  return kayitlar;
}

/** today.xml → en son yayınlanan günün kurları. */
export async function tcmbGunlukKurlar(): Promise<KurKaydi[]> {
  const xml = await istekAt(
    "TCMB",
    "https://www.tcmb.gov.tr/kurlar/today.xml",
    { headers: BASLIKLAR },
    (res) => res.text(),
  );
  return xmlKurlari(xml);
}

/**
 * Arşivden tek günün kurları. Boş dizi = o gün kur belirlenmedi (hafta sonu,
 * tatil) ya da henüz yayınlanmadı — hata değil.
 *
 * @param iso ISO `YYYY-MM-DD`
 */
export async function tcmbArsivKurlari(iso: string): Promise<KurKaydi[]> {
  const [yyyy, aa, gg] = iso.split("-");
  try {
    const xml = await istekAt(
      `TCMB ${iso}`,
      `https://www.tcmb.gov.tr/kurlar/${yyyy}${aa}/${gg}${aa}${yyyy}.xml`,
      { headers: BASLIKLAR },
      (res) => res.text(),
    );
    return xmlKurlari(xml);
  } catch (e) {
    if (e instanceof HttpHatasi && e.durum === 404) return [];
    throw e;
  }
}
