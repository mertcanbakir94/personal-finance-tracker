import type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
import type { IslemKaydi } from "@/features/islemler/tipler";
import { hesapPozisyonDegerleri, portfoyDegerSerisi } from "@/features/yatirimlar/sorgular";
import { type BakiyeNoktasi, donemFarki, sonNoktalar } from "@/lib/bakiye-defteri";
import { bugunIso } from "@/lib/bicimle";
import type { DegerNoktasi } from "@/lib/deger-serisi";
import type { Kurus } from "@/lib/para";
import { PENCERE } from "@/lib/portfoy-serisi";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import { supabaseSunucu } from "@/lib/supabase/server";
import { gunEkle } from "@/lib/takvim";
import { okumayiYenidenDene } from "@/lib/yeniden-dene";
import { kurusaCevir } from "./bakiye-yazimi";
import type { HesapDetayi, HesapKaydi } from "./tipler";

/**
 * Account reads for Server Components. Not a Server Action module, so nothing here is exposed as
 * an endpoint.
 */

const YATIRIM_TIPLERI: readonly HesapTipi[] = ["hisse", "yatirim_fonu"];

const SERI_UZUNLUGU = 7;

/** Derives balance, change and series from the snapshots, falling back to the opening balance. */
function ozet(noktalar: readonly BakiyeNoktasi[], acilis: BakiyeNoktasi, bugun: string) {
  const son = noktalar.at(-1) ?? acilis;

  return {
    bakiyeKurus: son.kurus.toString(),
    farkKurus: donemFarki(noktalar, acilis.kurus, bugun).toString(),
    sonSnapshot: son.tarih,
    acilisKurus: acilis.kurus.toString(),
    seri: sonNoktalar(noktalar, acilis.kurus, SERI_UZUNLUGU).map((k) => Number(k) / 100),
  };
}

/**
 * Active accounts of the user with their balance history. Throws on error, so a failure never
 * looks like an empty account list.
 */
export async function hesaplariGetir(): Promise<HesapKaydi[]> {
  const supabase = await supabaseSunucu();

  const { data: satirlar, error } = await okumayiYenidenDene(
    () =>
      supabase
        .from("hesaplar")
        .select(
          "id, ad, tip, grup, para_birimi, net_degere_dahil, acilis_bakiyesi, acilis_tarihi, kurum_anahtari",
        )
        .eq("aktif", true)
        .order("created_at", { ascending: true }),
    "hesaplar",
  );

  if (error) throw new Error(`Hesaplar okunamadı: ${error.message}`);
  if (!satirlar || satirlar.length === 0) return [];

  const { data: snapshotlar, error: snapshotHatasi } = await tumSatirlariOku(
    (bas, son) =>
      supabase
        .from("bakiye_snapshotlari")
        .select("hesap_id, tarih, tl_karsiligi")
        .in(
          "hesap_id",
          satirlar.map((s) => s.id),
        )
        .order("tarih", { ascending: true })
        .order("hesap_id", { ascending: true })
        .range(bas, son),
    "bakiye_snapshotlari",
  );

  if (snapshotHatasi) throw new Error(`Bakiye geçmişi okunamadı: ${snapshotHatasi.message}`);

  const gruplu = new Map<string, BakiyeNoktasi[]>();
  for (const s of snapshotlar) {
    const liste = gruplu.get(s.hesap_id) ?? [];
    liste.push({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) });
    gruplu.set(s.hesap_id, liste);
  }

  const pozisyonDegerleri = await hesapPozisyonDegerleri();
  const bugun = bugunIso();

  return satirlar.map((satir) => {
    const tip = satir.tip as HesapTipi;
    const temel = ozet(
      gruplu.get(satir.id) ?? [],
      { tarih: satir.acilis_tarihi, kurus: kurusaCevir(satir.acilis_bakiyesi) },
      bugun,
    );
    const pozisyonDegeri = pozisyonDegerleri.get(satir.id);

    return {
      id: satir.id,
      ad: satir.ad,
      tip,
      grup: satir.grup as HesapGrubu,
      kurumAnahtari: satir.kurum_anahtari,
      paraBirimi: satir.para_birimi,
      netDegereDahil: satir.net_degere_dahil,
      ...temel,
      ...(YATIRIM_TIPLERI.includes(tip) && pozisyonDegeri !== undefined
        ? {
            bakiyeKurus: pozisyonDegeri.deger.toString(),
            farkKurus: "0",
            sonSnapshot: pozisyonDegeri.tarih,
            seri: [Number(pozisyonDegeri.deger) / 100],
          }
        : {}),
    };
  });
}

