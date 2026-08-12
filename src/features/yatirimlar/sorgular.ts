import { BAYAT_GUN, type TazelikSatiri } from "@/features/yatirimlar/tipler";
import type { DegerNoktasi } from "@/lib/deger-serisi";
import { type BirimFiyat, birimMaliyet, fiyatCevir, fiyatToplami, type Kurus } from "@/lib/para";
import type { Lot, Pozisyon, VarlikSinifi } from "@/lib/portfoy-veri";
import { supabaseSunucu } from "@/lib/supabase/server";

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
 * için ağırlıklı ortalama hem yeterli hem çok daha basit.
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

interface HamIslem {
  id: string;
  tarih: string;
  tip: string;
  miktar_delta: number | string;
  nakit_delta: number;
  /** 🔴 KURUŞ DEĞİL — `numeric(20,8)`, TL cinsinden
      (`20260812170000_birim_fiyat_hassasiyeti.sql`). PostgREST sürüme göre
      sayı ya da metin döndürüyor; `fiyatCevir` ikisini de karşılıyor. */
  birim_fiyat: number | string | null;
  not_metni: string | null;
  enstrumanlar: { sembol: string; ad: string; sinif: string; birim: string } | null;
  hesaplar: { ad: string } | null;
}

const kurusa = (d: number | string | null | undefined): Kurus =>
  d === null || d === undefined ? 0n : BigInt(Math.round(Number(d)));

/** Bir enstrümanın işlemlerinden pozisyon türetir. */
function pozisyonKur(
  islemler: readonly HamIslem[],
  fiyat: { kapanis: BirimFiyat; tarih: string } | undefined,
): Pozisyon {
  const enst = islemler[0]?.enstrumanlar;

  let adet = 0;
  let maliyet = 0n;
  let temettu = 0n;

  /* Kronolojik sıra ŞART: satışta o ana kadarki ortalama maliyet düşülüyor,
     sıra bozulursa düşülen tutar yanlış olur. */
  for (const i of [...islemler].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    const delta = Number(i.miktar_delta);
    if (i.tip === "temettu") {
      temettu += kurusa(i.nakit_delta);
      continue;
    }
    if (delta > 0) {
      adet += delta;
      maliyet += fiyatToplami(fiyatCevir(i.birim_fiyat), delta);
      continue;
    }
    /* Satış: kalan maliyeti oranla azalt — BİRİM maliyet değişmez, ağırlıklı
       ortalamanın tanımı bu. */
    const satilan = Math.min(-delta, adet);
    if (adet > 0) maliyet -= (maliyet * BigInt(Math.round(satilan))) / BigInt(Math.round(adet));
    adet -= satilan;
  }

  const sonFiyat = fiyat?.kapanis ?? null;
  const deger = sonFiyat === null ? null : fiyatToplami(sonFiyat, adet);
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
    ortMaliyet: birimMaliyet(maliyet, adet),
    sonFiyat,
    deger,
    kz,
    kzOran: kz === null || maliyet === 0n ? null : Number(kz) / Number(maliyet),
    temettu,
    fiyatTarihi: fiyat?.tarih ?? null,
    sonIslem: [...islemler.map((i) => i.tarih)].sort().at(-1) ?? null,
  };
}

type Db = Awaited<ReturnType<typeof supabaseSunucu>>;

