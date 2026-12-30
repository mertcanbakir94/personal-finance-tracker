"use server";

import { revalidatePath } from "next/cache";
/* Same limit as the `hesaplar.ad` column. */
import { EN_UZUN_AD } from "@/features/hesaplar/tipler";
import { bugunIso, tarihUzun } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { adetMetniniCoz, adetOlcekle, fiyatMetni, olcekliAdetSayiya } from "@/lib/para";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import { supabaseSunucu } from "@/lib/supabase/server";
import { ilkEksiBakiye, type SiraliHareket } from "./defter";
import {
  EN_FAZLA_MIKTAR,
  EN_UZUN_NOT,
  type EylemSonucu,
  MIKTAR_ONDALIK,
  type YatirimGirdisi,
  type YatirimHesabi,
} from "./tipler";

/** Investment writes. Uses the user's own session, so RLS applies. */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

const YATIRIM_HESAP_TIPLERI = ["hisse", "yatirim_fonu"] as const;

const OLCEK = 10n ** BigInt(MIKTAR_ONDALIK);

/** Revalidates the whole tree, because a position affects several pages. */
const tazele = () => revalidatePath("/", "layout");

function mikroCoz(metin: string): bigint | null {
  if (!/^\d{1,18}$/.test(metin)) return null;
  return BigInt(metin);
}

const EN_FAZLA_OLCEKLI = BigInt(EN_FAZLA_MIKTAR) * OLCEK;

/** Scales a quantity to an integer with 8 decimals, matching `numeric(20,8)`. */
function miktarCoz(metin: string): bigint | null {
  const olcekli = adetMetniniCoz(metin);
  if (olcekli === null || olcekli <= 0n || olcekli > EN_FAZLA_OLCEKLI) return null;
  return olcekli;
}

function miktarMetni(olcekli: bigint): string {
  const negatif = olcekli < 0n;
  const mutlak = negatif ? -olcekli : olcekli;
  const kesir = (mutlak % OLCEK).toString().padStart(MIKTAR_ONDALIK, "0");
  return `${negatif ? "-" : ""}${mutlak / OLCEK}.${kesir}`;
}

/**
 * Validates format, existence and that the date is not in the future. Returns the error message
 * or `null`.
 */
function tarihHatasi(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Tarih geçersiz.";
  const gun = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(gun.getTime()) || gun.toISOString().slice(0, 10) !== iso) {
    return "Tarih geçersiz.";
  }
  if (iso > bugunIso()) return "Tarih bugünden sonra olamaz.";
  return null;
}

/** Scaled quantity × unit price in kuruş, rounded half up. */
const NAKIT_BOLEN = 1_000_000_000_000n;
function nakitTutari(olcekliMiktar: bigint, mikroFiyat: bigint): bigint {
  return (olcekliMiktar * mikroFiyat + NAKIT_BOLEN / 2n) / NAKIT_BOLEN;
}

const mikrodanKurusa = (mikro: bigint): bigint => (mikro + 5_000n) / 10_000n;

type Db = Awaited<ReturnType<typeof supabaseSunucu>>;

const YENI_SATIR_SIRASI = "~";

