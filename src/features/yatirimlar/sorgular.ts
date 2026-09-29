import {
  type DefterSatiri,
  defteriIsle,
  degerSerisiTuret,
  type SeriHareketi,
} from "@/features/yatirimlar/defter";
import { BAYAT_GUN, type TazelikSatiri } from "@/features/yatirimlar/tipler";
import { bugunIso } from "@/lib/bicimle";
import type { DegerNoktasi, FiyatNoktasi } from "@/lib/deger-serisi";
import {
  adetOlcekle,
  type BirimFiyat,
  fiyatCevir,
  type Kurus,
  olcekliAdetSayiya,
  olcekliFiyatToplami,
} from "@/lib/para";
import { PENCERE } from "@/lib/portfoy-serisi";
import type { Lot, Pozisyon, VarlikSinifi } from "@/lib/portfoy-veri";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import { supabaseSunucu } from "@/lib/supabase/server";
import { gunEkle } from "@/lib/takvim";
import { okumayiYenidenDene, type SorguHatasi } from "@/lib/yeniden-dene";

/**
 * Pozisyonların OKUNMASI — yalnızca Server Component'lerden.
 *
 * 🔴 `"use server"` YOK ve olmamalı. Bu bir Server Action modülü değil;
 * yazsaydı her export istemciden çağrılabilen bir uç olurdu
 * (`features/hesaplar/sorgular.ts` ile aynı gerekçe).
 *
 * 🔴 `user_id` FİLTRESİ YOK — kapsamı `yatirim_islemleri` üzerindeki
 * `sahibi_hepsi` RLS politikası çiziyor. Aynı kuralı bir de elle yazmak ikinci
 * bir doğruluk kaynağı olurdu.
 *
 * 🔴 MALİYET YÖNTEMİ: AĞIRLIKLI ORTALAMA, FIFO değil. Şemanın kararı
 * (`20260806090000_v0_sema.sql:91`) — vergi hesabı yapılmıyor, kişisel takip
 * için ağırlıklı ortalama hem yeterli hem çok daha basit. Kural `defter.ts`te.
 *
 * 🔴 ARŞİVLENMİŞ HESAP (`aktif = false`) HİÇBİR TOPLAMA GİRMEZ. Özet'in net
 * servet eğrisi arşivdeki aracı kurumun pozisyonlarını da topluyordu; kartın
 * üstündeki rakam ise onları dışarıda bırakıyordu — ikisi ayrışıyordu.
 *
 * 🔴 TÜM OKUMALAR SAYFALI (`tumSatirlariOku`). PostgREST 1000 satırda HATA
 * VERMEDEN kesiyor; artan tarihle okunan fiyat tablosunda kesilen kısım en
 * yeni günlerdi ve son günler bayat fiyatla değerleniyordu.
 */

/** `varlik_sinifi` (DB) → `VarlikSinifi` (ekran). */
const SINIF_ESLEME: Record<string, VarlikSinifi> = {
  bist_hisse: "hisse",
  tefas_fon: "fon",
  altin: "altin",
  gumus: "altin",
  doviz: "doviz",
};

/** `yatirim_islem_tipi` → lot defterinde gösterilen işlem. */
const ISLEM_ESLEME: Record<string, Lot["islem"]> = {
  alis: "alis",
  satis: "satis",
  temettu: "temettu",
};

/**
 * Değer serisinin geriye gittiği gün sayısı — en uzun pencere ("Yıllık").
 * Tanım `portfoy-serisi.ts`te; ikinci bir 365 yazmak iki ekranı ayrıştırırdı.
 */
const GECMIS_GUN = PENCERE.yillik;

/**
 * Son fiyat aranırken önce bakılan pencere, gün.
 *
 * Neredeyse her sembolün son kapanışı bu aralıkta — tek sayfalı bir okuma.
 * 31: Kurban Bayramı'nın 9 günlük tatilini ve kaçırılan bir haftalık cron'u
 * rahatça kapsıyor. Dışında kalan (bayat) semboller tek tek soruluyor.
 */