/** Her sembol için `price_date <= bugün` olan EN SON kapanış (as-of sorgusu). */
async function asOfFiyatlar(
  db: Db,
  semboller: readonly string[],
  bugun: string,
): Promise<Map<string, { kapanis: BirimFiyat; tarih: string }>> {
  const sonuc = new Map<string, { kapanis: BirimFiyat; tarih: string }>();
  if (semboller.length === 0) return sonuc;

  const { data } = await db
    .from("fiyatlar")
    .select("sembol, price_date, kapanis")
    .in("sembol", semboller)
    .lte("price_date", bugun)
    .order("price_date", { ascending: false });

  /* Azalan sırada geldiği için bir sembolün İLK görülen satırı en tazesidir.
     Hafta sonu, tatil ve kaçırılan cron bu tek desenle çözülüyor. */
  for (const f of data ?? []) {
    if (sonuc.has(f.sembol)) continue;
    /* `fiyatlar.kapanis` TL cinsinden `numeric(20,8)`; birim fiyat alanları
       mikro-lira (`para.ts › BirimFiyat`). Kuruşa yuvarlamak fon NAV'ının 6
       ondalığını ezerdi — bu sütunun düzeltilme sebebi tam olarak oydu. */
    sonuc.set(f.sembol, {
      kapanis: fiyatCevir(f.kapanis),
      tarih: f.price_date,
    });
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
 */
export async function hesapPozisyonDegerleri(): Promise<Map<string, Kurus>> {
  const db = await supabaseSunucu();
  const { data } = await db
    .from("yatirim_islemleri")
    .select("hesap_id, tip, miktar_delta, enstrumanlar(sembol)");

  const satirlar = (data ?? []) as unknown as {
    hesap_id: string;
    tip: string;
    miktar_delta: number | string;
    enstrumanlar: { sembol: string } | null;
  }[];
  if (satirlar.length === 0) return new Map();

  /* (hesap, sembol) → net adet. Temettü adet taşımaz, dışarıda kalıyor. */
  const adetler = new Map<string, number>();
  const semboller = new Set<string>();
  for (const s of satirlar) {
    const sembol = s.enstrumanlar?.sembol;
    if (!sembol || s.tip === "temettu") continue;
    semboller.add(sembol);
    const anahtar = `${s.hesap_id}|${sembol}`;
    adetler.set(anahtar, (adetler.get(anahtar) ?? 0) + Number(s.miktar_delta));
  }

  const bugun = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const fiyatlar = await asOfFiyatlar(db, [...semboller], bugun);

  const sonuc = new Map<string, Kurus>();
  for (const [anahtar, adet] of adetler) {
    const [hesapId, sembol] = anahtar.split("|");
    const fiyat = sembol === undefined ? undefined : fiyatlar.get(sembol);
    if (hesapId === undefined || fiyat === undefined || adet <= 0) continue;
    sonuc.set(hesapId, (sonuc.get(hesapId) ?? 0n) + fiyatToplami(fiyat.kapanis, adet));
  }
  return sonuc;
}

/**
 * Portföyün GÜNLÜK değer serisi — `deger(gün) = Σ adet(gün) × as-of fiyat(gün)`.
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
 * ⚠️ Seri, FİYAT geçmişi kadar geriye gider. `fiyat-cek.ts`in 30 günlük telafi
 *    penceresi kadar veri var ve cron çalıştıkça büyüyor. Fiyatı olmayan
 *    günler seriye HİÇ girmiyor — sıfır yazmak portföyü o gün boşalmış
 *    gösterirdi (AGENTS §3).
 */
export async function portfoyDegerSerisi(): Promise<DegerNoktasi[]> {
  const db = await supabaseSunucu();

  const { data: islemVeri } = await db
    .from("yatirim_islemleri")
    .select("tarih, tip, miktar_delta, enstrumanlar(sembol)")
    .order("tarih");

  const islemler = (islemVeri ?? []) as unknown as {
    tarih: string;
    tip: string;
    miktar_delta: number | string;
    enstrumanlar: { sembol: string } | null;
  }[];
  if (islemler.length === 0) return [];

  const semboller = [
    ...new Set(islemler.map((i) => i.enstrumanlar?.sembol).filter((s): s is string => !!s)),
  ];

  const { data: fiyatVeri } = await db
    .from("fiyatlar")
    .select("sembol, price_date, kapanis")
    .in("sembol", semboller)
    .order("price_date");

  const fiyatlar = (fiyatVeri ?? []).map((f) => ({
    sembol: f.sembol,
    tarih: f.price_date,
    fiyat: fiyatCevir(f.kapanis),
  }));
  if (fiyatlar.length === 0) return [];

  /* Pencere: fiyatın başladığı gün ile bugün arası. Fiyattan önceki günler
     değerlenemez, ilk alımdan önceki günler zaten sıfır. */
  const ilkFiyat = fiyatlar[0]?.tarih;
  const bugun = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (ilkFiyat === undefined) return [];

  const noktalar: DegerNoktasi[] = [];
  for (let g = new Date(`${ilkFiyat}T00:00:00Z`); ; g.setUTCDate(g.getUTCDate() + 1)) {
    const gun = g.toISOString().slice(0, 10);
    if (gun > bugun) break;

    let toplam = 0n;
    let fiyatlananVar = false;
    for (const sembol of semboller) {
      /* O güne kadarki net adet — temettü adet taşımaz. */
      const adet = islemler
        .filter((i) => i.enstrumanlar?.sembol === sembol && i.tarih <= gun && i.tip !== "temettu")
        .reduce((t, i) => t + Number(i.miktar_delta), 0);
      if (adet <= 0) continue;

      /* As-of: o güne eşit ya da ondan önceki EN SON fiyat. */
      const fiyat = fiyatlar.filter((f) => f.sembol === sembol && f.tarih <= gun).at(-1);
      if (!fiyat) continue;

      fiyatlananVar = true;
      toplam += fiyatToplami(fiyat.fiyat, adet);
    }
    if (fiyatlananVar) noktalar.push({ tarih: gun, kurus: toplam });
  }

  return noktalar;
}

export interface PortfoyVerisi {
  pozisyonlar: readonly Pozisyon[];
  lotlar: readonly Lot[];
}

export async function portfoyVerisiniGetir(): Promise<PortfoyVerisi> {
  const db = await supabaseSunucu();
  const { data } = await db
    .from("yatirim_islemleri")
    .select(
      "id, tarih, tip, miktar_delta, nakit_delta, birim_fiyat, not_metni, " +
        "enstrumanlar(sembol, ad, sinif, birim), hesaplar(ad)",
    )
    .order("tarih");

  const islemler = (data ?? []) as unknown as HamIslem[];
  if (islemler.length === 0) return { pozisyonlar: [], lotlar: [] };

  const gruplar = new Map<string, HamIslem[]>();
  for (const i of islemler) {
    const sembol = i.enstrumanlar?.sembol;
    if (!sembol) continue;
    gruplar.set(sembol, [...(gruplar.get(sembol) ?? []), i]);
  }

  const bugun = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const fiyatlar = await asOfFiyatlar(db, [...gruplar.keys()], bugun);

  const pozisyonlar = [...gruplar.entries()]
    .map(([sembol, liste]) => pozisyonKur(liste, fiyatlar.get(sembol)))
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
      return {
        id: i.id,
        sembol: i.enstrumanlar?.sembol ?? "",
        islem: ISLEM_ESLEME[i.tip] ?? "alis",
        tarih: i.tarih,
        adet: temettu ? 0 : Math.abs(Number(i.miktar_delta)),
        birimFiyat: temettu ? null : fiyatCevir(i.birim_fiyat),
        tutar: temettu ? kurusa(i.nakit_delta) : null,
        /* Komisyon alanı formdan kaldırıldı (12 Ağu 2026); şemada duruyor ama
           bu akıştan her zaman 0 geliyor. */
        komisyon: 0n,
        kurum: i.hesaplar?.ad ?? undefined,
        not: i.not_metni ?? undefined,
      } satisfies Lot;
    });

  return { pozisyonlar, lotlar };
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
 * Özet'in "Veri tazeliği" kartı — kullanıcının SAHİP OLDUĞU varlık sınıflarının
 * fiyatı ne kadar eski.
 *
 * 🔴 KATALOĞUN TAMAMI DEĞİL, KULLANICININ PORTFÖYÜ. Katalogda ~3.300 sembol
 * var; hepsinin tazeliğini listelemek kullanıcıya sahip olmadığı varlıklar
 * hakkında uyarı vermek olurdu. Kart "benim rakamlarım güvenilir mi" sorusuna
 * cevap veriyor, sistemin sağlık paneli değil.
 *
 * 🔴 SINIFIN EN TAZE FİYATI ALINIYOR, en eskisi değil. Sınıf içinde tek bir
 * sembolün fiyatı çekilememişse bu satır onu göstermiyor — o durum pozisyon
 * satırında zaten "fiyat yok" olarak görünüyor. Burada cevaplanan soru "bu
 * kaynak çalışıyor mu".
 *
 * ⚠️ Hiç işlem yoksa boş dizi dönüyor ve çağıran boş durumu çiziyor. Sahte bir
 * "her şey güncel" satırı, hiç fiyat çekilmemişken güven verirdi.
 */
export async function fiyatTazeligi(): Promise<TazelikSatiri[]> {
  const db = await supabaseSunucu();

  const { data: islemVeri } = await db
    .from("yatirim_islemleri")
    .select("enstrumanlar(sembol, sinif)");

  const satirlar = (islemVeri ?? []) as unknown as {
    enstrumanlar: { sembol: string; sinif: string } | null;
  }[];

  /* sınıf → o sınıftaki semboller. Aynı sembol birden çok lotta geçiyor. */
  const sinifSembolleri = new Map<string, Set<string>>();
  for (const s of satirlar) {
    const e = s.enstrumanlar;
    if (!e) continue;
    const kume = sinifSembolleri.get(e.sinif) ?? new Set<string>();
    kume.add(e.sembol);
    sinifSembolleri.set(e.sinif, kume);
  }
  if (sinifSembolleri.size === 0) return [];

  const tumSemboller = [...sinifSembolleri.values()].flatMap((k) => [...k]);
  const { data: fiyatVeri } = await db
    .from("fiyatlar")
    .select("sembol, price_date, kaynak")
    .in("sembol", tumSemboller)
    .order("price_date", { ascending: false });

  /* Azalan sırada geldiği için sembolün İLK görülen satırı en tazesi. */
  const enTaze = new Map<string, { tarih: string; kaynak: string }>();
  for (const f of fiyatVeri ?? []) {
    if (enTaze.has(f.sembol)) continue;
    enTaze.set(f.sembol, { tarih: f.price_date, kaynak: f.kaynak });
  }

  const bugun = Date.now();

  return (
    [...sinifSembolleri.entries()]
      .map(([sinif, semboller]): TazelikSatiri => {
        const bulunanlar = [...semboller]
          .map((s) => enTaze.get(s))
          .filter((f): f is { tarih: string; kaynak: string } => f !== undefined);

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
