"use server";

import { revalidatePath } from "next/cache";
/* Aynı kolonun (`hesaplar.ad`) sınırı — ikinci bir kopya tutmak yerine
   tek doğruluk kaynağından alınıyor. */
import { EN_UZUN_AD } from "@/features/hesaplar/tipler";
import { oturumProfili } from "@/lib/kimlik";
import { fiyatMetni } from "@/lib/para";
import { supabaseSunucu } from "@/lib/supabase/server";
import {
  EN_FAZLA_MIKTAR,
  EN_UZUN_NOT,
  type EylemSonucu,
  MIKTAR_ONDALIK,
  type YatirimGirdisi,
  type YatirimHesabi,
} from "./tipler";

/**
 * Yatırım YAZMA — hisse ve fon pozisyonu ekleme.
 *
 * 🔴 SERVICE-ROLE YOK. Kullanıcının kendi oturumu kullanılıyor; `hesaplar` ve
 * `yatirim_islemleri` üzerindeki `sahibi_hepsi`, `enstrumanlar` üzerindeki
 * `katalogdan_ekleme` politikaları satırı zaten açıyor (AGENTS §10).
 *
 * 🔴 `user_id` İSTEMCİDEN ALINMIYOR — `YatirimGirdisi`de böyle bir alan yok,
 * değer `oturumProfili()`den geliyor (`hesaplar/actions.ts` ile aynı gerekçe).
 *
 * 🔴 SEMBOL KATALOGDAN DOĞRULANIYOR. Arayüzdeki "katalog dışı kod kabul
 * edilmez" kuralı burada da var, üstelik veritabanında bir kez daha
 * (`20260812140000_enstruman_ekleme_politikasi.sql`). Uydurma bir sembolle
 * pozisyon açılsaydı fiyat cron'u onu bulamaz, pozisyon sessizce fiyatsız
 * kalırdı.
 */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

/** Yatırım hesabı sayılan tipler — `config/taksonomi.ts › GRUP_TIPLERI`. */
const YATIRIM_HESAP_TIPLERI = ["hisse", "yatirim_fonu"] as const;

const OLCEK = 10n ** BigInt(MIKTAR_ONDALIK);

/**
 * Yeni pozisyon Özet'i, Portföy'ü ve Enstrümanlar ayarını aynı anda
 * değiştiriyor — dar bir `revalidatePath("/portfoy")` yetmez.
 */
const tazele = () => revalidatePath("/", "layout");

/** Kuruş metni: yalnızca rakam, en fazla 13 hane (`hesaplar/actions.ts` eşiği). */
function mikroCoz(metin: string): bigint | null {
  /* 18 hane = 1e12 ₺ tavanı. Eskiden 13'tü ve kuruş içindi; mikro-lira dört
     basamak daha uzun, sınır olduğu yerde kalsaydı 100 bin ₺ üstü her fiyat
     sessizce reddedilirdi. */
  if (!/^\d{1,18}$/.test(metin)) return null;
  return BigInt(metin);
}

/**
 * Adet metnini 8 ondalıklı tamsayıya ölçekler (`numeric(20,8)` çözünürlüğü).
 * Sonuç `bigint`; virgüllü yazım da kabul ediliyor.
 */
function miktarCoz(metin: string): bigint | null {
  const sayi = Number(metin.replace(",", "."));
  if (!Number.isFinite(sayi) || sayi <= 0 || sayi > EN_FAZLA_MIKTAR) return null;
  return BigInt(Math.round(sayi * Number(OLCEK)));
}

/** Ölçekli tamsayı → `numeric` metni. Değer kolona float'tan geçmeden gider. */
function miktarMetni(olcekli: bigint): string {
  const negatif = olcekli < 0n;
  const mutlak = negatif ? -olcekli : olcekli;
  const kesir = (mutlak % OLCEK).toString().padStart(MIKTAR_ONDALIK, "0");
  return `${negatif ? "-" : ""}${mutlak / OLCEK}.${kesir}`;
}

