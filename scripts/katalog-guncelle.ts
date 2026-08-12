/**
 * Enstrüman kataloğunu doldurur — arama kutusunun veri kaynağı.
 *
 * Kullanım: npm run katalog:guncelle
 *
 * 🔴 KATALOG ≠ TAKİP LİSTESİ. Buraya ~3.300 sembol yazılıyor ama fiyatı
 *    ÇEKİLMİYOR. Fiyat yalnızca `enstrumanlar` tablosundakiler için çekilir
 *    (`fiyat-cek.ts`). Katalogun tek işi "yatırım ekle" ekranında arama.
 *
 * Kaynaklar (12 Ağu 2026'da ölçülen sayılar):
 *   · TradingView  → 619 BIST hissesi, kod + tam şirket adı, tek istek
 *   · TEFAS        → YAT 2.031 · EMK 400 · BYF 30 · GYF 255, tip başına tek istek
 *
 * Kadans: haftada bir yeter. Yeni halka arz ve yeni fon nadir; günlük
 * çalıştırmanın kazancı yok, TEFAS'ın istek bütçesini boşuna harcar.
 */

import { FON_TIPLERI, TEFAS_ISTEKLER_ARASI_MS, tefasFiyatlari } from "./_lib/saglayici-tefas";
import { tradingviewBist } from "./_lib/saglayici-tradingview";
import { supabaseAdmin } from "./_lib/supabase-admin";

/** Tek upsert'te gönderilecek satır sayısı. */
const PARCA = 500;

/**
 * Fon adlarını almak için bakılan gün penceresi. Fiyat ucu aynı zamanda
 * `fonUnvan` taşıyor; tek günlük pencere hafta sonu/tatilde BOŞ dönerdi ve
 * katalog o gün silinmiş gibi görünürdü.
 */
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

/** BIST hisseleri — kod ve tam şirket adı. */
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

/**
 * TEFAS fonları — dört tipin tamamı.
 *
 * Aynı fon pencerede birden çok gün için dönüyor; `Map` en son görüleni
 * tutuyor. Fon unvanı zaman içinde değişebiliyor, en güncel olanı istiyoruz.
 */
async function fonSatirlari(simdi: string): Promise<KatalogSatiri[]> {
  const bugun = bugunTsi();
  const baslangic = gunEkle(bugun, -AD_PENCERESI_GUN);
  const gorulen = new Map<string, KatalogSatiri>();

  for (const [sira, tip] of FON_TIPLERI.entries()) {
    if (sira > 0) await new Promise((c) => setTimeout(c, TEFAS_ISTEKLER_ARASI_MS));
    const kayitlar = await tefasFiyatlari(tip, baslangic, bugun);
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
    console.log(`   ${tip}: ${kayitlar.length} kayıt`);
  }

  return [...gorulen.values()];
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
 * Kaynakta artık görünmeyen sembolleri pasife çeker.
 *
 * 🔴 SİLMEZ. Silinseydi o sembolde pozisyonu olan kullanıcının geçmişi adsız
 *    kalırdı — portföy ekranında kod görünür, isim boş gelirdi.
 */
async function dusenleriPasifeCek(sinif: Sinif, guncel: ReadonlySet<string>): Promise<void> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("enstruman_katalogu")
    .select("sembol")
    .eq("sinif", sinif)
    .eq("aktif", true);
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

async function main() {
  const simdi = new Date().toISOString();

  console.log("→ BIST hisseleri (TradingView)");
  const hisseler = await bistSatirlari(simdi);
  await upsertEt(hisseler);
  await dusenleriPasifeCek("bist_hisse", new Set(hisseler.map((h) => h.sembol)));
  console.log(`✓ BIST — ${hisseler.length} hisse`);

  console.log("→ TEFAS fonları");
  const fonlar = await fonSatirlari(simdi);
  await upsertEt(fonlar);
  await dusenleriPasifeCek("tefas_fon", new Set(fonlar.map((f) => f.sembol)));
  console.log(`✓ TEFAS — ${fonlar.length} fon`);

  console.log(`✓ Katalog toplam ${hisseler.length + fonlar.length} sembol`);
}

main().catch((e) => {
  console.error("✗ Katalog güncellenemedi:", e);
  process.exit(1);
});
