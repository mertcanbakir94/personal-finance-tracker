/**
 * Fills the instrument catalogue used by the symbol search: npm run katalog:guncelle
 *
 * The catalogue is not the watch list. Prices are fetched only for symbols in `enstrumanlar`.
 */

import { hataMetni, uyu } from "./_lib/ag";
import { basariBildir, hataBildir, ozetBasligi, uyariBildir } from "./_lib/rapor";
import {
  FON_TIPLERI,
  type FonTipi,
  TEFAS_ISTEKLER_ARASI_MS,
  tefasFiyatlari,
} from "./_lib/saglayici-tefas";
import { tradingviewBist } from "./_lib/saglayici-tradingview";
import { supabaseAdmin } from "./_lib/supabase-admin";

/** Rows per upsert. */
const PARCA = 500;

/** Date window for reading fund names; a single day would be empty on weekends and holidays. */
const AD_PENCERESI_GUN = 7;

const TSI_OFSET_MS = 3 * 60 * 60 * 1000;

type Sinif = "bist_hisse" | "tefas_fon";

type KatalogSatiri = {
  sembol: string;
  sinif: Sinif;
  ad: string;
  tur: string;
  aktif: true;
  guncellendi: string;
};

function bugunTsi(): string {
  return new Date(Date.now() + TSI_OFSET_MS).toISOString().slice(0, 10);
}

function gunEkle(iso: string, gun: number): string {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + gun);
  return t.toISOString().slice(0, 10);
}

/** BIST stocks: code and full company name. */
async function bistSatirlari(simdi: string): Promise<KatalogSatiri[]> {
  const kalemler = await tradingviewBist();
  return kalemler.map((k) => ({
    sembol: k.sembol,
    sinif: "bist_hisse" as const,
    ad: k.ad,
    tur: "hisse",
    aktif: true as const,
    guncellendi: simdi,
  }));
}

/** TEFAS funds of all four types. The most recent name wins, and an empty type is an error. */
async function fonSatirlari(
  simdi: string,
): Promise<{ satirlar: KatalogSatiri[]; cekilenTipler: FonTipi[]; hatalar: string[] }> {
  const bugun = bugunTsi();
  const baslangic = gunEkle(bugun, -AD_PENCERESI_GUN);
  const gorulen = new Map<string, KatalogSatiri>();
  const cekilenTipler: FonTipi[] = [];
  const hatalar: string[] = [];

  for (const [sira, tip] of FON_TIPLERI.entries()) {
    if (sira > 0) await uyu(TEFAS_ISTEKLER_ARASI_MS);
    try {
      const kayitlar = await tefasFiyatlari(tip, baslangic, bugun);
      if (kayitlar.length === 0) throw new Error(`TEFAS ${tip}: boş sonuç`);
      for (const k of kayitlar) {
        gorulen.set(k.sembol, {
          sembol: k.sembol,
          sinif: "tefas_fon",
          ad: k.ad,
          tur: k.tur,
          aktif: true,
          guncellendi: simdi,
        });
      }
      cekilenTipler.push(tip);
      console.log(`   ${tip}: ${kayitlar.length} kayıt`);
    } catch (e) {
      hatalar.push(hataMetni(e, `TEFAS ${tip}`));
    }
  }

  return { satirlar: [...gorulen.values()], cekilenTipler, hatalar };
}

async function upsertEt(satirlar: readonly KatalogSatiri[]): Promise<void> {
  const db = supabaseAdmin();
  for (let i = 0; i < satirlar.length; i += PARCA) {
    const { error } = await db
      .from("enstruman_katalogu")
      .upsert(satirlar.slice(i, i + PARCA), { onConflict: "sembol,sinif" });
    if (error) throw error;
  }
}

/**
 * Deactivates symbols that disappeared from the source. They are not deleted, so past positions
 * keep their names.
 */
async function dusenleriPasifeCek(
  sinif: Sinif,
  guncel: ReadonlySet<string>,
  turler?: readonly string[],
): Promise<void> {
  const db = supabaseAdmin();
  let sorgu = db.from("enstruman_katalogu").select("sembol").eq("sinif", sinif).eq("aktif", true);
  if (turler) sorgu = sorgu.in("tur", turler);
  const { data, error } = await sorgu;
  if (error) throw error;

  const dusenler = (data ?? [])
    .map((s: { sembol: string }) => s.sembol)
    .filter((s: string) => !guncel.has(s));

  if (dusenler.length === 0) return;

  const { error: hata } = await db
    .from("enstruman_katalogu")
    .update({ aktif: false })
    .eq("sinif", sinif)
    .in("sembol", dusenler);
  if (hata) throw hata;

  console.log(`   ${sinif}: ${dusenler.length} sembol pasife çekildi`);
}

async function hisseleriGuncelle(simdi: string): Promise<void> {
  const hisseler = await bistSatirlari(simdi);
  await upsertEt(hisseler);
  await dusenleriPasifeCek("bist_hisse", new Set(hisseler.map((h) => h.sembol)));
  basariBildir(`BIST — ${hisseler.length} hisse`);
}

async function fonlariGuncelle(simdi: string): Promise<void> {
  const { satirlar, cekilenTipler, hatalar } = await fonSatirlari(simdi);
  for (const h of hatalar) uyariBildir(`${h} — bu tipin katalogu geçen haftaki haliyle kaldı`);
  if (cekilenTipler.length === 0) throw new Error("hiçbir fon tipi çekilemedi");

  await upsertEt(satirlar);
  await dusenleriPasifeCek("tefas_fon", new Set(satirlar.map((f) => f.sembol)), cekilenTipler);
  basariBildir(`TEFAS — ${satirlar.length} fon (${cekilenTipler.join(", ")})`);
}

async function main() {
  ozetBasligi("Katalog güncelle");
  const simdi = new Date().toISOString();
  const dusenler: string[] = [];

  // A failure in one source must not discard the other.
  const bolum = async (ad: string, fn: () => Promise<void>) => {
    console.log(`→ ${ad}`);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      hataBildir(hataMetni(e, ad));
      dusenler.push(ad);
    }
  };

  await bolum("BIST hisseleri (TradingView)", () => hisseleriGuncelle(simdi));
  await bolum("TEFAS fonları", () => fonlariGuncelle(simdi));

  if (dusenler.length > 0) {
    console.error(`✗ Katalog kısmen güncellenemedi: ${dusenler.join(", ")}`);
    process.exit(1);
  }
}

main();