function tarihGecerli(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return !Number.isNaN(Date.parse(`${iso}T00:00:00Z`));
}

/**
 * `ölçekli adet × birim fiyat` → KURUŞ, yarım yukarı yuvarlanmış.
 *
 * Adet 1e-8, fiyat 1e-6 ₺ ⇒ çarpım 1e-14 ₺; kuruş 1e-2 ₺ olduğuna göre bölen
 * 1e12. Ara sonuç bigint kalıyor — `Number`a düşseydi bu birimin çözdüğü
 * yuvarlama sorunu geri gelirdi.
 */
const NAKIT_BOLEN = 1_000_000_000_000n;
function nakitTutari(olcekliMiktar: bigint, mikroFiyat: bigint): bigint {
  return (olcekliMiktar * mikroFiyat + NAKIT_BOLEN / 2n) / NAKIT_BOLEN;
}

/** Mikro-lira → kuruş (temettü toplamı için) — yarım yukarı. */
const mikrodanKurusa = (mikro: bigint): bigint => (mikro + 5_000n) / 10_000n;

type Db = Awaited<ReturnType<typeof supabaseSunucu>>;

/**
 * Sembolün `enstrumanlar` satırını bulur, yoksa katalogdan doğurur.
 *
 * Katalogda olmayan sembol için `null` döner — insert denenmez bile. Denese
 * `katalogdan_ekleme` politikası zaten reddederdi; erken dönmek kullanıcıya
 * anlamlı bir mesaj verebilmek için.
 */
async function enstrumanIdBul(
  db: Db,
  girdi: YatirimGirdisi,
): Promise<{ id: string } | { hata: string }> {
  const { data: mevcut } = await db
    .from("enstrumanlar")
    .select("id")
    .eq("sembol", girdi.sembol)
    .eq("sinif", girdi.sinif)
    .maybeSingle();
  if (mevcut) return { id: mevcut.id };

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

  /*
   * 🔴 BU DAL "katalogda yok" DEĞİL. İlk sürüm ikisini de `null` döndürüyordu
   * ve çağıran ikisine de "Bu sembol katalogda yok" diyordu — katalogda DURAN
   * bir sembol için (TUPRS, 12 Ağu 2026) tamamen yanıltıcı bir mesaj çıktı.
   * Buraya düşmenin gerçek sebebi neredeyse her zaman `enstrumanlar` üzerindeki
   * `katalogdan_ekleme` insert politikasının uygulanmamış olması
   * (`20260812140000_enstruman_ekleme_politikasi.sql`).
   */
  if (error || !yeni) {
    return {
      hata: "Sembol takibe alınamadı — veritabanı izni eksik görünüyor. enstruman_ekleme_politikasi migration'ı uygulandı mı?",
    };
  }
  return { id: yeni.id };
}

/**
 * Yatırım kaydedilebilecek hesaplar.
 *
 * Server Action olarak duruyor çünkü çağıran sheet bir istemci bileşeni ve
 * yalnızca açıldığında bu listeye ihtiyaç duyuyor; sayfaya prop olarak
 * threadlemek üç ayrı ekranı (Özet, Portföy, Cüzdan) bu veriyi taşımaya
 * zorlardı. `user_id` filtresi YOK — kapsamı `hesaplar` üzerindeki
 * `sahibi_hepsi` RLS politikası çiziyor (`hesaplar/sorgular.ts` ile aynı).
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

/**
 * Akış içinde yatırım hesabı açar.
 *
 * 🔴 `hesaplar/actions.ts › hesapOlustur` KULLANILMIYOR: o fonksiyon `tip`
 * almıyor, her zaman `vadesiz` açıyor ve nakit için `bakiye_snapshotlari`
 * satırı yazıyor. Yatırım hesabı nakit tutmaz — pozisyon tutar; sıfır tutarlı
 * bir snapshot yazmak Özet'teki net serveti yanlış beslerdi.
 *
 * Kurum (aracı kurum) SORULMUYOR: `kurum_anahtari` nullable ve bu akışta
 * kullanıcıyı ikinci bir seçime zorlamanın karşılığı yok. Ayarlar'dan
 * sonradan girilebilir.
 */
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
      /* Yatırım hesabının değeri pozisyonlardan türer, açılış bakiyesinden
         değil — bu yüzden 0 ve snapshot yazılmıyor. */
      acilis_bakiyesi: 0,
      acilis_tarihi: new Date().toISOString().slice(0, 10),
      net_degere_dahil: true,
      fiziksel_mi: false,
    })
    .select("id")
    .single();

  if (error || !data) return { hata: "Hesap oluşturulamadı. Tekrar dene." };

  tazele();
  return { id: data.id };
}

