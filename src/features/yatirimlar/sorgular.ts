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

/** Position reads for Server Components. Not a Server Action module. */

/** `varlik_sinifi` (database) → `VarlikSinifi` (UI). */
const SINIF_ESLEME: Record<string, VarlikSinifi> = {
  bist_hisse: "hisse",
  tefas_fon: "fon",
  altin: "altin",
  gumus: "altin",
  doviz: "doviz",
};

const ISLEM_ESLEME: Record<string, Lot["islem"]> = {
  alis: "alis",
  satis: "satis",
  temettu: "temettu",
};

/** Length of the value series in days. */
const GECMIS_GUN = PENCERE.yillik;

/** First window in days when looking for the last price. */
const TAZE_PENCERE_GUN = 31;

/** Quantities below this count as closed: one unit of `numeric(20,8)`. */
const KAPALI_ESIGI = 1e-8;

export interface PortfoySecenegi {
  /** When `true`, accounts excluded from net worth are left out. */
  yalnizNetDegereDahil?: boolean;
}

interface HamIslem {
  id: string;
  tarih: string;
  created_at: string;
  hesap_id: string;
  tip: string;
  miktar_delta: number | string;
  nakit_delta: number | string;
  /** Not kuruş: `numeric(20,8)` in TL. */
  birim_fiyat: number | string | null;
  not_metni: string | null;
  enstrumanlar: { sembol: string; ad: string; sinif: string; birim: string } | null;
  hesaplar: { ad: string } | null;
}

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

/** A failed price read shows the position as "no price" and keeps the page usable. */
function fiyatHatasiniKaydet(ad: string, hata: SorguHatasi): void {
  console.error(`[yatirimlar] ${ad} okunamadı, etkilenen pozisyonlar fiyatsız: ${hata.message}`);
}

async function kapsamdakiHesaplar(db: Db, yalnizNetDegereDahil: boolean): Promise<Set<string>> {
  const { data, error } = await okumayiYenidenDene(() => {
    const sorgu = db.from("hesaplar").select("id").eq("aktif", true);
    return yalnizNetDegereDahil ? sorgu.eq("net_degere_dahil", true) : sorgu;
  }, "hesaplar");
  if (error) throw new Error(`Hesaplar okunamadı: ${error.message}`);
  return new Set((data ?? []).map((h) => h.id));
}

/** All investment transactions of the given accounts, paged with a stable order. */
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

const defterSatiri = (i: HamIslem): DefterSatiri => ({
  id: i.id,
  tarih: i.tarih,
  olusturma: i.created_at,
  tip: i.tip,
  olcekli: i.tip === "temettu" ? 0n : adetOlcekle(i.miktar_delta),
  nakit: kurusa(i.nakit_delta),
  birimFiyat: fiyatCevir(i.birim_fiyat),
});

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
    ortMaliyet,
    sonFiyat,
    deger,
    kz,
    kzOran: kz === null || maliyet === 0n ? null : Number(kz) / Number(maliyet),
    temettu,
    realizeKz: islemler.some((i) => i.tip === "satis") ? realize : undefined,
    fiyatTarihi: fiyat?.tarih ?? null,
    sonIslem: [...islemler.map((i) => i.tarih)].sort().at(-1) ?? null,
  };
}

/** Latest closing price per symbol with `price_date <= gun` (as-of query). */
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

/** Closing prices per symbol: the as-of price on the first day, then every day in the range. */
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
    if (liste.at(-1)?.tarih === f.price_date) continue;
    sonuc.set(f.sembol, [...liste, { tarih: f.price_date, fiyat: fiyatCevir(f.kapanis) }]);
  }
  return sonuc;
}

/** Current market value of the positions per account. */
export interface PozisyonDegeri {
  deger: Kurus;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
}

export async function hesapPozisyonDegerleri(): Promise<Map<string, PozisyonDegeri>> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db);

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
  degerNoktalari: DegerNoktasi[];
  fiyatSerileri: ReadonlyMap<string, readonly FiyatNoktasi[]>;
}

/** Daily value series of the portfolio and the price series of its symbols. */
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

/** Value series only, used by the net worth chart. */
export async function portfoyDegerSerisi(secenek: PortfoySecenegi = {}): Promise<DegerNoktasi[]> {
  return (await portfoyGecmisiGetir(secenek)).degerNoktalari;
}

/** Closing price history of one symbol. */
export async function sembolFiyatGecmisi(sembol: string): Promise<FiyatNoktasi[]> {
  const db = await supabaseSunucu();
  const bugun = bugunIso();
  const seriler = await fiyatGecmisi(db, [sembol], gunEkle(bugun, -GECMIS_GUN), bugun);
  return [...(seriler.get(sembol) ?? [])];
}

export interface PortfoyVerisi {
  pozisyonlar: readonly Pozisyon[];
  /** Fully sold positions, kept apart from the open ones. */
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

const TAZELIK_ADI: Record<string, string> = {
  bist_hisse: "BIST hisse",
  tefas_fon: "TEFAS fon",
  altin: "Gram altın",
  gumus: "Gümüş",
  doviz: "Döviz",
};

const KAYNAK_ACIKLAMASI: Record<string, string> = {
  isyatirim: "Kapanış fiyatı · İş Yatırım",
  tradingview: "Açılış fiyatı · TradingView",
  tefas: "T−1 fiyatlama · TEFAS",
  tcmb: "TCMB kuru",
  genelpara: "Serbest piyasa",
};

const TAZELIK_SIRASI = { eksik: 0, bayat: 1, taze: 2 } as const;

/** Data freshness for the asset classes the user holds. */
export async function fiyatTazeligi(): Promise<TazelikSatiri[]> {
  const db = await supabaseSunucu();
  const islemler = await islemleriOku(db);

  const semboller = new Map<string, { sinif: string; adet: bigint }>();
  for (const i of islemler) {
    const e = i.enstrumanlar;
    if (!e || i.tip === "temettu") continue;
    const onceki = semboller.get(e.sembol)?.adet ?? 0n;
    semboller.set(e.sembol, { sinif: e.sinif, adet: onceki + adetOlcekle(i.miktar_delta) });
  }

  const sinifSembolleri = new Map<string, string[]>();
  for (const [sembol, { sinif, adet }] of semboller) {
    if (adet <= 0n) continue;
    sinifSembolleri.set(sinif, [...(sinifSembolleri.get(sinif) ?? []), sembol]);
  }
  if (sinifSembolleri.size === 0) return [];

  const enTaze = await asOfFiyatlar(db, [...sinifSembolleri.values()].flat(), bugunIso());
  const bugun = Date.now();

  return [...sinifSembolleri.entries()]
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
      const gun = Math.floor((bugun - new Date(`${enYeni.tarih}T00:00:00`).getTime()) / 86_400_000);

      return {
        sinif: ad,
        sonGuncelleme: enYeni.tarih,
        durum: gun > BAYAT_GUN ? "bayat" : "taze",
        aciklama: KAYNAK_ACIKLAMASI[enYeni.kaynak] ?? enYeni.kaynak,
      };
    })
    .sort(
      (a, b) =>
        TAZELIK_SIRASI[a.durum] - TAZELIK_SIRASI[b.durum] || a.sinif.localeCompare(b.sinif, "tr"),
    );
}