const TAZE_PENCERE_GUN = 31;

/**
 * Bu adedin altı "kapandı" sayılır — `numeric(20,8)`in tek birimi.
 *
 * Ölçekli tamsayıda float artığı oluşmuyor; eşik yalnızca kullanıcının
 * yuvarlayarak girdiği satıştan kalan 1e-8'lik tozu listeden ayıklıyor.
 */
const KAPALI_ESIGI = 1e-8;

export interface PortfoySecenegi {
  /**
   * `true` ise `net_degere_dahil = false` hesaplar da dışarıda kalır — Özet'in
   * net servet eğrisi için. Portföy ekranı varsayılanı (`false`) kullanıyor:
   * orada soru "ne tutuyorum", "net servetim ne" değil.
   */
  yalnizNetDegereDahil?: boolean;
}

interface HamIslem {
  id: string;
  tarih: string;
  /** ISO 8601 — aynı günün kayıtlarını giriş sırasına dizmek için */
  created_at: string;
  hesap_id: string;
  tip: string;
  miktar_delta: number | string;
  nakit_delta: number | string;
  /** 🔴 KURUŞ DEĞİL — `numeric(20,8)`, TL cinsinden
      (`20260812170000_birim_fiyat_hassasiyeti.sql`). PostgREST sürüme göre
      sayı ya da metin döndürüyor; `fiyatCevir` ikisini de karşılıyor. */
  birim_fiyat: number | string | null;
  not_metni: string | null;
  enstrumanlar: { sembol: string; ad: string; sinif: string; birim: string } | null;
  hesaplar: { ad: string } | null;
}

/** Bir sembolün `price_date <= gün` olan en son kapanışı. */
interface SonFiyat {
  kapanis: BirimFiyat;
  tarih: string;
  kaynak: string;
}

const ISLEM_SECIMI =
  "id, tarih, created_at, hesap_id, tip, miktar_delta, nakit_delta, birim_fiyat, not_metni, " +
  "enstrumanlar(sembol, ad, sinif, birim), hesaplar(ad)";

const FIYAT_SECIMI = "sembol, price_date, kapanis, kaynak";

const kurusa = (d: number | string | null | undefined): Kurus =>
  d === null || d === undefined ? 0n : BigInt(Math.round(Number(d)));

type Db = Awaited<ReturnType<typeof supabaseSunucu>>;

/**
 * Fiyat okuması düşerse pozisyon "fiyat yok"a iner — ekran açık kalıyor
 * (kısmi hata > tam hata), sebebi sunucu günlüğünde. İşlem okuması ise
 * FIRLATIYOR: okunamayan defter "henüz pozisyon yok" diye gösterilemez.
 */
function fiyatHatasiniKaydet(ad: string, hata: SorguHatasi): void {
  console.error(`[yatirimlar] ${ad} okunamadı, etkilenen pozisyonlar fiyatsız: ${hata.message}`);
}

/** Toplama giren hesapların kimlikleri — her zaman yalnız aktifler. */
async function kapsamdakiHesaplar(db: Db, yalnizNetDegereDahil: boolean): Promise<Set<string>> {
  const { data, error } = await okumayiYenidenDene(() => {
    const sorgu = db.from("hesaplar").select("id").eq("aktif", true);
    return yalnizNetDegereDahil ? sorgu.eq("net_degere_dahil", true) : sorgu;
  }, "hesaplar");
  if (error) throw new Error(`Hesaplar okunamadı: ${error.message}`);
  return new Set((data ?? []).map((h) => h.id));
}

/**
 * Kapsamdaki hesapların bütün yatırım işlemleri, sayfalı.
 *
 * Sıra `tarih, id`: sayfalama kararlı bir ikinci anahtar istiyor
 * (`sayfali.ts`). Defter sırası (aynı gün alış önce) `defter.ts`te kuruluyor.
 */
