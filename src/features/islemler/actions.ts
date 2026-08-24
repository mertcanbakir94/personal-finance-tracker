"use server";

import { revalidatePath } from "next/cache";
import { oturumProfili } from "@/lib/kimlik";
import { kategoriler } from "@/lib/ornek-veri";
import { supabaseSunucu } from "@/lib/supabase/server";
import { EN_UZUN_NOT, type IslemGirdisi, type IslemSonucu } from "./tipler";

/**
 * Gelir/gider YAZMA.
 *
 * 🔴 İKİ SATIR YAZILIYOR, BİR DEĞİL:
 *
 *   1. `islemler`            — olayın kendisi (AKIŞ)
 *   2. `bakiye_snapshotlari` — hesabın o günkü yeni bakiyesi (DURUŞ)
 *
 * Yalnızca birincisi yazılsaydı kullanıcı 5.000 ₺ maaş girer, net serveti
 * kıpırdamaz ve "yine kaydolmadı" derdi. Yalnızca ikincisi yazılsaydı para
 * değişir ama nereden geldiği kaybolurdu. Şemanın ayrımı tam olarak bu:
 * `islemler` akışı tutuyor, `bakiye_snapshotlari` duruşu.
 *
 * 🔴 SERVICE-ROLE YOK — kullanıcının kendi oturumu yetiyor; `islemler` üzerinde
 * `sahibi_hepsi` politikası var (`20260820120000_islemler.sql`). RLS'i bypass
 * eden anahtarı normal yetkinin yettiği bir yazma için kullanmak en az yetki
 * ilkesine aykırı olurdu (AGENTS §9-10).
 *
 * ⚠️ ATOMİK DEĞİL. Supabase istemcisi çok ifadeli işlem açamıyor. Sıra bilinçli:
 * önce `islemler`, sonra snapshot. Snapshot yazılamazsa işlem kaydı ortada
 * kalıyor — bu, tersinin (bakiye değişmiş ama sebebi kayıp) yanında çok daha az
 * zararlı ve hata mesajı kullanıcıya durumu açıkça söylüyor.
 */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

/**
 * Kuruş metnini doğrular. 13 hane: `999.999.999,99` 11 hane ediyor, iki hane
 * pay bırakıldı (`features/hesaplar/actions.ts › kurusCoz` ile aynı sınır).
 *
 * Sıfır ve negatif REDDEDİLİYOR — şemadaki `check (tutar > 0)` ile aynı kural.
 * Yön `tip`ten geliyor, tutarın işaretinden değil.
 */
function kurusCoz(metin: string): bigint | null {
  if (!/^\d{1,13}$/.test(metin)) return null;
  const deger = BigInt(metin);
  return deger > 0n ? deger : null;
}

/**
 * Kuruş → `numeric` metni: `8742000n` → `"87420.00"`.
 *
 * `bakiye_snapshotlari.miktar` "gram/adet/birim" taşıyor; ₺ hesapta bu, liranın
 * kendisi. Float'a çevirip yazmak yerine metin üretiliyor — kolona giden değer
 * hiçbir noktada ikili kayan noktadan geçmiyor.
 */
function liraMetni(kurus: bigint): string {
  const negatif = kurus < 0n;
  const mutlak = negatif ? -kurus : kurus;
  return `${negatif ? "-" : ""}${mutlak / 100n}.${(mutlak % 100n).toString().padStart(2, "0")}`;
}

const TARIH_KALIBI = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Geçerli tekrar günleri: 1–31 ya da `"son"`.
 *
 * Şemadaki `check` kısıtının birebir ikizi (`20260820120000_islemler.sql`).
 * İkisi birden var çünkü veritabanı son savunma hattı, buradaki kontrol ise
 * kullanıcıya ham Postgres hatası yerine anlaşılır bir cümle döndürüyor.
 */
const TEKRAR_GUNU_KALIBI = /^([1-9]|[12][0-9]|3[01]|son)$/;

