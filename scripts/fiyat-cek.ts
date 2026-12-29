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
 *    delikler oluşur. Pencere üç kaynağın üçünde de geçerli: İş Yatırım ve
 *    TEFAS aralık sorgusuyla, TCMB arşiv dosyalarıyla.
 *
 * 🔴 `haftasonu` GÖREVİ KALDIRILDI (29 Eyl 2026). Her Cumartesi yalnızca
 *    "henüz uygulanmadı" yazıp yeşil bitiyordu. Planlanan iş — hafta sonu için
 *    `bayat_mi = true` taşıma satırı — hem gereksiz hem zararlı: as-of sorgusu
 *    (`fiyat_as_of`, `kur_as_of`) hafta sonunu zaten son iş gününün fiyatıyla
 *    karşılıyor; taşıma satırı ise Cuma fiyatını Cumartesi tarihli, yani
 *    "Veri tazeliği" kartında TAZE gösterirdi (kart en yeni `price_date`'e
 *    bakıyor, `bayat_mi`ya değil). Hafta sonu altın fiyatı gerçek bir ihtiyaç
 *    ama altın hafta içi de henüz çekilmiyor — önce o.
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

/** Kaçırılan cron telafisi için geriye bakılan gün sayısı. */
const GERIYE_GUN = 30;

/** Türkiye kalıcı UTC+3, yaz saati YOK — dönüşüm sabit. */
const TSI_OFSET_MS = 3 * 60 * 60 * 1000;

/** BIST sürekli işlemi 10:00'da başlar; öncesinde TradingView önceki seansı gösteriyor. */
const SEANS_BASLANGIC_SAATI = 10;

/** TCMB arşiv istekleri arası — yayımlanmış kota yok, kibar davranıyoruz. */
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

/** İstanbul saatine göre bugünün ISO tarihi. */
function bugunTsi(): string {
  return new Date(Date.now() + TSI_OFSET_MS).toISOString().slice(0, 10);
}

function gunEkle(iso: string, gun: number): string {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + gun);
  return t.toISOString().slice(0, 10);
}

/**
 * TradingView `open`ının ait olduğu seans günü.
 *
 * 🔴 `bugunTsi()` DEĞİL. GitHub zamanlayıcısı 19:30 işini saatlerce
 *    geciktiriyor (ölçüldü: 28 Eyl'in 16:30 UTC cron'u 22:14 UTC'de koştu =
 *    TSİ 01:14, ertesi gün). O saatte TSİ tarihi ertesi güne geçmiş,
 *    TradingView ise hâlâ dünkü seansın açılışını veriyor; `bugun` ile
 *    eşleşmeyince açılış hiçbir satıra iliştirilmiyor ve kalıcı olarak
 *    kayboluyordu (tarihsel açılış kaynağı yok).
 *
 * Tatil gününde tatilin kendisini döndürür; İş Yatırım'da o günün satırı
 * olmadığı için açılış yazılmaz — yanlış güne yazılmasından iyidir.
 */
function seansGunu(): string {
  const tsi = new Date(Date.now() + TSI_OFSET_MS);
  if (tsi.getUTCHours() < SEANS_BASLANGIC_SAATI) tsi.setUTCDate(tsi.getUTCDate() - 1);
  // Pazar (0) ve Cumartesi (6) → Cuma
  while (tsi.getUTCDay() === 0 || tsi.getUTCDay() === 6) tsi.setUTCDate(tsi.getUTCDate() - 1);
  return tsi.toISOString().slice(0, 10);
}