/** Whether the change would make the held quantity negative at any point. */
async function adetYetiyorMu(
  db: Db,
  hesapId: string,
  enstrumanId: string,
  degisiklik: { cikar?: string; ekle?: { tarih: string; olcekli: bigint } },
): Promise<string | null> {
  const { data, error } = await tumSatirlariOku(
    (bas, son) =>
      db
        .from("yatirim_islemleri")
        .select("id, tarih, created_at, miktar_delta")
        .eq("hesap_id", hesapId)
        .eq("enstruman_id", enstrumanId)
        .order("tarih")
        .order("id")
        .range(bas, son),
    "yatirim_islemleri",
  );
  if (error) return "Pozisyon okunamadı. Tekrar dene.";

  const { ekle, cikar } = degisiklik;
  const hareketler: SiraliHareket[] = [
    ...data
      .filter((s) => s.id !== cikar)
      .map((s) => ({
        id: s.id,
        tarih: s.tarih,
        olusturma: s.created_at,
        olcekli: adetOlcekle(s.miktar_delta),
      })),
    ...(ekle
      ? [{ id: "", tarih: ekle.tarih, olusturma: YENI_SATIR_SIRASI, olcekli: ekle.olcekli }]
      : []),
  ];

  const eksi = ilkEksiBakiye(hareketler);
  if (eksi === null) return null;

  const fazla = olcekliAdetSayiya(eksi.eksik).toLocaleString("tr-TR", {
    maximumFractionDigits: 8,
  });
  if (ekle !== undefined && ekle.olcekli < 0n && eksi.tarih === ekle.tarih) {
    return `Bu hesapta ${tarihUzun(eksi.tarih)} itibarıyla yeterli adet yok — satış eldekinden ${fazla} fazla. Varlık başka bir hesapta duruyorsa satışı o hesaptan gir.`;
  }
  return `Bu değişiklik ${tarihUzun(eksi.tarih)} tarihli satışı eldeki adetten ${fazla} fazla bırakıyor. Önce o satışı düzelt ya da sil.`;
}

/**
 * Finds the symbol in `enstrumanlar` or creates it from the catalogue. Returns `null` for
 * unknown symbols.
 */
async function enstrumanIdBul(
  db: Db,
  girdi: YatirimGirdisi,
  olustur: boolean,
): Promise<{ id: string } | { hata: string }> {
  const { data: mevcut } = await db
    .from("enstrumanlar")
    .select("id")
    .eq("sembol", girdi.sembol)
    .eq("sinif", girdi.sinif)
    .maybeSingle();
  if (mevcut) return { id: mevcut.id };
  if (!olustur) return { hata: `${girdi.sembol} bu hesapta hiç alınmamış — satılacak adet yok.` };

  const { data: katalog } = await db
    .from("enstruman_katalogu")
    .select("ad")
    .eq("sembol", girdi.sembol)
    .eq("sinif", girdi.sinif)
    .eq("aktif", true)
    .maybeSingle();
  if (!katalog) return { hata: "Bu sembol katalogda yok." };

  const { data: yeni, error } = await db
    .from("enstrumanlar")
    .insert({
      sembol: girdi.sembol,
      sinif: girdi.sinif,
      ad: katalog.ad,
      para_birimi: "TRY",
      birim: girdi.sinif === "tefas_fon" ? "pay" : "adet",
    })
    .select("id")
    .single();

  if (error || !yeni) {
    return {
      hata: "Sembol takibe alınamadı — veritabanı izni eksik görünüyor. enstruman_ekleme_politikasi migration'ı uygulandı mı?",
    };
  }
  return { id: yeni.id };
}

/**
 * Accounts that can hold investments. A Server Action, because it is loaded when the sheet
 * opens.
 */
export async function yatirimHesaplariniGetir(): Promise<YatirimHesabi[]> {
  const profil = await oturumProfili();
  if (!profil) return [];

  const db = await supabaseSunucu();
  const { data } = await db
    .from("hesaplar")
    .select("id, ad, tip")
    .in("tip", YATIRIM_HESAP_TIPLERI)
    .eq("aktif", true)
    .order("ad");

  return data ?? [];
}

/** Creates an investment account from within the flow. */
export async function yatirimHesabiOlustur(
  ad: string,
  sinif: YatirimGirdisi["sinif"],
): Promise<EylemSonucu & { id?: string }> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const temiz = ad.trim();
  if (temiz === "") return { hata: "Hesaba bir ad ver." };
  if (temiz.length > EN_UZUN_AD) return { hata: "Hesap adı çok uzun." };

  const db = await supabaseSunucu();
  const { data, error } = await db
    .from("hesaplar")
    .insert({
      user_id: profil.id,
      ad: temiz,
      tip: sinif === "tefas_fon" ? "yatirim_fonu" : "hisse",
      para_birimi: "TRY",
      acilis_bakiyesi: 0,
      acilis_tarihi: bugunIso(),
      net_degere_dahil: true,
      fiziksel_mi: false,
    })
    .select("id")
    .single();

  if (error || !data) return { hata: "Hesap oluşturulamadı. Tekrar dene." };

  tazele();
  return { id: data.id };
}

