/**
 * Daily price update, run by GitHub Actions.
 *
 * 1. Idempotent: running it twice is safe (upsert).
 * 2. `price_date` is the date given by the source, not the system date.
 * 3. TEFAS prices belong to the previous day.
 */

import { hataMetni, uyu } from "./_lib/ag";
import { basariBildir, gizli, hataBildir, ozetBasligi, uyariBildir } from "./_lib/rapor";
import { isyatirimCoklu, kurumsalAksiyonBayraklari } from "./_lib/saglayici-isyatirim";
import { type KurKaydi, tcmbArsivKurlari, tcmbGunlukKurlar } from "./_lib/saglayici-tcmb";
import {
  FON_TIPLERI,
  type FonTipi,
  TEFAS_ISTEKLER_ARASI_MS,
  tefasFiyatlari,
} from "./_lib/saglayici-tefas";
import { tradingviewBist } from "./_lib/saglayici-tradingview";
import { supabaseAdmin } from "./_lib/supabase-admin";

const GOREVLER = ["hepsi", "piyasa", "tefas"] as const;

const gorev = process.argv.find((a) => a.startsWith("--gorev="))?.split("=")[1] ?? "hepsi";

/** Number of days to look back for missed runs. */
const GERIYE_GUN = 30;

/** Turkey is UTC+3 all year round. */
const TSI_OFSET_MS = 3 * 60 * 60 * 1000;

/**
 * BIST continuous trading starts at 10:00; before that the source still shows the previous
 * session.
 */
const SEANS_BASLANGIC_SAATI = 10;

/** Delay between TCMB archive requests in ms. */
const TCMB_ISTEKLER_ARASI_MS = 300;

type Sinif = "bist_hisse" | "tefas_fon";

type FiyatSatiri = {
  sembol: string;
  sinif: Sinif;
  price_date: string;
  kapanis: number;
  acilis: number | null;
  acilis_kaynak: string | null;
  para_birimi: string;
  kaynak: string;
  bayat_mi: boolean;
};

/** Today's ISO date in Istanbul. */
function bugunTsi(): string {
  return new Date(Date.now() + TSI_OFSET_MS).toISOString().slice(0, 10);
}

function gunEkle(iso: string, gun: number): string {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + gun);
  return t.toISOString().slice(0, 10);
}

/**
 * Session day of the opening price. Based on the last session, not the clock, because scheduled
 * runs can start hours late and after midnight.
 */
function seansGunu(): string {
  const tsi = new Date(Date.now() + TSI_OFSET_MS);
  if (tsi.getUTCHours() < SEANS_BASLANGIC_SAATI) tsi.setUTCDate(tsi.getUTCDate() - 1);
  // Sunday (0) and Saturday (6) → Friday
  while (tsi.getUTCDay() === 0 || tsi.getUTCDay() === 6) tsi.setUTCDate(tsi.getUTCDate() - 1);
  return tsi.toISOString().slice(0, 10);
}

/** Weekdays between two dates, inclusive. TCMB sets no rates on weekends. */
function haftaIciGunler(baslangic: string, bitis: string): string[] {
  const gunler: string[] = [];
  for (let g = baslangic; g <= bitis; g = gunEkle(g, 1)) {
    const haftaninGunu = new Date(`${g}T00:00:00Z`).getUTCDay();
    if (haftaninGunu !== 0 && haftaninGunu !== 6) gunler.push(g);
  }
  return gunler;
}

/** Symbols held by users, not the whole catalogue. */
async function takipEdilenler(sinif: Sinif): Promise<string[]> {
  const db = supabaseAdmin();
  const { data, error } = await db.from("enstrumanlar").select("sembol").eq("sinif", sinif);
  if (error) throw error;
  return (data ?? []).map((s: { sembol: string }) => s.sembol);
}

async function fiyatlariYaz(satirlar: readonly FiyatSatiri[]): Promise<void> {
  if (satirlar.length === 0) return;
  const db = supabaseAdmin();
  const { error } = await db
    .from("fiyatlar")
    .upsert(satirlar, { onConflict: "sembol,price_date,kaynak" });
  if (error) throw error;
}