/** `[baslangic, bitis]` aralığındaki hafta içi günler. TCMB hafta sonu kur belirlemez. */
function haftaIciGunler(baslangic: string, bitis: string): string[] {
  const gunler: string[] = [];
  for (let g = baslangic; g <= bitis; g = gunEkle(g, 1)) {
    const haftaninGunu = new Date(`${g}T00:00:00Z`).getUTCDay();
    if (haftaninGunu !== 0 && haftaninGunu !== 6) gunler.push(g);
  }
  return gunler;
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

/**
 * TCMB gösterge kurları — günde bir, 15:30'da yayınlanır.
 *
 * 🔴 EKSİK GÜNLER ARŞİVDEN. Önce yalnızca today.xml okunuyordu: cron bir gün
 *    koşmazsa o günün kuru KALICI olarak eksik kalıyor, `kur_as_of` sessizce
 *    bir önceki günün kurunu döndürüyordu. Workflow'daki "son 30 günü doldur"
 *    sözü kurlar için doğru değildi. Şimdi pencerede tabloda olmayan her hafta
 *    içi gün arşivden soruluyor; tatil 404 döner, atlanır.
 */
async function kurlar(): Promise<void> {
  const db = supabaseAdmin();
  const bugun = bugunTsi();
  const liste = await tcmbGunlukKurlar();
  const sonGun = liste[0]?.price_date;

  // USD her XML'de var; günün yazılıp yazılmadığını ondan anlıyoruz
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

  /* Aynı anahtar tek upsert'te iki kez geçerse Postgres reddeder ("cannot
     affect row a second time") — arşiv dosyası beklenmedik bir Tarih taşırsa. */
  const tekil = new Map([...liste, ...arsiv].map((k) => [`${k.kaynak_pb}|${k.price_date}`, k]));
  const { error: yazmaHatasi } = await db
    .from("kurlar")
    .upsert([...tekil.values()], { onConflict: "kaynak_pb,hedef_pb,price_date,kaynak" });
  if (yazmaHatasi) throw yazmaHatasi;

  const ek = doldurulan.length > 0 ? ` · arşivden doldurulan: ${doldurulan.join(", ")}` : "";
  basariBildir(`TCMB — ${liste.length} kur, price_date=${sonGun}${ek}`);
}

/** Son seansın açılışları. Kaynak düşerse boş döner — kapanış yine yazılır. */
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
 * BIST kapanışı (İş Yatırım) + günün açılışı (TradingView).
 *
 * İkisi TEK satırda birleşiyor: `fiyatlar`ın anahtarı (sembol, price_date,
 * kaynak) olduğu için ayrı satırlara yazılsalardı değerleme sorgusu hangisini
 * alacağını bilemez, `kapanis`i boş olan satırı seçtiğinde portföy sessizce
 * sıfırlanırdı. Açılış yalnızca SON SEANSIN satırına iliştirilir — TradingView
 * tarihsel açılış vermiyor, geçmiş günlerde alan boş kalır.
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
      kapanis: g.kapanis, // ⭐ HAM fiyat — düzeltilmiş ASLA saklanmaz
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
        gizli(
          `⚑ Kurumsal aksiyon: ${b.sembol} ${b.price_date} — ima edilen çarpan ` +
            `${b.imaEdilenCarpan.toFixed(4)}. Doğru işlem tipini (bedelsiz/bedelli/temettü) elle gir.`,
          "⚑ Kurumsal aksiyon var — ayrıntı için betiği yerelde çalıştır.",
        ),
      );
    }
  }
}

/**
 * Takip edilen fonların TEFAS tipleri — katalogdan.
 *
 * 🔴 NEDEN: dört tipin hepsini sormak dört istek demek. TEFAS art arda gelen
 *    isteği kısıyor ve GitHub runner'ından ilkinden sonrakiler hiç
 *    bağlanamıyordu (21 Eyl 2026'dan beri her gün EMK/BYF/GYF düştü, job yine
 *    yeşil bitti). Portföydeki fonlar çoğunlukla tek tipte — tek istek yetiyor.
 *    Katalogda bulunamayan ya da tipi tanınmayan fon varsa güvenli taraf: hepsi.
 */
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

/**
 * TEFAS fon NAV'ları.
 *
 * Fon tipi başına TEK istek — `fonKodu: null` o tipin tüm fonlarını getiriyor.
 * Portföyde kaç fon olduğu istek sayısını DEĞİŞTİRMEZ; yalnızca portföydeki
 * fonların tipleri sorulur.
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

  /* Fiyatı gelmeyen fon + düşen istek = portföydeki fon bayat kaldı. Bu
     kırmızı olmalı: eskiden yalnızca "⚠" basılıyor, job yeşil bitiyordu. */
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

  /* TCMB ve BIST ayrı adımlar: önce `piyasa()` ikisini sırayla çağırıyordu,
     TCMB düşünce BIST hiç denenmiyordu. */
  if (gorev === "piyasa" || gorev === "hepsi") {
    await calistir("TCMB", kurlar);
    await calistir("BIST", bist);
    // TODO: gram altın (GenelPara/Truncgil) → fiyatlar
  }
  if (gorev === "tefas" || gorev === "hepsi") await calistir("TEFAS", tefas);

  if (hatalar.length > 0) {
    console.error(`${hatalar.length} kaynak başarısız`);
    process.exit(1);
  }
}

main();
