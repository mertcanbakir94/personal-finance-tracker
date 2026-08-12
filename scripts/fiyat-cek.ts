/**
 * Günlük fiyat çekme — GitHub Actions'ın çalıştırdığı ana script.
 *
 * Tasarım kuralları:
 *  1. IDEMPOTENT — iki kez çalışırsa bozulmaz (upsert)
 *  2. price_date kaynağın söylediği gündür, sistem tarihi DEĞİL
 *  3. TEFAS T−1'e yazar (fon NAV'ı ertesi iş günü yayınlanır)
 *  4. Bir kaynak düşerse diğerleri devam eder, hata bildirilir
 *
 * 🔴 GÜN İÇİ ÇEKİM YOK. Kullanıcı kararı (12 Ağu 2026): yalnızca günün
 *    açılışı ve kapanışı saklanır, arayüzde yenileme butonu yoktur. Bu bir
 *    eksiklik değil — portföy değerlemesi gün sonu fiyatıyla yapılır.
 *
 * 🔴 GEÇMİŞE DÖNÜK FİYAT ÇEKİLMEZ. Alış fiyatını kullanıcı elle giriyor:
 *    gün içinde %10 oynayan bir hissede kapanışı alış fiyatı saymak K/Z'yi
 *    yanlış hesaplar. Aşağıdaki `GERIYE_GUN` penceresi geçmişe gitmek için
 *    DEĞİL, GitHub Actions'ın ATLADIĞI çalışmayı telafi etmek içindir —
 *    kaçırılan çalışma tekrar denenmez, backfill olmazsa seride sessiz
 *    delikler oluşur.
 */

import { isyatirimCoklu, kurumsalAksiyonBayraklari } from "./_lib/saglayici-isyatirim";
import { tcmbGunlukKurlar } from "./_lib/saglayici-tcmb";
import { FON_TIPLERI, TEFAS_ISTEKLER_ARASI_MS, tefasFiyatlari } from "./_lib/saglayici-tefas";
import { tradingviewBist } from "./_lib/saglayici-tradingview";
import { supabaseAdmin } from "./_lib/supabase-admin";

const gorev = process.argv.find((a) => a.startsWith("--gorev="))?.split("=")[1] ?? "hepsi";

/** Kaçırılan cron telafisi için geriye bakılan gün sayısı. */
const GERIYE_GUN = 30;

/** Türkiye kalıcı UTC+3, yaz saati YOK — dönüşüm sabit. */
const TSI_OFSET_MS = 3 * 60 * 60 * 1000;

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

/** İstanbul saatine göre bugünün ISO tarihi. */
function bugunTsi(): string {
  return new Date(Date.now() + TSI_OFSET_MS).toISOString().slice(0, 10);
}

function gunEkle(iso: string, gun: number): string {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + gun);
  return t.toISOString().slice(0, 10);
}

/** Takip edilen semboller — katalogdakiler DEĞİL, kullanıcının tuttukları. */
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

/** TCMB gösterge kurları — günde bir, 15:30'da yayınlanır. */
async function kurlar(): Promise<void> {
  const db = supabaseAdmin();
  const liste = await tcmbGunlukKurlar();
  const { error } = await db
    .from("kurlar")
    .upsert(liste, { onConflict: "kaynak_pb,hedef_pb,price_date,kaynak" });
  if (error) throw error;
  console.log(`✓ TCMB — ${liste.length} kur, price_date=${liste[0]?.price_date}`);
}

/** Bugünün açılışları. Kaynak düşerse boş döner — kapanış yine yazılır. */
async function bugununAcilislari(): Promise<Map<string, number>> {
  const acilislar = new Map<string, number>();
  try {
    for (const k of await tradingviewBist()) {
      if (k.acilis !== null) acilislar.set(k.sembol, k.acilis);
    }
  } catch (e) {
    console.error("⚠ TradingView açılışı alınamadı, kapanışlar yazılıyor:", e);
  }
  return acilislar;
}

/**
 * BIST kapanışı (İş Yatırım) + günün açılışı (TradingView).
 *
 * İkisi TEK satırda birleşiyor: `fiyatlar`ın anahtarı (sembol, price_date,
 * kaynak) olduğu için ayrı satırlara yazılsalardı değerleme sorgusu hangisini
 * alacağını bilemez, `kapanis`i boş olan satırı seçtiğinde portföy sessizce
 * sıfırlanırdı. Açılış yalnızca BUGÜNÜN satırına iliştirilir — TradingView
 * tarihsel açılış vermiyor, geçmiş günlerde alan boş kalır.
 */