/**
 * Lot kaydını GERÇEKTEN siler — ters kayıt yazmaz (12 Ağu 2026 kullanıcı kararı).
 *
 * 🔴 NEDEN TERS KAYIT DEĞİL: bu bir muhasebe defteri değil, kişisel takip.
 * Silme "yanlış girdim, düzeltiyorum" demek. Ters kayıt denetim izi bırakırdı
 * ama lot listesini iki katına çıkarır, "10 aldım / 10 iptal" satırlarıyla
 * kullanıcıyı yorardı. Proje zaten çift kayıtlı muhasebeyi arayüzden bilerek
 * gizliyor (AGENTS §7).
 *
 * ⚠️ Silinen lot ağırlıklı ortalama maliyeti yeniden hesaplatır — pozisyon
 * her okumada lotlardan yeniden türetildiği için bu kendiliğinden oluyor,
 * ayrıca bir düzeltme kaydı gerekmiyor.
 *
 * 🔴 SATIŞ SİLME DEĞİLDİR: satış `yatirimKaydet` ile `satis` tipinde bir kayıt
 * doğurur, geçmişte kalır ve K/Z'yi realize eder. İkisini karıştırma.
 */
export async function yatirimSil(islemId: string): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const db = await supabaseSunucu();
  /* `user_id` süzmesi YOK — kapsamı `sahibi_hepsi` RLS politikası çiziyor.
     Başkasının satırı sorguya hiç girmiyor, silinecek satır bulunamaz. */
  const { error } = await db.from("yatirim_islemleri").delete().eq("id", islemId);
  if (error) return { hata: "Kayıt silinemedi." };

  tazele();
  return {};
}

/**
 * Var olan lotu günceller.
 *
 * 🔴 SEMBOL VE HESAP DEĞİŞTİRİLEMEZ: ikisi de kaydın kimliğini belirliyor.
 * Yanlış sembole girilmiş bir lotu düzenlemek yerine silip yeniden eklemek
 * doğru — aksi hâlde iki farklı pozisyonun geçmişi tek satırda karışırdı.
 */
export async function yatirimGuncelle(
  islemId: string,
  girdi: Pick<YatirimGirdisi, "islem" | "tarih" | "miktarMetni" | "mikroMetni" | "notMetni">,
): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!tarihGecerli(girdi.tarih)) return { hata: "Tarih geçersiz." };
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
  const { error } = await db
    .from("yatirim_islemleri")
    .update({
      tarih: girdi.tarih,
      tip: girdi.islem,
      miktar_delta: miktarMetni(yon * olcekliMiktar),
      nakit_delta: Number(girdi.islem === "alis" ? -nakit : nakit),
      birim_fiyat: temettu ? null : fiyatMetni(mikro),
      not_metni: girdi.notMetni?.trim() || null,
    })
    .eq("id", islemId);
  if (error) return { hata: "Kayıt güncellenemedi." };

  tazele();
  return {};
}

/**
 * Var olan bir pozisyondan SATIŞ kaydeder.
 *
 * 🔴 SİLMEKTEN FARKI: satış bir düzeltme değil, gerçekleşmiş bir olay. Kayıt
 * geçmişte KALIR, adedi düşürür ve K/Z'yi realize eder — `sorgular.ts`teki
 * türetim satışta kalan maliyeti oranla azaltıyor, birim maliyet değişmiyor
 * (ağırlıklı ortalamanın tanımı).
 *
 * 🔴 HESAP KAYNAK LOTTAN OKUNUYOR, kullanıcıya tekrar sorulmuyor. Sattığın
 * şey zaten belirli bir hesapta duruyor; oradan çıkması gerekiyor. Kullanıcıya
 * hesap seçtirmek, yanlış hesaba satış yazma ihtimali açardı.
 */