/** PostgREST `bigint`i sayı, `numeric`i sürüme göre sayı ya da metin döndürüyor. */
const kurusaCevir = (deger: number | string | null | undefined): bigint =>
  deger === null || deger === undefined ? 0n : BigInt(Math.round(Number(deger)));

export async function islemKaydet(girdi: IslemGirdisi): Promise<IslemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const kurus = kurusCoz(girdi.kurusMetni);
  if (kurus === null) return { hata: "Girdiğin tutar geçerli değil." };

  if (!TARIH_KALIBI.test(girdi.tarih)) return { hata: "Tarih geçerli değil." };

  /* Kategori KODDAKİ sete karşı doğrulanıyor. Kolon metin olduğu için
     veritabanı bunu kontrol edemiyor; kontrol olmasaydı istemciden gelen
     herhangi bir dize kategori olarak yazılır ve ekranlarda adsız bir satır
     olarak çıkardı. */
  const kategori = kategoriler.find((k) => k.id === girdi.kategoriId);
  if (!kategori) return { hata: "Seçtiğin kategori tanınmıyor. Sayfayı yenile." };
  if (kategori.tip !== girdi.tip) return { hata: "Kategori bu işlem tipine ait değil." };

  /* Şemadaki `odeme_yontemi_yalniz_giderde` kısıtının arayüz tarafındaki ikizi.
     Veritabanı zaten reddederdi; burada yakalamak kullanıcıya anlaşılır bir
     mesaj veriyor, ham Postgres hatası değil. */
  if (girdi.tip === "gider" && girdi.odemeYontemi === undefined) {
    return { hata: "Nasıl ödediğini seç." };
  }
  if (girdi.tip === "gelir" && girdi.odemeYontemi !== undefined) {
    return { hata: "Gelirde ödeme yöntemi olmaz." };
  }

  /*
   * 🔴 SAYIYA ÇEVİRMEDEN doğrulanıyor. Önceki hâl `tekrarGunu < 1 ||
   * tekrarGunu > 31` diye bakıyordu ve çağıran `Number("son")` gönderiyordu:
   * `NaN` her iki karşılaştırmayı da geçiyor, yani kontrol tam da yakalaması
   * gereken değeri kaçırıyordu. Sayısal aralık kontrolü sayı OLMAYAN bir
   * değeri asla eleyemez; küme üyeliğine bakmak gerekiyordu.
   */
  if (girdi.tekrarGunu !== undefined && !TEKRAR_GUNU_KALIBI.test(girdi.tekrarGunu)) {
    return { hata: "Tekrar günü 1–31 arası bir gün ya da ayın son günü olmalı." };
  }

  const not = girdi.not?.trim();
  if (not !== undefined && not.length > EN_UZUN_NOT) {
    return { hata: `Açıklama en fazla ${EN_UZUN_NOT} karakter olabilir.` };
  }

  const supabase = await supabaseSunucu();

  /* Hesap RLS üzerinden okunuyor: başkasının hesabı sorguya hiç girmiyor, yani
     "bulunamadı" hem olmayan hem başkasına ait hesabı kapsıyor. */
  const { data: hesap, error: hesapHatasi } = await supabase
    .from("hesaplar")
    .select("id, tip, grup, para_birimi, acilis_bakiyesi")
    .eq("id", girdi.hesapId)
    .single();

  if (hesapHatasi || !hesap) return { hata: "Seçtiğin hesap bulunamadı. Sayfayı yenile." };

  /* Ödeme yöntemi ile hesap tipi eşleşmek zorunda. Arayüz zaten yalnızca doğru
     listeyi sunuyor (nakit → cüzdanlar, kart → kredi kartları); bu, o kuralın
     sunucudaki karşılığı — istemciden gelen serbest bir hesapId "maaş hisse
     portföyüne girdi" ya da "nakit gider karttan düştü" gibi imkânsız kayıtlar
     üretemesin. */
  if (girdi.tip === "gelir" && hesap.grup !== "cuzdan") {
    return { hata: "Gelir yalnızca hesaba yazılabilir." };
  }
  if (
    girdi.tip === "gider" &&
    girdi.odemeYontemi === "kredi_karti" &&
    hesap.tip !== "kredi_karti"
  ) {
    return { hata: "Kart harcaması yalnızca kredi kartına yazılabilir." };
  }
  if (girdi.tip === "gider" && girdi.odemeYontemi === "nakit" && hesap.grup !== "cuzdan") {
    return { hata: "Nakit gider yalnızca hesaptan düşülebilir." };
  }

  /* 🔴 YALNIZCA ₺ HESAP. Döviz ve altın hesaplarında `miktar` birimin kendisi
     (dolar, gram), `tl_karsiligi` ise o günün kuruyla dondurulmuş karşılığı.
     Gelir/gider akışı kur sormuyor; bu hesaplara yazmak seriyi bozardı, 1.000
     ₺'yi 1.000 dolar gibi kaydederdik. Arayüz zaten yalnızca cüzdan ve kredi
     kartı sunuyor (ikisi de ₺) — bu, o kuralın sunucudaki karşılığı. */
  if (hesap.para_birimi !== "TRY") {
    return { hata: "Gelir ve gider yalnızca ₺ hesaplara yazılabilir." };
  }

  const { error: islemHatasi } = await supabase.from("islemler").insert({
    user_id: profil.id,
    hesap_id: girdi.hesapId,
    tip: girdi.tip,
    kategori: kategori.id,
    tarih: girdi.tarih,
    tutar: Number(kurus),
    odeme_yontemi: girdi.odemeYontemi ?? null,
    tekrar_gunu: girdi.tekrarGunu ?? null,
    not_metni: not === undefined || not === "" ? null : not,
  });

  if (islemHatasi) {
    /*
     * 🔴 SEBEP YUTULMUYOR. İlk hâl her insert hatasına "İşlem kaydedilemedi.
     * Tekrar dene." diyordu ve bu bir tur kaybettirdi: şema henüz
     * uygulanmamıştı ama mesaj bunu söylemediği için hata geçici bir arıza
     * sanıldı, "tekrar dene" de hiçbir zaman işe yaramayacaktı.
     *
     * `console.error` sunucu tarafı olay kaydı için projede zaten kullanılıyor
     * (`app/giris/eylemler.ts`, `lib/yeniden-dene.ts`).
     */
    console.error("[islemler] insert:", islemHatasi.code, islemHatasi.message);

    /* Tablo yok. İKİ KOD birden: Postgres `42P01` (undefined_table) ve
       PostgREST `PGRST205` (şema önbelleğinde bulunamadı). Uygulamada gelen
       ikincisi — PostgREST isteği Postgres'e hiç götürmüyor, kendi şema
       önbelleğinde eşleşme bulamayınca orada kesiyor; yalnızca `42P01`e
       bakmak bu yüzden hiç tetiklenmiyordu (ölçüldü).

       Tek kullanıcılı, kendi sunucusunu yöneten bir kurulumda doğru cevap
       "tekrar dene" değil, eksik adımı SÖYLEMEK. */
    if (islemHatasi.code === "42P01" || islemHatasi.code === "PGRST205") {
      return {
        hata: "Veritabanında `islemler` tablosu yok. supabase/migrations/20260820120000_islemler.sql dosyasını Supabase SQL Editor'de çalıştır.",
      };
    }

    return { hata: `İşlem kaydedilemedi: ${islemHatasi.message}` };
  }

  /*
   * ── Bakiye: o güne kadarki son duruş + bu hareket ────────────────
   *
   * 🔴 SONRAKİ SNAPSHOT'LAR ELLENMİYOR. Geçmişe tarihli bir işlem girildiğinde
   * daha yeni bir mutabakat kaydı varsa o geçerli kalıyor. Kasıtlı: mutabakat
   * kullanıcının "hesapta gerçekten şu kadar var" beyanı ve akıştan çıkarılmış
   * bir sayı ondan daha doğru olamaz. Şemanın kuralı da bunu söylüyor — bakiye
   * EZİLMEZ, tarihli seri tutulur; ekranlar her zaman son snapshot'ı okuyor.
   */
  const { data: sonSnapshot } = await supabase
    .from("bakiye_snapshotlari")
    .select("tl_karsiligi")
    .eq("hesap_id", girdi.hesapId)
    .lte("tarih", girdi.tarih)
    .order("tarih", { ascending: false })
    .limit(1)
    .maybeSingle();

  /* Hiç snapshot yoksa serinin başlangıcı açılış bakiyesi — hesap az önce
     açılmış olabilir (`features/hesaplar/sorgular.ts` aynı yedeğe düşüyor). */
  const oncekiKurus =
    sonSnapshot === null || sonSnapshot === undefined
      ? kurusaCevir(hesap.acilis_bakiyesi)
      : kurusaCevir(sonSnapshot.tl_karsiligi);

  /* Kredi kartında bakiye zaten negatif duruyor; harcama onu daha negatif
     yapıyor, yani borç artıyor. Nakit gider cüzdandan düşüyor. Tek çıkarma üç
     durumu da doğru çözüyor. */
  const yeniKurus = girdi.tip === "gelir" ? oncekiKurus + kurus : oncekiKurus - kurus;

  const { error: bakiyeHatasi } = await supabase.from("bakiye_snapshotlari").upsert(
    {
      user_id: profil.id,
      hesap_id: girdi.hesapId,
      tarih: girdi.tarih,
      miktar: liraMetni(yeniKurus),
      birim: hesap.para_birimi,
      tl_karsiligi: Number(yeniKurus),
    },
    { onConflict: "hesap_id,tarih" },
  );

  if (bakiyeHatasi) {
    /* İşlem yazıldı ama bakiye güncellenemedi. Mesaj bunu SAKLAMIYOR: kullanıcı
       hem kaydın durduğunu hem rakamın geride kaldığını bilmeli, yoksa aynı
       işlemi ikinci kez girer. */
    return {
      hata: "İşlem kaydedildi ama hesap bakiyesi güncellenemedi. Cüzdan'dan mutabakat yap.",
    };
  }

  /* TÜM ağaç tazeleniyor: yeni işlem Özet'in net servetini, Cüzdan'ı ve hesap
     detayını aynı anda değiştiriyor (`features/hesaplar/actions.ts › tazele`). */
  revalidatePath("/", "layout");

  /*
   * Geçmiş tarihli işlem + daha yeni snapshot: hareket kaydedildi ama görünen
   * bakiye (her zaman EN SON snapshot) değişmedi. Yukarıdaki kural gereği
   * sonraki kayıtlar ellenmiyor; sessiz kalınsaydı kullanıcı bunu arıza
   * sanırdı (QA'de ölçüldü: "Gelir kaydedildi" dedi, net servet kıpırdamadı).
   * Kayıt başarılı — bu bir `hata` değil, tonu "uyarı" olan bir bilgi.
   */
  const { data: sonrakiSnapshot } = await supabase
    .from("bakiye_snapshotlari")
    .select("tarih")
    .eq("hesap_id", girdi.hesapId)
    .gt("tarih", girdi.tarih)
    .limit(1)
    .maybeSingle();

  if (sonrakiSnapshot) {
    return {
      uyari:
        "Geçmiş tarihli kayıt: o tarihten sonra daha yeni bir bakiye kaydı olduğu için bugünkü bakiye değişmedi. Gerekirse hesabın bakiyesini güncelle.",
    };
  }

  return {};
}