async function islemleriOku(db: Db, secenek: PortfoySecenegi = {}): Promise<HamIslem[]> {
  const [hesaplar, okuma] = await Promise.all([
    kapsamdakiHesaplar(db, secenek.yalnizNetDegereDahil ?? false),
    tumSatirlariOku(
      (bas, son) =>
        db
          .from("yatirim_islemleri")
          .select(ISLEM_SECIMI)
          .order("tarih")
          .order("id")
          .range(bas, son),
      "yatirim_islemleri",
    ),
  ]);
  if (okuma.error) throw new Error(`Yatırım işlemleri okunamadı: ${okuma.error.message}`);
  return (okuma.data as unknown as HamIslem[]).filter((i) => hesaplar.has(i.hesap_id));
}

/** Satırın defter karşılığı — adet 1e8 ölçekli, tutar kuruş. */
const defterSatiri = (i: HamIslem): DefterSatiri => ({
  id: i.id,
  tarih: i.tarih,
  olusturma: i.created_at,
  tip: i.tip,
  olcekli: i.tip === "temettu" ? 0n : adetOlcekle(i.miktar_delta),
  nakit: kurusa(i.nakit_delta),
  birimFiyat: fiyatCevir(i.birim_fiyat),
});

/** Bir enstrümanın işlemlerinden pozisyon türetir. */
function pozisyonKur(islemler: readonly HamIslem[], fiyat: SonFiyat | undefined): Pozisyon {
  const enst = islemler[0]?.enstrumanlar;
  const { olcekliAdet, maliyet, ortMaliyet, temettu, realize } = defteriIsle(
    islemler.map(defterSatiri),
  );

  const adet = olcekliAdetSayiya(olcekliAdet);
  const sonFiyat = fiyat?.kapanis ?? null;
  const deger = sonFiyat === null ? null : olcekliFiyatToplami(sonFiyat, olcekliAdet);
  const kz = deger === null ? null : deger - maliyet;
  const sembol = enst?.sembol ?? "";

  return {
    sembol,
    ad: enst?.ad ?? sembol,
    sinif: SINIF_ESLEME[enst?.sinif ?? ""] ?? "hisse",
    adet,
    birim: enst?.birim ?? "adet",
    lotSayisi: islemler.length,
    maliyet,
    /* Defterin hassas maliyetinden — kuruşa yuvarlanmış `maliyet`ten bölünseydi
       satıştan sonra 1,25 ₺ "1,249999 ₺" görünürdü (`defter.ts › MALIYET_OLCEK`). */
    ortMaliyet,
    sonFiyat,
    deger,
    kz,
    kzOran: kz === null || maliyet === 0n ? null : Number(kz) / Number(maliyet),
    temettu,
    /* Satış yoksa "gerçekleşen K/Z: 0" yazmak, hiç olmamış bir olayı raporlamak olurdu. */
    realizeKz: islemler.some((i) => i.tip === "satis") ? realize : undefined,
    fiyatTarihi: fiyat?.tarih ?? null,
    sonIslem: [...islemler.map((i) => i.tarih)].sort().at(-1) ?? null,
  };
}

/**
 * Her sembol için `price_date <= gün` olan EN SON kapanış (as-of sorgusu).
 *
 * 🔴 İKİ ADIM, TEK SORGU DEĞİL. Eski hâl tüm geçmişi azalan tarihle okuyup
 * sembolün ilk satırını alıyordu; 1000 satır tavanı son fiyatı bayat bir
 * sembolü sessizce düşürüyordu. Önce son `TAZE_PENCERE_GUN` gün (tek sayfa),
 * orada fiyatı olmayanlar tek tek `limit(1)` ile — `(sembol, price_date desc)`
 * indeksi bu soruyu tek satırda cevaplıyor.
 *
 * Aynı gün iki kaynak varsa sıra `kaynak`a göre kararlı; ilk gelen kalıyor.
 */
