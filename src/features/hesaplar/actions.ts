"use server";

import { revalidatePath } from "next/cache";
import { bankaAnahtariGecerli } from "@/config/bankalar";
import { acilisBeyani, bakiyeyiSabitle, ilkBeyanMi } from "@/lib/bakiye-defteri";
import { bugunIso } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";
import { hesapNoktalari, kurusaCevir, noktalariYaz, snapshotSatiri } from "./bakiye-yazimi";
import {
  asgariOran,
  type BakiyeGirdisi,
  EN_UZUN_AD,
  EN_UZUN_NOT,
  type EylemSonucu,
  type HesapGirdisi,
  type KartGirdisi,
} from "./tipler";

/**
 * Hesap YAZMA — banka hesabı, kredi kartı ve bakiye mutabakatı.
 *
 * 🔴 SERVICE-ROLE YOK. `features/kullanicilar/actions.ts`in aksine burada
 * kullanıcının KENDİ oturumu kullanılıyor: `hesaplar`, `bakiye_snapshotlari` ve
 * `kredi_karti_detay` üzerindeki RLS politikaları (`20260806090100_rls.sql`)
 * satırı zaten açıyor. RLS'i bypass eden anahtarı, normal yetkinin yettiği bir
 * yazma için kullanmak en az yetki ilkesine aykırı olurdu (AGENTS §9-10).
 *
 * 🔴 `user_id` İSTEMCİDEN ALINMIYOR. Girdi tiplerinde böyle bir alan yok; değer
 * `oturumProfili()`den geliyor. Alınsaydı bir kullanıcı başkasının kimliğiyle
 * satır yazmayı deneyebilirdi — RLS bunu reddederdi ama sunulmaması gereken bir
 * yüzey açmış olurduk.
 *
 * 🔴 Bakiye `hesaplar` satırına YAZILMIYOR, `bakiye_snapshotlari`na yazılıyor.
 * Şemanın çekirdek kuralı bu: "Bakiyeyi EZME — tarihli seri tut"
 * (`20260806090000_v0_sema.sql`). `acilis_bakiyesi` yalnızca serinin başlangıç
 * noktası; ekranlardaki rakam her zaman son snapshot'tan okunuyor.
 */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

/**
 * Yazma sonrası TÜM ağacı tazeliyor.
 *
 * Dar bir `revalidatePath("/ayarlar/hesaplar")` yetmezdi: yeni hesap Özet'in
 * Hesaplar kartını, kabuktaki örnek veri kapısını (`hesapVarMi()` layout'ta
 * okunuyor) ve Ekle akışlarındaki cüzdan/kart listelerini de değiştiriyor.
 * İlk hesap eklendiğinde bunların hepsi aynı anda hâl değiştirmek zorunda.
 */
const tazele = () => revalidatePath("/", "layout");

/**
 * Kuruş metnini doğrular. Negatif değer ve taşma reddedilir.
 *
 * 13 hane: `999.999.999,99` (`para-girisi.ts › MAKS_TAMSAYI_BASAMAK`) 11 hane
 * ediyor, iki hane pay bırakıldı. Üst sınır olmasaydı `Number()` dönüşümü
 * sessizce hassasiyet kaybederdi.
 */
function kurusCoz(metin: string): bigint | null {
  if (!/^\d{1,13}$/.test(metin)) return null;
  return BigInt(metin);
}

/*
 * `tarihGecerli()` KALDIRILDI (11 Ağu 2026): tek çağıranı hesap ekleme
 * akışıydı ve o akış artık tarih sormuyor. Üç yazma fonksiyonunun üçü de
 * tarihi sunucuda `new Date()` ile üretiyor, yani doğrulanacak bir kullanıcı
 * girdisi kalmadı. Geri gelirse (ör. geçmiş tarihli mutabakat) yeniden yazılır.
 */