/** TCMB indicative rates. Missing days are filled from the archive. */
async function kurlar(): Promise<void> {
  const db = supabaseAdmin();
  const bugun = bugunTsi();
  const liste = await tcmbGunlukKurlar();
  const sonGun = liste[0]?.price_date;

  // USD is in every file, so it shows whether a day has been written.
  const { data, error } = await db
    .from("kurlar")
    .select("price_date")
    .eq("kaynak", "tcmb")
    .eq("kaynak_pb", "USD")
    .gte("price_date", gunEkle(bugun, -GERIYE_GUN));
  if (error) throw error;
  const yazilmis = new Set((data ?? []).map((k: { price_date: string }) => k.price_date));

  const eksikler = haftaIciGunler(gunEkle(bugun, -GERIYE_GUN), bugun).filter(
    (g) => g !== sonGun && !yazilmis.has(g),
  );

  const arsiv: KurKaydi[] = [];
  const doldurulan: string[] = [];
  for (const gun of eksikler) {
    try {
      const kayitlar = await tcmbArsivKurlari(gun);
      if (kayitlar.length > 0) doldurulan.push(gun);
      arsiv.push(...kayitlar);
    } catch (e) {
      uyariBildir(hataMetni(e, `TCMB arşivi ${gun}`));
    }
    await uyu(TCMB_ISTEKLER_ARASI_MS);
  }

  /* Postgres rejects an upsert that contains the same key twice. */
  const tekil = new Map([...liste, ...arsiv].map((k) => [`${k.kaynak_pb}|${k.price_date}`, k]));
  const { error: yazmaHatasi } = await db
    .from("kurlar")
    .upsert([...tekil.values()], { onConflict: "kaynak_pb,hedef_pb,price_date,kaynak" });
  if (yazmaHatasi) throw yazmaHatasi;

  const ek = doldurulan.length > 0 ? ` · arşivden doldurulan: ${doldurulan.join(", ")}` : "";
  basariBildir(`TCMB — ${liste.length} kur, price_date=${sonGun}${ek}`);
}

/**
 * Opening prices of the last session. Empty when the source fails, so closing prices are still
 * written.
 */
async function bugununAcilislari(): Promise<Map<string, number>> {
  const acilislar = new Map<string, number>();
  try {
    for (const k of await tradingviewBist()) {
      if (k.acilis !== null) acilislar.set(k.sembol, k.acilis);
    }
  } catch (e) {
    uyariBildir(hataMetni(e, "TradingView açılışı alınamadı, kapanışlar yazılıyor"));
  }
  return acilislar;
}

/**
 * BIST closing prices (İş Yatırım) and opening prices (TradingView), merged into one row per
 * symbol and day.
 */
async function bist(): Promise<void> {
  const semboller = await takipEdilenler("bist_hisse");
  if (semboller.length === 0) {
    console.log("→ BIST: takip edilen hisse yok, atlandı");
    return;
  }

  const bugun = bugunTsi();
  const seans = seansGunu();
  const { gunler, hatalar } = await isyatirimCoklu(semboller, gunEkle(bugun, -GERIYE_GUN), bugun);
  const acilislar = await bugununAcilislari();

  const satirlar: FiyatSatiri[] = gunler.map((g) => {
    const acilis = g.price_date === seans ? (acilislar.get(g.sembol) ?? null) : null;
    return {
      sembol: g.sembol,
      sinif: "bist_hisse",
      price_date: g.price_date,
      kapanis: g.kapanis, // Raw price; adjusted prices are never stored
      acilis,
      acilis_kaynak: acilis === null ? null : "tradingview",
      para_birimi: "TRY",
      kaynak: "isyatirim",
      bayat_mi: false,
    };
  });

  await fiyatlariYaz(satirlar);

  kurumsalAksiyonlariBildir(gunler, semboller);
  for (const h of hatalar) uyariBildir(h);
  if (hatalar.length === semboller.length) throw new Error("BIST: hiçbir sembol çekilemedi");
  basariBildir(`BIST — ${satirlar.length} fiyat / ${semboller.length} sembol`);
}

/** Reports breaks in the raw/adjusted ratio. The user records the matching corporate action. */
function kurumsalAksiyonlariBildir(
  gunler: Parameters<typeof kurumsalAksiyonBayraklari>[0],
  semboller: readonly string[],
): void {
  for (const sembol of semboller) {
    for (const b of kurumsalAksiyonBayraklari(gunler.filter((g) => g.sembol === sembol))) {
      console.log(
        gizli(
          `⚑ Kurumsal aksiyon: ${b.sembol} ${b.price_date} — ima edilen çarpan ` +
            `${b.imaEdilenCarpan.toFixed(4)}. Doğru işlem tipini (bedelsiz/bedelli/temettü) elle gir.`,
          "⚑ Kurumsal aksiyon var — ayrıntı için betiği yerelde çalıştır.",
        ),
      );
    }
  }
}