/** Accounts needed by the app shell. */
export async function kabukHesaplari(): Promise<HesapKaydi[]> {
  try {
    return await hesaplariGetir();
  } catch {
    return [];
  }
}

/** Whether the user has any real account; controls the sample data. */
/** Daily net worth series: cash accounts plus the value of the investments. */
export async function netServetSerisi(): Promise<DegerNoktasi[]> {
  const supabase = await supabaseSunucu();

  const [yatirimNoktalari, { data: hesapSatirlari, error: hesapHatasi }] = await Promise.all([
    portfoyDegerSerisi({ yalnizNetDegereDahil: true }),
    okumayiYenidenDene(
      () =>
        supabase
          .from("hesaplar")
          .select("id, tip, acilis_bakiyesi, acilis_tarihi")
          .eq("aktif", true)
          .eq("net_degere_dahil", true),
      "hesaplar",
    ),
  ]);

  if (hesapHatasi) throw new Error(`Hesaplar okunamadı: ${hesapHatasi.message}`);

  const nakitHesaplar = (hesapSatirlari ?? []).filter(
    (h) => !YATIRIM_TIPLERI.includes(h.tip as HesapTipi),
  );

  const { data: snapshotlar, error: snapshotHatasi } =
    nakitHesaplar.length === 0
      ? { data: [], error: null }
      : await tumSatirlariOku(
          (bas, son) =>
            supabase
              .from("bakiye_snapshotlari")
              .select("hesap_id, tarih, tl_karsiligi")
              .in(
                "hesap_id",
                nakitHesaplar.map((h) => h.id),
              )
              .order("tarih", { ascending: true })
              .order("hesap_id", { ascending: true })
              .range(bas, son),
          "bakiye_snapshotlari",
        );

  if (snapshotHatasi) throw new Error(`Bakiye geçmişi okunamadı: ${snapshotHatasi.message}`);

  /* Account id to chronological snapshots: one query, grouped in memory. */
  const gruplu = new Map<string, BakiyeNoktasi[]>();
  for (const s of snapshotlar) {
    const liste = gruplu.get(s.hesap_id) ?? [];
    liste.push({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) });
    gruplu.set(s.hesap_id, liste);
  }

  const bugun = bugunIso();
  const tarihler = [...yatirimNoktalari.map((n) => n.tarih), ...snapshotlar.map((s) => s.tarih)];
  if (tarihler.length === 0) return [];
  const ilkVeri = tarihler.reduce((a, b) => (b < a ? b : a));
  const sonVeri = tarihler.reduce((a, b) => (b > a ? b : a));
  const enEski = gunEkle(bugun, -PENCERE.yillik);
  const bas = ilkVeri > enEski ? ilkVeri : enEski;
  const bitis = sonVeri > bugun ? sonVeri : bugun;

  const yatirimHaritasi = new Map(yatirimNoktalari.map((n) => [n.tarih, n.kurus]));
  const yatirimIlk = yatirimNoktalari[0]?.tarih;
  const yatirimSon = yatirimNoktalari.at(-1)?.tarih;

  const imlecler = nakitHesaplar.map((h) => ({
    liste: gruplu.get(h.id) ?? [],
    acilisTarihi: h.acilis_tarihi,
    acilis: kurusaCevir(h.acilis_bakiyesi),
    i: 0,
    son: undefined as Kurus | undefined,
  }));

  const noktalar: DegerNoktasi[] = [];
  for (let gun = bas; gun <= bitis; gun = gunEkle(gun, 1)) {
    const yatirim = yatirimHaritasi.get(gun);
    const yatirimBosluk =
      yatirim === undefined &&
      yatirimIlk !== undefined &&
      yatirimSon !== undefined &&
      gun >= yatirimIlk &&
      gun <= yatirimSon;

    let toplam = yatirim ?? 0n;
    for (const h of imlecler) {
      for (let s = h.liste[h.i]; s !== undefined && s.tarih <= gun; s = h.liste[h.i]) {
        h.son = s.kurus;
        h.i += 1;
      }
      if (h.son !== undefined) {
        toplam += h.son;
      } else if (h.acilisTarihi <= gun) {
        toplam += h.acilis;
      }
    }

    if (!yatirimBosluk) noktalar.push({ tarih: gun, kurus: toplam });
  }
  return noktalar;
}