/** Deletes a lot instead of writing a reversing entry. */
export async function yatirimSil(islemId: string): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const db = await supabaseSunucu();
  const { data: kayit, error: okumaHatasi } = await db
    .from("yatirim_islemleri")
    .select("hesap_id, enstruman_id, miktar_delta")
    .eq("id", islemId)
    .maybeSingle();
  if (okumaHatasi) return { hata: "Kayıt okunamadı. Tekrar dene." };
  if (!kayit) return { hata: "Kayıt bulunamadı." };

  if (adetOlcekle(kayit.miktar_delta) > 0n) {
    const yetersiz = await adetYetiyorMu(db, kayit.hesap_id, kayit.enstruman_id, {
      cikar: islemId,
    });
    if (yetersiz) return { hata: yetersiz };
  }

  const { error } = await db.from("yatirim_islemleri").delete().eq("id", islemId);
  if (error) return { hata: "Kayıt silinemedi." };

  tazele();
  return {};
}

/** Updates a lot. The symbol and the account cannot be changed. */
export async function yatirimGuncelle(
  islemId: string,
  girdi: Pick<YatirimGirdisi, "islem" | "tarih" | "miktarMetni" | "mikroMetni" | "notMetni">,
): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const tarihHata = tarihHatasi(girdi.tarih);
  if (tarihHata) return { hata: tarihHata };
  if ((girdi.notMetni?.length ?? 0) > EN_UZUN_NOT) return { hata: "Açıklama çok uzun." };

  const mikro = mikroCoz(girdi.mikroMetni);
  if (mikro === null || mikro <= 0n) {
    return { hata: girdi.islem === "temettu" ? "Temettü tutarı gerekli." : "Birim fiyat gerekli." };
  }

  const temettu = girdi.islem === "temettu";
  const olcekliMiktar = temettu ? 0n : miktarCoz(girdi.miktarMetni);
  if (olcekliMiktar === null) return { hata: "Adet geçersiz." };

  const yon = girdi.islem === "satis" ? -1n : 1n;
  const nakit = temettu ? mikrodanKurusa(mikro) : nakitTutari(olcekliMiktar, mikro);

  const db = await supabaseSunucu();
  const { data: kayit, error: okumaHatasi } = await db
    .from("yatirim_islemleri")
    .select("hesap_id, enstruman_id")
    .eq("id", islemId)
    .maybeSingle();
  if (okumaHatasi) return { hata: "Kayıt okunamadı. Tekrar dene." };
  if (!kayit) return { hata: "Kayıt bulunamadı." };

  const yetersiz = await adetYetiyorMu(db, kayit.hesap_id, kayit.enstruman_id, {
    cikar: islemId,
    ekle: { tarih: girdi.tarih, olcekli: yon * olcekliMiktar },
  });
  if (yetersiz) return { hata: yetersiz };

  const { error } = await db
    .from("yatirim_islemleri")
    .update({
      tarih: girdi.tarih,
      tip: girdi.islem,
      miktar_delta: miktarMetni(yon * olcekliMiktar),
      nakit_delta: Number(girdi.islem === "alis" ? -nakit : nakit),
      birim_fiyat: temettu ? null : fiyatMetni(mikro),
      ...(girdi.notMetni === undefined ? {} : { not_metni: girdi.notMetni.trim() || null }),
    })
    .eq("id", islemId);
  if (error) return { hata: "Kayıt güncellenemedi." };

  tazele();
  return {};
}