/** TEFAS types of the held funds, so that only the needed types are requested. */
async function gerekenFonTipleri(semboller: ReadonlySet<string>): Promise<readonly FonTipi[]> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("enstruman_katalogu")
    .select("sembol, tur")
    .eq("sinif", "tefas_fon")
    .in("sembol", [...semboller]);
  if (error) throw error;

  const satirlar = (data ?? []) as { sembol: string; tur: string }[];
  if (satirlar.length < semboller.size) return FON_TIPLERI;
  const turler = new Set(satirlar.map((s) => s.tur));
  const tipler = FON_TIPLERI.filter((t) => turler.has(t));
  return tipler.length === turler.size ? tipler : FON_TIPLERI;
}

/** TEFAS fund prices, one request per fund type regardless of the number of funds. */
async function tefas(): Promise<void> {
  const semboller = new Set(await takipEdilenler("tefas_fon"));
  if (semboller.size === 0) {
    console.log("→ TEFAS: takip edilen fon yok, atlandı");
    return;
  }

  const bugun = bugunTsi();
  const tipler = await gerekenFonTipleri(semboller);
  const satirlar: FiyatSatiri[] = [];
  const hatalar: string[] = [];

  for (const [sira, tip] of tipler.entries()) {
    if (sira > 0) await uyu(TEFAS_ISTEKLER_ARASI_MS);
    try {
      const kayitlar = await tefasFiyatlari(tip, gunEkle(bugun, -GERIYE_GUN), bugun);
      for (const k of kayitlar) {
        if (!semboller.has(k.sembol)) continue;
        satirlar.push({
          sembol: k.sembol,
          sinif: "tefas_fon",
          price_date: k.price_date, // date given by the source
          kapanis: k.kapanis,
          acilis: null, // funds have one price per day, so there is no opening price
          acilis_kaynak: null,
          para_birimi: "TRY",
          kaynak: "tefas",
          bayat_mi: false,
        });
      }
    } catch (e) {
      hatalar.push(hataMetni(e, `TEFAS ${tip}`));
    }
  }

  await fiyatlariYaz(satirlar);
  for (const h of hatalar) uyariBildir(h);

  const gelenler = new Set(satirlar.map((s) => s.sembol));
  const eksikler = [...semboller].filter((s) => !gelenler.has(s));
  if (satirlar.length > 0) {
    basariBildir(
      `TEFAS — ${satirlar.length} fiyat / ${semboller.size} fon (tip: ${tipler.join(", ")})`,
    );
  }
  if (eksikler.length === 0) return;
  const eksikMetni = gizli(eksikler.join(", "), `${eksikler.length} fon`);

  /* A failed request with missing prices leaves holdings stale, so the job must fail. */
  if (hatalar.length > 0) throw new Error(`TEFAS: ${eksikMetni} fiyatı alınamadı`);
  uyariBildir(
    `TEFAS: ${eksikMetni} için kayıt gelmedi — fon kapanmış ya da tipi değişmiş olabilir`,
  );
}

async function main() {
  if (!(GOREVLER as readonly string[]).includes(gorev)) {
    hataBildir(`Bilinmeyen görev: ${gorev} (geçerli: ${GOREVLER.join(", ")})`);
    process.exit(1);
  }
  ozetBasligi(`Fiyat çek · ${gorev}`);

  const hatalar: unknown[] = [];
  const calistir = async (ad: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.error(e);
      hataBildir(hataMetni(e, ad));
      hatalar.push(e);
    }
  };

  /* TCMB and BIST are separate steps, so one failure does not block the other. */
  if (gorev === "piyasa" || gorev === "hepsi") {
    await calistir("TCMB", kurlar);
    await calistir("BIST", bist);
    // TODO: gram gold prices
  }
  if (gorev === "tefas" || gorev === "hepsi") await calistir("TEFAS", tefas);

  if (hatalar.length > 0) {
    console.error(`${hatalar.length} kaynak başarısız`);
    process.exit(1);
  }
}

main();