/**
 * `type="month"` girdisi (`"2029-11"`) → ayın SON GÜNÜ (`"2029-11-30"`).
 *
 * 🔴 Ayın 1'i yazılsaydı kart bir ay erken ölmüş görünürdü: "11/29" yazan bir
 * kart 30 Kasım akşamına kadar geçerli. `lib/ornek-veri.ts ›
 * KrediKarti.sonKullanma` da aynı sözleşmeyi kullanıyor.
 *
 * `Date.UTC(y, ay, 0)` bir önceki ayın son gününü verir; `ay` 1-tabanlı
 * geldiği için sonuç tam olarak istenen ay. Artık yıl da buradan doğru çıkıyor
 * (`"2028-02"` → `"2028-02-29"`), elle gün tablosu tutulmuyor.
 *
 * Boş ya da biçimsiz girdi `null`: kartın tarihi zorunlu bir alan değil.
 */
function ayinSonGunu(ayMetni: string): string | null {
  if (!/^\d{4}-\d{2}$/.test(ayMetni)) return null;

  const [yil = 0, ay = 0] = ayMetni.split("-").map(Number);
  if (ay < 1 || ay > 12) return null;

  return new Date(Date.UTC(yil, ay, 0)).toISOString().slice(0, 10);
}

/** Ad ve not için ortak temizlik; boş not `null` olarak yazılır. */
function metinleriDenetle(
  ad: string,
  not: string,
): { ad: string; not: string | null } | { hata: string } {
  const temizAd = ad.trim();
  if (temizAd === "") return { hata: "Bir ad gir." };
  if (temizAd.length > EN_UZUN_AD) return { hata: `Ad en fazla ${EN_UZUN_AD} karakter olabilir.` };

  const temizNot = not.trim();
  if (temizNot.length > EN_UZUN_NOT) {
    return { hata: `Açıklama en fazla ${EN_UZUN_NOT} karakter olabilir.` };
  }

  return { ad: temizAd, not: temizNot === "" ? null : temizNot };
}

/**
 * Banka hesabı açar: `hesaplar` satırı + bugüne bir `bakiye_snapshotlari`
 * kaydı.
 *
 * İkinci yazma başarısız olursa hesap satırı GERİ ALINIYOR. Yarım kalmış bir
 * hesap — satırı var ama hiç snapshot'ı yok — listede tutarıyla görünür ama
 * mutabakat akışı onu düzeltemezdi: o akış var olan bir seriyi güncelliyor.
 *
 * Para birimi sorulmuyor, her zaman ₺ (`hesap-ekle-sheet.tsx` başlığındaki
 * gerekçe: döviz ve altın hesap değil, yatırım).
 *
 * 🔴 TARİH SORULMUYOR, BUGÜN YAZILIYOR (11 Ağu 2026, kullanıcı kararı:
 * *"O hesabı ne zaman açtığını birçok kişi bilmez. O yüzden gereksiz."*).
 * Girilen tutar da artık açılış bakiyesi değil, **hesaptaki güncel nakit** —
 * dolayısıyla ait olduğu gün bugün. Eski hâlde kullanıcı geçmiş bir tarih
 * seçip bugünkü bakiyesini oraya yazabiliyordu; net servet eğrisi o güne kadar
 * hiç yaşanmamış bir platoyla geriye çiziliyordu.
 *
 * 🔴 TİP HER ZAMAN `vadesiz`, `fiziksel_mi` sabit `false`. Nakit türü ekleme
 * akışından çıktı (aynı karar). Şemadaki `nakit` enum değeri korunuyor: varsa
 * eski satırlar okunmaya devam ediyor, yalnızca yeni kayıt üretilmiyor.
 */