/** Records a sale of an existing position. The lots stay in the history. */
export async function yatirimSat(
  kaynakIslemId: string,
  satilanAdet: string,
  satisMikrosu: string,
  tarih: string,
): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const tarihHata = tarihHatasi(tarih);
  if (tarihHata) return { hata: tarihHata };

  const mikro = mikroCoz(satisMikrosu);
  if (mikro === null || mikro <= 0n) return { hata: "Satış fiyatı gerekli." };

  const olcekliMiktar = miktarCoz(satilanAdet);
  if (olcekliMiktar === null) return { hata: "Adet geçersiz." };

  const db = await supabaseSunucu();
  const { data: kaynak } = await db
    .from("yatirim_islemleri")
    .select("hesap_id, enstruman_id")
    .eq("id", kaynakIslemId)
    .maybeSingle();
  if (!kaynak) return { hata: "Kaynak kayıt bulunamadı." };

  const yetersiz = await adetYetiyorMu(db, kaynak.hesap_id, kaynak.enstruman_id, {
    ekle: { tarih, olcekli: -olcekliMiktar },
  });
  if (yetersiz) return { hata: yetersiz };

  const { error } = await db.from("yatirim_islemleri").insert({
    user_id: profil.id,
    hesap_id: kaynak.hesap_id,
    enstruman_id: kaynak.enstruman_id,
    tarih,
    tip: "satis",
    miktar_delta: miktarMetni(-olcekliMiktar),
    nakit_delta: Number(nakitTutari(olcekliMiktar, mikro)),
    birim_fiyat: fiyatMetni(mikro),
  });
  if (error) return { hata: "Satış kaydedilemedi." };

  tazele();
  return {};
}

export async function yatirimKaydet(girdi: YatirimGirdisi): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const tarihHata = tarihHatasi(girdi.tarih);
  if (tarihHata) return { hata: tarihHata };
  if ((girdi.notMetni?.length ?? 0) > EN_UZUN_NOT) return { hata: "Açıklama çok uzun." };

  const mikro = mikroCoz(girdi.mikroMetni);
  if (mikro === null || mikro <= 0n) {
    return { hata: girdi.islem === "temettu" ? "Temettü tutarı gerekli." : "Birim fiyat gerekli." };
  }

  const temettu = girdi.islem === "temettu";
  const olcekliMiktar = temettu ? 0n : miktarCoz(girdi.miktarMetni);
  if (olcekliMiktar === null) return { hata: "Adet geçersiz." };

  const db = await supabaseSunucu();

  const { data: hesap } = await db
    .from("hesaplar")
    .select("id, tip")
    .eq("id", girdi.hesapId)
    .maybeSingle();
  if (!hesap) return { hata: "Hesap bulunamadı." };
  if (!(YATIRIM_HESAP_TIPLERI as readonly string[]).includes(hesap.tip)) {
    return { hata: "Bu hesap tipine yatırım kaydedilemez. Hisse ya da fon hesabı seç." };
  }

  const satis = girdi.islem === "satis";
  const enstruman = await enstrumanIdBul(db, girdi, !satis);
  if ("hata" in enstruman) return { hata: enstruman.hata };

  if (satis) {
    const yetersiz = await adetYetiyorMu(db, girdi.hesapId, enstruman.id, {
      ekle: { tarih: girdi.tarih, olcekli: -olcekliMiktar },
    });
    if (yetersiz) return { hata: yetersiz };
  }

  const yon = satis ? -1n : 1n;
  const nakit = temettu ? mikrodanKurusa(mikro) : nakitTutari(olcekliMiktar, mikro);

  const { error } = await db.from("yatirim_islemleri").insert({
    user_id: profil.id,
    hesap_id: girdi.hesapId,
    enstruman_id: enstruman.id,
    tarih: girdi.tarih,
    tip: girdi.islem,
    miktar_delta: miktarMetni(yon * olcekliMiktar),
    nakit_delta: Number(girdi.islem === "alis" ? -nakit : nakit),
    birim_fiyat: temettu ? null : fiyatMetni(mikro),
    not_metni: girdi.notMetni?.trim() || null,
  });
  if (error) return { hata: "Yatırım kaydedilemedi." };

  tazele();
  return {};
}