/** Archived accounts (`aktif = false`). */
export async function arsivlenmisHesaplariGetir(): Promise<HesapKaydi[]> {
  const supabase = await supabaseSunucu();

  const { data: satirlar, error } = await supabase
    .from("hesaplar")
    .select("id, ad, tip, grup, para_birimi, net_degere_dahil, acilis_tarihi, kurum_anahtari")
    .eq("aktif", false)
    .order("created_at", { ascending: true });

  if (error || !satirlar) return [];

  return satirlar.map((s) => ({
    id: String(s.id),
    ad: String(s.ad),
    tip: s.tip,
    grup: s.grup,
    paraBirimi: String(s.para_birimi),
    netDegereDahil: s.net_degere_dahil !== false,
    kurumAnahtari: s.kurum_anahtari === null ? null : String(s.kurum_anahtari),
    bakiyeKurus: "0",
    farkKurus: "0",
    acilisKurus: "0",
    seri: [],
    sonSnapshot: String(s.acilis_tarihi),
  }));
}

const ISLEM_LISTESI = 50;

/** `/hesap/[id]`: all balance points and the latest transactions of an account. */
export async function hesapDetayiGetir(id: string): Promise<HesapDetayi | null> {
  const kayit = (await hesaplariGetir()).find((h) => h.id === id);
  if (!kayit) return null;

  const supabase = await supabaseSunucu();

  const [noktaOkuma, islemOkuma] = await Promise.all([
    tumSatirlariOku(
      (bas, son) =>
        supabase
          .from("bakiye_snapshotlari")
          .select("tarih, tl_karsiligi")
          .eq("hesap_id", id)
          .order("tarih", { ascending: true })
          .range(bas, son),
      "bakiye_snapshotlari",
    ),
    okumayiYenidenDene(
      () =>
        supabase
          .from("islemler")
          .select("id, tip, kategori, tarih, tutar, odeme_yontemi, tekrar_gunu, not_metni", {
            count: "exact",
          })
          .eq("hesap_id", id)
          .order("tarih", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(ISLEM_LISTESI),
      "islemler",
    ),
  ]);

  if (noktaOkuma.error) throw new Error(`Bakiye geçmişi okunamadı: ${noktaOkuma.error.message}`);
  if (islemOkuma.error) throw new Error(`İşlemler okunamadı: ${islemOkuma.error.message}`);

  const islemler: IslemKaydi[] = (islemOkuma.data ?? []).map((i) => ({
    id: i.id,
    tip: i.tip,
    kategoriId: i.kategori,
    tarih: i.tarih,
    tutarKurus: kurusaCevir(i.tutar).toString(),
    odemeYontemi: i.odeme_yontemi,
    tekrarGunu: i.tekrar_gunu,
    not: i.not_metni,
  }));

  return {
    kayit,
    noktalar: noktaOkuma.data.map((s) => ({
      tarih: s.tarih,
      kurus: kurusaCevir(s.tl_karsiligi).toString(),
    })),
    islemler,
    islemSayisi: islemOkuma.count ?? islemler.length,
  };
}

export async function hesapVarMi(): Promise<boolean> {
  const supabase = await supabaseSunucu();

  const { count } = await supabase
    .from("hesaplar")
    .select("id", { count: "exact", head: true })
    .eq("aktif", true);

  return (count ?? 0) > 0;
}