async function asOfFiyatlar(
  db: Db,
  semboller: readonly string[],
  gun: string,
): Promise<Map<string, SonFiyat>> {
  const sonuc = new Map<string, SonFiyat>();
  if (semboller.length === 0) return sonuc;

  const pencere = await tumSatirlariOku(
    (bas, son) =>
      db
        .from("fiyatlar")
        .select(FIYAT_SECIMI)
        .in("sembol", [...semboller])
        .gte("price_date", gunEkle(gun, -TAZE_PENCERE_GUN))
        .lte("price_date", gun)
        .order("price_date", { ascending: false })
        .order("sembol")
        .order("kaynak")
        .range(bas, son),
    "fiyatlar",
  );
  if (pencere.error) fiyatHatasiniKaydet("fiyatlar (son pencere)", pencere.error);

  /* Azalan sırada geldiği için bir sembolün İLK görülen satırı en tazesidir.
     `fiyatlar.kapanis` TL cinsinden `numeric(20,8)`; kuruşa yuvarlamak fon
     NAV'ının 6 ondalığını ezerdi — birim fiyat mikro-lira (`para.ts`). */
  for (const f of pencere.data) {
    if (sonuc.has(f.sembol)) continue;
    sonuc.set(f.sembol, { kapanis: fiyatCevir(f.kapanis), tarih: f.price_date, kaynak: f.kaynak });
  }

  const eksikler = semboller.filter((s) => !sonuc.has(s));
  const tekiller = await Promise.all(
    eksikler.map((sembol) =>
      okumayiYenidenDene(
        () =>
          db
            .from("fiyatlar")
            .select(FIYAT_SECIMI)
            .eq("sembol", sembol)
            .lte("price_date", gun)
            .order("price_date", { ascending: false })
            .order("kaynak")
            .limit(1),
        "fiyatlar",
      ),
    ),
  );
  for (const { data, error } of tekiller) {
    if (error) {
      fiyatHatasiniKaydet("fiyatlar (tek sembol)", error);
      continue;
    }
    const f = data?.[0];
    if (f)
      sonuc.set(f.sembol, {
        kapanis: fiyatCevir(f.kapanis),
        tarih: f.price_date,
        kaynak: f.kaynak,
      });
  }
  return sonuc;
}

/**
 * Sembol başına KRONOLOJİK kapanışlar: `baslangic` günündeki as-of fiyat
 * (tohum) + `(baslangic, bitis]` arasındaki her gün.
 *
 * Tohum şart: pencerenin ilk günlerinde fiyat satırı olmayan sembol (hafta
 * sonu, tatil) o günlerde değersiz görünürdü.
 *
 * ⚠️ Pencere okuması düşerse BOŞ harita dönüyor, yarım seri değil. Yarım
 * seri eğriyi sessizce eski bir günde bitirir ve başlıktaki güncel rakamla
 * çelişirdi; boş seri grafiğin boş durumunu çiziyor, sebebi günlükte.
 */
async function fiyatGecmisi(
  db: Db,
  semboller: readonly string[],
  baslangic: string,
  bitis: string,
): Promise<Map<string, FiyatNoktasi[]>> {
  if (semboller.length === 0) return new Map();

  const [tohumlar, pencere] = await Promise.all([
    asOfFiyatlar(db, semboller, baslangic),
    tumSatirlariOku(
      (bas, son) =>
        db
          .from("fiyatlar")
          .select(FIYAT_SECIMI)
          .in("sembol", [...semboller])
          .gt("price_date", baslangic)
          .lte("price_date", bitis)
          .order("price_date")
          .order("sembol")
          .order("kaynak")
          .range(bas, son),
      "fiyatlar",
    ),
  ]);
  if (pencere.error) {
    fiyatHatasiniKaydet("fiyatlar (geçmiş)", pencere.error);
    return new Map();
  }

  const sonuc = new Map<string, FiyatNoktasi[]>();
  for (const [sembol, t] of tohumlar) sonuc.set(sembol, [{ tarih: t.tarih, fiyat: t.kapanis }]);
  for (const f of pencere.data) {
    const liste = sonuc.get(f.sembol) ?? [];
    /* Aynı gün ikinci kaynak: sıra kararlı, ilk gelen kalıyor. */
    if (liste.at(-1)?.tarih === f.price_date) continue;
    sonuc.set(f.sembol, [...liste, { tarih: f.price_date, fiyat: fiyatCevir(f.kapanis) }]);
  }
  return sonuc;
}