export async function yatirimSat(
  kaynakIslemId: string,
  /* Ad `miktarMetni` DEĞİL: aynı adlı yardımcı fonksiyonu gölgeleyip
     `miktarMetni(-olcekliMiktar)` çağrısını kırıyordu. */
  satilanAdet: string,
  /** Birim satış fiyatı — MİKRO-LİRA (`lib/para.ts › BirimFiyat`). */
  satisMikrosu: string,
  tarih: string,
): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!tarihGecerli(tarih)) return { hata: "Tarih geçersiz." };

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

  const { error } = await db.from("yatirim_islemleri").insert({
    user_id: profil.id,
    hesap_id: kaynak.hesap_id,
    enstruman_id: kaynak.enstruman_id,
    tarih,
    tip: "satis",
    /* Adet EKSİ, nakit ARTI: pozisyondan çıkıyor, cebe giriyor. */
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

  if (!tarihGecerli(girdi.tarih)) return { hata: "Tarih geçersiz." };
  if ((girdi.notMetni?.length ?? 0) > EN_UZUN_NOT) return { hata: "Açıklama çok uzun." };

  const mikro = mikroCoz(girdi.mikroMetni);
  if (mikro === null || mikro <= 0n) {
    return { hata: girdi.islem === "temettu" ? "Temettü tutarı gerekli." : "Birim fiyat gerekli." };
  }

  const temettu = girdi.islem === "temettu";
  const olcekliMiktar = temettu ? 0n : miktarCoz(girdi.miktarMetni);
  if (olcekliMiktar === null) return { hata: "Adet geçersiz." };

  const db = await supabaseSunucu();

  /* Hesap doğrulaması: RLS zaten başkasının hesabını göstermiyor, burada
     yalnızca "yatırım hesabı mı" kontrolü kalıyor. Gider hesabına hisse
     yazmak sessizce kabul edilseydi pozisyon Portföy'de hiç görünmezdi. */
  const { data: hesap } = await db
    .from("hesaplar")
    .select("id, tip")
    .eq("id", girdi.hesapId)
    .maybeSingle();
  if (!hesap) return { hata: "Hesap bulunamadı." };
  /* `includes` tuple'ın dar tipini dayatıyor; kontrol edilen değer ise tüm
     hesap tiplerinden biri olabilir — karşılaştırma için genişletiliyor. */
  if (!(YATIRIM_HESAP_TIPLERI as readonly string[]).includes(hesap.tip)) {
    return { hata: "Bu hesap tipine yatırım kaydedilemez. Hisse ya da fon hesabı seç." };
  }

  const enstruman = await enstrumanIdBul(db, girdi);
  if ("hata" in enstruman) return { hata: enstruman.hata };

  const yon = girdi.islem === "satis" ? -1n : 1n;
  const nakit = temettu ? mikrodanKurusa(mikro) : nakitTutari(olcekliMiktar, mikro);

  const { error } = await db.from("yatirim_islemleri").insert({
    user_id: profil.id,
    hesap_id: girdi.hesapId,
    enstruman_id: enstruman.id,
    tarih: girdi.tarih,
    tip: girdi.islem,
    miktar_delta: miktarMetni(yon * olcekliMiktar),
    /* Alışta nakit ÇIKAR (negatif), satış ve temettüde GİRER. */
    nakit_delta: Number(girdi.islem === "alis" ? -nakit : nakit),
    birim_fiyat: temettu ? null : fiyatMetni(mikro),
    not_metni: girdi.notMetni?.trim() || null,
  });
  if (error) return { hata: "Yatırım kaydedilemedi." };

  tazele();
  return {};
}