export async function hesapOlustur(girdi: HesapGirdisi): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!bankaAnahtariGecerli(girdi.kurumAnahtari)) return { hata: "Bankayı seç." };

  const metinler = metinleriDenetle(girdi.ad, girdi.not);
  if ("hata" in metinler) return metinler;

  const nakit = kurusCoz(girdi.nakitKurus);
  if (nakit === null) return { hata: "Girdiğin tutar geçerli değil." };

  const supabase = await supabaseSunucu();
  /* Tutar "şu an ne kadar var" olduğu için serinin ilk noktası bugüne düşer.
     Türkiye günü: `toISOString()` 00:00–03:00 arası dünü veriyordu. */
  const bugun = bugunIso();

  const { data: hesap, error } = await supabase
    .from("hesaplar")
    .insert({
      user_id: profil.id,
      ad: metinler.ad,
      tip: "vadesiz",
      kurum_anahtari: girdi.kurumAnahtari,
      not_metni: metinler.not,
      para_birimi: "TRY",
      acilis_bakiyesi: Number(nakit),
      acilis_tarihi: bugun,
      net_degere_dahil: true,
      /* Banka hesabı — elde duran para değil. `fiziksel_mi` "bankada mı,
         elimde mi" ayrımını taşıyor; bu akış artık yalnızca bankayı açıyor. */
      fiziksel_mi: false,
    })
    .select("id")
    .single();

  if (error || !hesap) return { hata: "Hesap kaydedilemedi. Tekrar dene." };

  const { error: snapshotHatasi } = await supabase
    .from("bakiye_snapshotlari")
    .insert(snapshotSatiri(profil.id, hesap.id, { tarih: bugun, kurus: nakit }));

  if (snapshotHatasi) {
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Hesaptaki nakit kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

/**
 * Mutabakat — dokunulan hesaplara bugünün tarihiyle yeni snapshot yazar.
 *
 * 🔴 `hesaplar` satırındaki bir alan GÜNCELLENMİYOR, `bakiye_snapshotlari`na
 * satır yazılıyor: "Bakiyeyi EZME — tarihli seri tut"
 * (`20260806090000_v0_sema.sql`). Geçmiş net servet eğrisinin geriye doğru
 * doğru kalmasının tek yolu bu.
 *
 * 🔴 SAHİPLİK AYRICA DOĞRULANIYOR. `bakiye_snapshotlari` politikası `user_id`ye
 * bakıyor, `hesap_id`ye değil — yani kullanıcı kendi kimliğiyle BAŞKASININ
 * hesabına snapshot yazabilirdi. Satır o kullanıcıya görünmezdi ama hesabın
 * gerçek sahibinin serisini bozardı. `hesaplar`dan okuyup kesişim alınıyor;
 * o sorgu RLS altında zaten yalnız kullanıcının satırlarını döndürüyor.
 *
 * ⚠️ `upsert` + `onConflict: "hesap_id,tarih"`: şemada `unique (hesap_id,
 * tarih)` var. Aynı gün ikinci kez girilen değer yeni satır açmıyor, o günün
 * satırını düzeltiyor — "sabah yanlış yazdım" hâli.
 *
 * 🔴 BORÇ HESABINDA GİRDİ BORÇTUR, EKSİ OLARAK SAKLANIR (29 Eyl 2026). Kart,
 * KMH ve kredide bakiye borç ve şemada eksi duruyor; form ise eksi işareti
 * kabul etmiyor. Karta "54.066" yazan kullanıcının borcu +54.066 ₺ VARLIK
 * olarak kaydediliyor, net servet 108.132 ₺ şişiyordu. Sheet o satırı "güncel
 * borç" diye soruyor (`bakiye-guncelle-sheet.tsx`), işaret burada çevriliyor.
 *
 * 🔴 SONRAKİ NOKTALAR AYNI FARKLA KAYIYOR (`lib/bakiye-defteri.ts ›
 * bakiyeyiSabitle`). Beyan bugüne yazılıyor; bugünden sonra bir nokta ancak
 * eski veride (ileri tarihli işlem artık reddediliyor) kalmış olabilir ve
 * kaydırılmasaydı "en son" nokta olarak bu beyanı ekrandan saklardı.
 *
 * 🔴 KARTIN İLK BORÇ BEYANI AÇILIŞTIR (29 Eyl 2026, kart testi). Kart 0 ile
 * açılıyor; hiç işlem girilmeden gelen ilk beyan hem açılış bakiyesini hem
 * mevcut noktaları o değere çekiyor. Yoksa kurulum günü girilen borç "son 30
 * günde ▼ −54.066" ve net servette düşüş olarak okunuyordu.
 *
 * ⛔ HİSSE VE FON HESABI REDDEDİLİYOR: değerleri pozisyonlardan türüyor
 * (`sorgular.ts`), yazılan rakam ekranda hiç görünmez ve net servet eğrisiyle
 * başlık ayrışırdı. Onları lot defteri güncelliyor.
 */
export async function bakiyeGuncelle(girdiler: readonly BakiyeGirdisi[]): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (girdiler.length === 0) return { hata: "Güncellenecek bir bakiye girmedin." };

  const cozulmus = girdiler.map((g) => ({ hesapId: g.hesapId, kurus: kurusCoz(g.kurusMetni) }));
  if (cozulmus.some((c) => c.kurus === null)) {
    return { hata: "Girdiğin tutarlardan biri geçerli değil." };
  }

  const supabase = await supabaseSunucu();

  const { data: sahipOlunanlar, error: sahiplikHatasi } = await supabase
    .from("hesaplar")
    .select("id, tip, grup, para_birimi, acilis_bakiyesi, acilis_tarihi")
    .in(
      "id",
      cozulmus.map((c) => c.hesapId),
    );

  if (sahiplikHatasi) return { hata: "Hesaplar okunamadı. Tekrar dene." };

  const hesapHaritasi = new Map((sahipOlunanlar ?? []).map((h) => [h.id, h]));
  if (hesapHaritasi.size !== cozulmus.length) {
    return { hata: "Güncellenemeyen bir hesap var. Sayfayı yenile." };
  }

  for (const h of hesapHaritasi.values()) {
    if (h.tip === "hisse" || h.tip === "yatirim_fonu") {
      return {
        hata: `${h.tip === "hisse" ? "Hisse" : "Fon"} hesabının değeri pozisyonlardan gelir; bakiyesi elle girilmez.`,
      };
    }
    /* Döviz/altın hesabında `miktar` birimin kendisi ve kur ister; bu form
       yalnızca ₺ tutar soruyor (`features/islemler` ile aynı kural). */
    if (h.para_birimi !== "TRY")
      return { hata: "Yalnızca ₺ hesapların bakiyesi buradan güncellenir." };
  }

  /* Mutabakat bugüne yazılıyor: form geçmiş tarih sormuyor. Türkiye günü. */
  const bugun = bugunIso();

  const satirlar: ReturnType<typeof snapshotSatiri>[] = [];
  const acilislar: { hesapId: string; eski: bigint; yeni: bigint }[] = [];
  for (const c of cozulmus) {
    const hesap = hesapHaritasi.get(c.hesapId);
    if (!hesap || c.kurus === null) continue;

    const okuma = await hesapNoktalari(supabase, c.hesapId);
    if ("hata" in okuma) return { hata: "Bakiye geçmişi okunamadı. Tekrar dene." };

    const beyan = hesap.grup === "gider" ? -c.kurus : c.kurus;
    const acilis = kurusaCevir(hesap.acilis_bakiyesi);

    /* Kartın ilk borç beyanı AÇILIŞ (`bakiye-defteri.ts › ilkBeyanMi`): kart
       formu borcu sormuyor, 0 onun yazdığı yer tutucu. İşlem sorgusu yalnız
       noktalar hâlâ açılıştayken atılıyor. */
    if (
      hesap.tip === "kredi_karti" &&
      ilkBeyanMi(okuma.noktalar, acilis, hesap.acilis_tarihi, bugun, false)
    ) {
      const islemVar = await islemVarMi(supabase, c.hesapId);
      if (islemVar === null) return { hata: "Kartın işlemleri okunamadı. Tekrar dene." };
      if (!islemVar) {
        acilislar.push({ hesapId: c.hesapId, eski: acilis, yeni: beyan });
        satirlar.push(
          ...acilisBeyani(okuma.noktalar, bugun, beyan).map((n) =>
            snapshotSatiri(profil.id, c.hesapId, n),
          ),
        );
        continue;
      }
    }

    satirlar.push(
      ...bakiyeyiSabitle(okuma.noktalar, acilis, bugun, beyan).map((n) =>
        snapshotSatiri(profil.id, c.hesapId, n),
      ),
    );
  }

  /* Açılışlar ÖNCE: burada düşerse henüz hiçbir nokta yazılmadı. Satır
     döndürmeyen güncelleme de hata sayılıyor (`hesapArsivle` ile aynı denetim). */
  const acilisYaz = (deger: (a: (typeof acilislar)[number]) => bigint) =>
    Promise.allSettled(
      acilislar.map(async (a) => {
        const { data, error } = await supabase
          .from("hesaplar")
          .update({ acilis_bakiyesi: Number(deger(a)) })
          .eq("id", a.hesapId)
          .select("id");
        if (error || !data || data.length === 0) {
          throw new Error(error?.message ?? "satır güncellenmedi");
        }
      }),
    );

  /* Geri almanın kendisi de düşebilir. Kalan hâl (açılış yeni, noktalar eski)
     kullanıcı yeniden kaydettiğinde `bakiyeyiSabitle` yolundan tutarlı hâle
     geliyor — noktalar artık açılışa eşit değil — ama iz bırakılıyor. */
  const acilislariGeriAl = async () => {
    const sonuc = await acilisYaz((a) => a.eski);
    const dusenler = acilislar.filter((_, i) => sonuc[i]?.status === "rejected");
    if (dusenler.length > 0) {
      console.error("[hesaplar] açılış geri alınamadı:", dusenler.map((a) => a.hesapId).join(", "));
    }
  };

  const acilisSonucu = await acilisYaz((a) => a.yeni);
  if (acilisSonucu.some((s) => s.status === "rejected")) {
    await acilislariGeriAl();
    return { hata: "Bakiyeler kaydedilemedi. Tekrar dene." };
  }

  /* Bütün hesaplar tek istekte: ya hepsi güncellenir ya hiçbiri. Düşerse
     açılışlar da geri alınıyor — yarım kalan beyan kartı yanlış açardı. */
  const hata = await noktalariYaz(supabase, satirlar);
  if (hata) {
    await acilislariGeriAl();
    return { hata: "Bakiyeler kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

/** Hesapta en az bir gelir/gider var mı — `null`: okunamadı. */
async function islemVarMi(
  db: Awaited<ReturnType<typeof supabaseSunucu>>,
  hesapId: string,
): Promise<boolean | null> {
  const { count, error } = await db
    .from("islemler")
    .select("id", { count: "exact", head: true })
    .eq("hesap_id", hesapId);
  return error ? null : (count ?? 0) > 0;
}

/**
 * Kredi kartı açar: `hesaplar` (tip `kredi_karti`) + `kredi_karti_detay` +
 * sıfır borçlu açılış snapshot'ı.
 *
 * 🔴 AÇILIŞ BORCU SORULMUYOR, sıfır yazılıyor. Form limit ve ekstre günlerini
 * topluyor; dönem içi borç oradan gelmiyor. Sıfırdan başlayıp harcamalarla
 * dolması doğru sıra — sorulmamış bir sayıyı uydurmak net serveti ilk günden
 * yanlış gösterirdi.
 *
 * ⚠️ Kartın son kullanma tarihi kaydedilMİYOR: şemada karşılığı olan bir kolon
 * yok (`kredi-karti-ekle-sheet.tsx` başlığındaki not). Form alanı duruyor ama
 * yazılmıyor; kolon eklenince buraya bir satır girer.
 */
export async function krediKartiOlustur(girdi: KartGirdisi): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!bankaAnahtariGecerli(girdi.kurumAnahtari)) return { hata: "Bankayı seç." };

  const metinler = metinleriDenetle(girdi.ad, girdi.not);
  if ("hata" in metinler) return metinler;

  const limit = kurusCoz(girdi.limitKurus);
  if (limit === null || limit === 0n) return { hata: "Kart limitini gir." };

  const gunGecerli = (g: number) => Number.isInteger(g) && g >= 1 && g <= 31;
  if (!gunGecerli(girdi.kesimGunu) || !gunGecerli(girdi.sonOdemeGunu)) {
    return { hata: "Kesim ve son ödeme günü 1–31 arasında olmalı." };
  }

  const supabase = await supabaseSunucu();
  /* Kartın açılış günü bugün (Türkiye günü): geçmiş tarihli bir kart tanımı
     sorulmuyor. Karta daha önceki harcamalar girilirse seri o güne uzanıyor
     ve bu 0 da kayıyor (`lib/bakiye-defteri.ts`). */
  const bugun = bugunIso();

  const { data: hesap, error } = await supabase
    .from("hesaplar")
    .insert({
      user_id: profil.id,
      ad: metinler.ad,
      tip: "kredi_karti",
      kurum_anahtari: girdi.kurumAnahtari,
      not_metni: metinler.not,
      para_birimi: "TRY",
      acilis_bakiyesi: 0,
      acilis_tarihi: bugun,
      net_degere_dahil: true,
      /* Kart bakiyesi borç: eksiye düşmesi normal, şema bunu açıkça istiyor. */
      negatif_bakiye_izinli: true,
    })
    .select("id")
    .single();

  if (error || !hesap) return { hata: "Kart kaydedilemedi. Tekrar dene." };

  const { error: detayHatasi } = await supabase.from("kredi_karti_detay").insert({
    hesap_id: hesap.id,
    kesim_gunu: girdi.kesimGunu,
    son_odeme_gunu: girdi.sonOdemeGunu,
    limit_kurus: Number(limit),
    asgari_oran: asgariOran(limit),
    son_kullanma: ayinSonGunu(girdi.sonKullanma),
  });

  if (detayHatasi) {
    /* Detaysız kart = ekstre dönemi hesaplanamayan kart; "kartla ödedim"
       akışı onunla çalışamaz. Yarım bırakmak yerine geri al. */
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Kart bilgileri kaydedilemedi. Tekrar dene." };
  }

  const { error: snapshotHatasi } = await supabase
    .from("bakiye_snapshotlari")
    .insert(snapshotSatiri(profil.id, hesap.id, { tarih: bugun, kurus: 0n }));

  if (snapshotHatasi) {
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Kart kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

/**
 * Hesabı arşivler ya da arşivden geri alır — `hesaplar.aktif` bayrağı.
 *
 * 🔴 SİLME DEĞİL ARŞİVLEME (kullanıcı kararı 10 Ağu 2026; gerekçe
 * `ayarlar/hesaplar/hesap-listesi.tsx` başlığında): bir hesabı silmek geçmiş
 * hareketlerini de götürür, geçmiş net servet eğrisi o an geriye dönük değişir
 * ve kullanıcı "dün 2 milyondu, bugün neden 1,8?" diye bakakalır. Arşivlenen
 * hesap her listeden ve net servetten düşüyor ama `bakiye_snapshotlari`
 * satırları yerinde kalıyor — geçmiş bozulmuyor.
 *
 * 🔴 BAYRAK ŞEMADA ZATEN VARDI (`20260806090000_v0_sema.sql`), okuma tarafı da
 * `aktif = true` süzüyordu (`sorgular.ts`). Eksik olan tek şey bu fonksiyondu:
 * kolon, sorgu ve ayarlar açıklaması ("Ekle, düzenle, arşivle") arşivlemeyi
 * anlatıyor ama onu yapan kod hiç yazılmamıştı. Bayrağı çevirmek hesabı
 * arayüzden tamamen kaldırmaya yetiyor; ikinci bir gizleme mantığı yok.
 *
 * ⚠️ GERİ ALINABİLİR, kasıtlı: yanlışlıkla arşivlenen hesap `Ayarlar ›
 * Hesaplar › Arşiv` bölümünden tek dokunuşla dönüyor. Yıkıcı eylemde onay
 * kutusu, geri alınabilir eylemde geri alma yolu — ikisi birden gerekmiyor.
 */
export async function hesapArsivle(hesapId: string, arsiv: boolean): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  /* Kapsamı RLS çiziyor: başkasının hesabı `update`e hiç girmiyor. Dönen satırı
     saymak şart — filtresi hiçbir şey tutmayan bir `update` hata vermiyor,
     sessizce "başarılı" dönüyor ve kullanıcı arşivlendi sanıyordu. */
  const { data, error } = await supabase
    .from("hesaplar")
    .update({ aktif: !arsiv })
    .eq("id", hesapId)
    .select("id");

  if (error) return { hata: "Hesap güncellenemedi. Tekrar dene." };
  if (data === null || data.length === 0) return { hata: "Hesap bulunamadı. Sayfayı yenile." };

  tazele();
  return {};
}