/**
 * Hesap başına pozisyonların GÜNCEL piyasa değeri.
 *
 * 🔴 NEDEN GEREKLİ: yatırım hesabının bakiyesi `bakiye_snapshotlari`nda
 * tutulmuyor — tutulsaydı her fiyat değişiminde snapshot yazmak gerekirdi ve
 * bir lot düzenlendiğinde geçmiş yanlış kalırdı. Değer pozisyonlardan türer.
 *
 * Ama o türetme hiçbir yerde yapılmıyordu: 11.395 ₺'lik portföy Özet'te net
 * servete 0 olarak giriyordu (12 Ağu 2026'da ölçüldü). Bu fonksiyon o boşluğu
 * kapatıyor; `hesaplar/sorgular.ts` yatırım tipli hesapların bakiyesini
 * buradan alıyor.
 *
 * Fiyatı çekilemeyen enstrüman toplama KATILMAZ — 1:1 ya da sıfır varsayılmaz
 * (AGENTS §3).
 *
 * 🔴 `tarih` = değere giren EN ESKİ fiyat günü (29 Eyl 2026, grafik testi).
 * Hesap satırı "kurum · tarih" yazıyor; tarih yokken açılış günü görünüyordu
 * ("20 Tem") ve bugünün fiyatıyla hesaplanmış değer iki ay eski sanılıyordu.
 * En yenisi değil en eskisi: toplam, en bayat girdisi kadar taze.
 */
export interface PozisyonDegeri {
  deger: Kurus;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
}

export async function hesapPozisyonDegerleri(): Promise<Map<string, PozisyonDegeri>> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db);

  /* (hesap, sembol) → net ölçekli adet. Temettü adet taşımaz, dışarıda kalıyor. */
  const adetler = new Map<string, { hesapId: string; sembol: string; adet: bigint }>();
  for (const i of islemler) {
    const sembol = i.enstrumanlar?.sembol;
    if (!sembol || i.tip === "temettu") continue;
    const anahtar = `${i.hesap_id}|${sembol}`;
    const onceki = adetler.get(anahtar)?.adet ?? 0n;
    adetler.set(anahtar, {
      hesapId: i.hesap_id,
      sembol,
      adet: onceki + adetOlcekle(i.miktar_delta),
    });
  }
  if (adetler.size === 0) return new Map();

  const semboller = [...new Set([...adetler.values()].map((a) => a.sembol))];
  const fiyatlar = await asOfFiyatlar(db, semboller, bugunIso());

  const sonuc = new Map<string, PozisyonDegeri>();
  for (const { hesapId, sembol, adet } of adetler.values()) {
    const fiyat = fiyatlar.get(sembol);
    if (fiyat === undefined || adet <= 0n) continue;
    const onceki = sonuc.get(hesapId);
    sonuc.set(hesapId, {
      deger: (onceki?.deger ?? 0n) + olcekliFiyatToplami(fiyat.kapanis, adet),
      tarih: onceki === undefined || fiyat.tarih < onceki.tarih ? fiyat.tarih : onceki.tarih,
    });
  }
  return sonuc;
}

export interface PortfoyGecmisi {
  /** Günlük toplam değer + net katkı — `deger-serisi.ts › degerPeriyotlari` */
  degerNoktalari: DegerNoktasi[];
  /** Sembol → kronolojik kapanışlar (as-of tohum dâhil) — sparkline için */
  fiyatSerileri: ReadonlyMap<string, readonly FiyatNoktasi[]>;
}

