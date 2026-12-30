/**
 * TCMB indicative exchange rates, published once a day at 15:30. No rate is set on weekends and
 * public holidays, so the date inside the XML is used.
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

/** XML to rate records, using the date in the file. */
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

/** Rates of the last published day (today.xml). */
export async function tcmbGunlukKurlar(): Promise<KurKaydi[]> {
  const xml = await istekAt(
    "TCMB",
    "https://www.tcmb.gov.tr/kurlar/today.xml",
    { headers: BASLIKLAR },
    (res) => res.text(),
  );
  return xmlKurlari(xml);
}

/** Rates of one day from the archive. An empty list means no rate was set or published that day. */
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