async function bist(): Promise<void> {
  const semboller = await takipEdilenler("bist_hisse");
  if (semboller.length === 0) {
    console.log("→ BIST: takip edilen hisse yok, atlandı");
    return;
  }

  const bugun = bugunTsi();
  const { gunler, hatalar } = await isyatirimCoklu(semboller, gunEkle(bugun, -GERIYE_GUN), bugun);
  const acilislar = await bugununAcilislari();

  const satirlar: FiyatSatiri[] = gunler.map((g) => {
    const acilis = g.price_date === bugun ? (acilislar.get(g.sembol) ?? null) : null;
    return {
      sembol: g.sembol,
      sinif: "bist_hisse",
      price_date: g.price_date,
      kapanis: g.kapanis, // ⭐ HAM fiyat — düzeltilmiş ASLA saklanmaz
      acilis,
      acilis_kaynak: acilis === null ? null : "tradingview",
      para_birimi: "TRY",
      kaynak: "isyatirim",
      bayat_mi: false,
    };
  });

  await fiyatlariYaz(satirlar);
  console.log(`✓ BIST — ${satirlar.length} fiyat / ${semboller.length} sembol`);

  kurumsalAksiyonlariBildir(gunler, semboller);
  for (const h of hatalar) console.error(`⚠ ${h}`);
  if (hatalar.length === semboller.length) throw new Error("BIST: hiçbir sembol çekilemedi");
}

/**
 * Ham/düzeltilmiş oran kırılması = bedelsiz, bedelli veya temettü.
 * Hangi olay olduğunu SÖYLEMEZ; kullanıcı doğru işlem tipini elle girer.
 */
function kurumsalAksiyonlariBildir(
  gunler: Parameters<typeof kurumsalAksiyonBayraklari>[0],
  semboller: readonly string[],
): void {
  for (const sembol of semboller) {
    for (const b of kurumsalAksiyonBayraklari(gunler.filter((g) => g.sembol === sembol))) {
      console.log(
        `⚑ Kurumsal aksiyon: ${b.sembol} ${b.price_date} — ima edilen çarpan ` +
          `${b.imaEdilenCarpan.toFixed(4)}. Doğru işlem tipini (bedelsiz/bedelli/temettü) elle gir.`,
      );
    }
  }
}

/**
 * TEFAS fon NAV'ları.
 *
 * Fon tipi başına TEK istek — `fonKodu: null` tüm fonları getiriyor. Portföyde
 * kaç fon olduğu istek sayısını DEĞİŞTİRMEZ; "6 istek/dk" limiti bu yüzden
 * bizim için bağlayıcı değil.
 *
 * ⚠️ price_date yanıttaki `tarih`ten okunur; T−1 olması normaldir.
 */
async function tefas(): Promise<void> {
  const semboller = new Set(await takipEdilenler("tefas_fon"));
  if (semboller.size === 0) {
    console.log("→ TEFAS: takip edilen fon yok, atlandı");
    return;
  }

  const bugun = bugunTsi();
  const satirlar: FiyatSatiri[] = [];
  const hatalar: string[] = [];

  for (const [sira, tip] of FON_TIPLERI.entries()) {
    if (sira > 0) await new Promise((c) => setTimeout(c, TEFAS_ISTEKLER_ARASI_MS));
    try {
      const kayitlar = await tefasFiyatlari(tip, gunEkle(bugun, -GERIYE_GUN), bugun);
      for (const k of kayitlar) {
        if (!semboller.has(k.sembol)) continue;
        satirlar.push({
          sembol: k.sembol,
          sinif: "tefas_fon",
          price_date: k.price_date, // ⭐ kaynağın söylediği gün
          kapanis: k.kapanis,
          acilis: null, // fonda açılış YOK — birim pay değeri günde tek kez
          acilis_kaynak: null,
          para_birimi: "TRY",
          kaynak: "tefas",
          bayat_mi: false,
        });
      }
    } catch (e) {
      hatalar.push(`TEFAS ${tip}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  await fiyatlariYaz(satirlar);
  console.log(`✓ TEFAS — ${satirlar.length} fiyat / ${semboller.size} fon`);
  for (const h of hatalar) console.error(`⚠ ${h}`);
  if (satirlar.length === 0 && hatalar.length > 0) throw new Error("TEFAS: hiçbir fiyat alınamadı");
}

async function piyasa(): Promise<void> {
  await kurlar();
  await bist();
  // TODO: gram altın (GenelPara/Truncgil) → fiyatlar
}

async function haftasonu() {
  // TODO: altın/döviz snapshot, bayat_mi = true
  console.log("→ Hafta sonu snapshot henüz uygulanmadı");
}

async function main() {
  const hatalar: unknown[] = [];
  const calistir = async (ad: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.error(`✗ ${ad}:`, e);
      hatalar.push(e);
    }
  };

  if (gorev === "piyasa" || gorev === "hepsi") await calistir("piyasa", piyasa);
  if (gorev === "tefas" || gorev === "hepsi") await calistir("tefas", tefas);
  if (gorev === "haftasonu" || gorev === "hepsi") await calistir("haftasonu", haftasonu);

  if (hatalar.length > 0) {
    console.error(`${hatalar.length} kaynak başarısız`);
    process.exit(1);
  }
}

main();
