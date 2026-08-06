/**
 * TCMB gösterge niteliğindeki kurlar.
 *
 * ⚠️ Günde BİR kez, saat 15:30'da yayınlanır. "Açılış/kapanış kuru" diye
 *    resmî bir kavram YOK.
 * ⚠️ Resmî tatil, hafta sonu ve yarım günlerde kur BELİRLENMEZ.
 * ⚠️ today.xml bayat kalabilir — XML'deki Tarih attribute'unu oku,
 *    sistem tarihine GÜVENME.
 */

export type KurKaydi = {
  kaynak_pb: string;
  hedef_pb: "TRY";
  price_date: string;   // YYYY-MM-DD
  kur: number;
  kaynak: "tcmb";
};

const ILGILENDIGIMIZ = ["USD", "EUR", "GBP"] as const;

/** today.xml → kur kayıtları. Dosyanın kendi Tarih'ini kullanır. */
export async function tcmbGunlukKurlar(): Promise<KurKaydi[]> {
  const res = await fetch("https://www.tcmb.gov.tr/kurlar/today.xml", {
    headers: { "User-Agent": "finance.mertcanbakir.com" },
  });
  if (!res.ok) throw new Error(`TCMB ${res.status}`);
  const xml = await res.text();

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