/**
 * Portföyün GÜNLÜK değer serisi ve aynı okumadan sembol fiyat serileri.
 *
 * `deger(gün) = Σ adet(gün) × as-of fiyat(gün)` — türetim `defter.ts ›
 * degerSerisiTuret`te. Her nokta o güne kadarki net katkıyı da taşıyor;
 * başlıktaki dönem farkı alış/satıştan arındırılabilsin diye.
 *
 * 🔴 NEDEN SAKLANMIYOR, TÜRETİLİYOR
 *
 * Alternatif her akşam bir "portföy değeri" anlık görüntüsü yazmaktı. Üç
 * sebeple reddedildi:
 *   · Yeni tablo + yeni cron + yeni bakım yükü gerekirdi
 *   · Bir lot düzenlenince ya da silinince GEÇMİŞ yanlış kalırdı; türetilen
 *     seri kendini düzeltiyor
 *   · Bugün başlamak için yarını beklemek gerekirdi — türetme geriye dönük
 *     çalışıyor
 *
 * ⚠️ Seri en fazla `GECMIS_GUN` geriye gider — en uzun pencere bu. Fiyat
 *    geçmişi daha kısaysa oradan başlıyor; fiyatı olmayan günler seriye HİÇ
 *    girmiyor — sıfır yazmak portföyü o gün boşalmış gösterirdi (AGENTS §3).
 */
export async function portfoyGecmisiGetir(secenek: PortfoySecenegi = {}): Promise<PortfoyGecmisi> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db, secenek);

  const hareketler: SeriHareketi[] = islemler.flatMap((i) => {
    const sembol = i.enstrumanlar?.sembol;
    if (!sembol) return [];
    return [
      {
        sembol,
        tarih: i.tarih,
        olcekli: i.tip === "temettu" ? 0n : adetOlcekle(i.miktar_delta),
        nakit: kurusa(i.nakit_delta),
      },
    ];
  });
  if (hareketler.length === 0) return { degerNoktalari: [], fiyatSerileri: new Map() };

  const bugun = bugunIso();
  const baslangic = gunEkle(bugun, -GECMIS_GUN);
  const semboller = [...new Set(hareketler.map((h) => h.sembol))];
  const fiyatSerileri = await fiyatGecmisi(db, semboller, baslangic, bugun);

  return {
    degerNoktalari: degerSerisiTuret(hareketler, fiyatSerileri, baslangic, bugun),
    fiyatSerileri,
  };
}

/**
 * Yalnızca değer serisi — Özet'in net servet eğrisi bunu kullanıyor
 * (`hesaplar/sorgular.ts › netServetSerisi`).
 *
 * 🔴 Özet çağırırken `{ yalnizNetDegereDahil: true }` vermeli: kartın üstündeki
 * rakam `net_degere_dahil = false` hesabı saymıyor, eğri de saymamalı.
 */
export async function portfoyDegerSerisi(secenek: PortfoySecenegi = {}): Promise<DegerNoktasi[]> {
  return (await portfoyGecmisiGetir(secenek)).degerNoktalari;
}

/**
 * Tek sembolün kapanış geçmişi — pozisyon detayındaki "Fiyat geçmişi".
 *
 * Kullanıcının pozisyonuna bağlı değil: fiyat tablosu RLS'te herkese okunur
 * (`20260806090100_rls.sql`), sayfa zaten pozisyon yoksa 404 veriyor.
 */
export async function sembolFiyatGecmisi(sembol: string): Promise<FiyatNoktasi[]> {
  const db = await supabaseSunucu();
  const bugun = bugunIso();
  const seriler = await fiyatGecmisi(db, [sembol], gunEkle(bugun, -GECMIS_GUN), bugun);
  return [...(seriler.get(sembol) ?? [])];
}

export interface PortfoyVerisi {
  /** AÇIK pozisyonlar — piyasa değerine göre, fiyatsızlar sonda */
  pozisyonlar: readonly Pozisyon[];
  /**
   * Tamamı satılmış pozisyonlar. Listede YOK ("0 adet · 0,00 ₺ · fiyat yok"
   * satırı hem boş durumu engelliyor hem "X/Y fiyatlandı" sayacını
   * bozuyordu), ama detay sayfası açılabiliyor: yanlış girilmiş bir satışı
   * düzeltmenin yolu orası.
   */
  kapaliPozisyonlar: readonly Pozisyon[];
  lotlar: readonly Lot[];
}

export async function portfoyVerisiniGetir(): Promise<PortfoyVerisi> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db);
  if (islemler.length === 0) return { pozisyonlar: [], kapaliPozisyonlar: [], lotlar: [] };

  const gruplar = new Map<string, HamIslem[]>();
  for (const i of islemler) {
    const sembol = i.enstrumanlar?.sembol;
    if (!sembol) continue;
    gruplar.set(sembol, [...(gruplar.get(sembol) ?? []), i]);
  }

  const fiyatlar = await asOfFiyatlar(db, [...gruplar.keys()], bugunIso());
  const tumu = [...gruplar.entries()].map(([sembol, liste]) =>
    pozisyonKur(liste, fiyatlar.get(sembol)),
  );

  const pozisyonlar = tumu
    .filter((p) => p.adet > KAPALI_ESIGI)
    /* Fiyatı olmayan pozisyon listenin SONUNDA — `portfoy-veri.ts`teki örnek
       sıralamayla aynı sözleşme, ekran ikisini ayırt etmiyor. */
    .sort((a, b) => {
      if (a.deger === null) return b.deger === null ? 0 : 1;
      if (b.deger === null) return -1;
      return Number(b.deger - a.deger);
    });

  const lotlar: Lot[] = islemler
    .filter((i) => ISLEM_ESLEME[i.tip] !== undefined && i.enstrumanlar !== null)
    .map((i) => {
      const temettu = i.tip === "temettu";
      const olcekli = adetOlcekle(i.miktar_delta);
      return {
        id: i.id,
        sembol: i.enstrumanlar?.sembol ?? "",
        islem: ISLEM_ESLEME[i.tip] ?? "alis",
        tarih: i.tarih,
        adet: temettu ? 0 : olcekliAdetSayiya(olcekli < 0n ? -olcekli : olcekli),
        birimFiyat: temettu ? null : fiyatCevir(i.birim_fiyat),
        tutar: temettu ? kurusa(i.nakit_delta) : null,
        /* Komisyon alanı formdan kaldırıldı (12 Ağu 2026); şemada duruyor ama
           bu akıştan her zaman 0 geliyor. */
        komisyon: 0n,
        kurum: i.hesaplar?.ad ?? undefined,
        not: i.not_metni ?? undefined,
      } satisfies Lot;
    });

  return {
    pozisyonlar,
    kapaliPozisyonlar: tumu.filter((p) => p.adet <= KAPALI_ESIGI),
    lotlar,
  };
}

/** `varlik_sinifi` → Özet'te görünen ad. */
const TAZELIK_ADI: Record<string, string> = {
  bist_hisse: "BIST hisse",
  tefas_fon: "TEFAS fon",
  altin: "Gram altın",
  gumus: "Gümüş",
  doviz: "Döviz",
};

/** Kaynak anahtarı → fiyatın NASIL oluştuğunu anlatan cümle. */
const KAYNAK_ACIKLAMASI: Record<string, string> = {
  isyatirim: "Kapanış fiyatı · İş Yatırım",
  tradingview: "Açılış fiyatı · TradingView",
  tefas: "T−1 fiyatlama · TEFAS",
  tcmb: "TCMB kuru",
  genelpara: "Serbest piyasa",
};

const TAZELIK_SIRASI = { eksik: 0, bayat: 1, taze: 2 } as const;

/**
 * Özet'in "Veri tazeliği" kartı — kullanıcının ELİNDE TUTTUĞU varlık
 * sınıflarının fiyatı ne kadar eski.
 *
 * 🔴 KATALOĞUN TAMAMI DEĞİL, KULLANICININ AÇIK POZİSYONLARI. Katalogda ~3.300
 * sembol var; hepsinin tazeliğini listelemek kullanıcıya sahip olmadığı
 * varlıklar hakkında uyarı vermek olurdu. Tamamen satılmış bir sembolün
 * bayat fiyatı da artık hiçbir rakamı etkilemiyor. Kart "benim rakamlarım
 * güvenilir mi" sorusuna cevap veriyor, sistemin sağlık paneli değil.
 *
 * 🔴 SINIFIN EN TAZE FİYATI ALINIYOR, en eskisi değil. Sınıf içinde tek bir
 * sembolün fiyatı çekilememişse bu satır onu göstermiyor — o durum pozisyon
 * satırında zaten "fiyat yok" olarak görünüyor. Burada cevaplanan soru "bu
 * kaynak çalışıyor mu".
 *
 * ⚠️ Açık pozisyon yoksa boş dizi dönüyor ve çağıran boş durumu çiziyor.
 * Sahte bir "her şey güncel" satırı, hiç fiyat çekilmemişken güven verirdi.
 */
export async function fiyatTazeligi(): Promise<TazelikSatiri[]> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db);

  /* sembol → sınıf ve net adet. Temettü adet taşımaz. */
  const semboller = new Map<string, { sinif: string; adet: bigint }>();
  for (const i of islemler) {
    const e = i.enstrumanlar;
    if (!e || i.tip === "temettu") continue;
    const onceki = semboller.get(e.sembol)?.adet ?? 0n;
    semboller.set(e.sembol, { sinif: e.sinif, adet: onceki + adetOlcekle(i.miktar_delta) });
  }

  /* sınıf → o sınıftaki AÇIK semboller */
  const sinifSembolleri = new Map<string, string[]>();
  for (const [sembol, { sinif, adet }] of semboller) {
    if (adet <= 0n) continue;
    sinifSembolleri.set(sinif, [...(sinifSembolleri.get(sinif) ?? []), sembol]);
  }
  if (sinifSembolleri.size === 0) return [];

  const enTaze = await asOfFiyatlar(db, [...sinifSembolleri.values()].flat(), bugunIso());
  const bugun = Date.now();

  return (
    [...sinifSembolleri.entries()]
      .map(([sinif, liste]): TazelikSatiri => {
        const bulunanlar = liste
          .map((s) => enTaze.get(s))
          .filter((f): f is SonFiyat => f !== undefined);

        const ad = TAZELIK_ADI[sinif] ?? sinif;
        if (bulunanlar.length === 0) {
          return {
            sinif: ad,
            sonGuncelleme: null,
            durum: "eksik",
            aciklama: "Fiyat hiç çekilemedi",
          };
        }

        const enYeni = bulunanlar.reduce((a, b) => (a.tarih >= b.tarih ? a : b));
        const gun = Math.floor(
          (bugun - new Date(`${enYeni.tarih}T00:00:00`).getTime()) / 86_400_000,
        );

        return {
          sinif: ad,
          sonGuncelleme: enYeni.tarih,
          durum: gun > BAYAT_GUN ? "bayat" : "taze",
          aciklama: KAYNAK_ACIKLAMASI[enYeni.kaynak] ?? enYeni.kaynak,
        };
      })
      /* Sorunlu satır ÜSTTE: kart uzadığında kullanıcının görmesi gereken şey
       "her şey yolunda" değil, yolunda olmayan. */
      .sort(
        (a, b) =>
          TAZELIK_SIRASI[a.durum] - TAZELIK_SIRASI[b.durum] || a.sinif.localeCompare(b.sinif, "tr"),
      )
  );
}
