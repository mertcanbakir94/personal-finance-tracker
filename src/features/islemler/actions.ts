"use server";

import { revalidatePath } from "next/cache";
import {
  hesapNoktalari,
  kurusaCevir,
  noktalariYaz,
  snapshotSatiri,
} from "@/features/hesaplar/bakiye-yazimi";
import { hareketiIsle, islemEtkisi } from "@/lib/bakiye-defteri";
import { bugunIso } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { kategoriler } from "@/lib/ornek-veri";
import { supabaseSunucu } from "@/lib/supabase/server";
import { EN_UZUN_NOT, type IslemGirdisi, type IslemSonucu } from "./tipler";

/**
 * Gelir/gider YAZMA ve SİLME.
 *
 * 🔴 İKİ TABLO YAZILIYOR, BİR DEĞİL:
 *
 *   1. `islemler`            — olayın kendisi (AKIŞ)
 *   2. `bakiye_snapshotlari` — hesabın o günden itibaren bakiyesi (DURUŞ)
 *
 * Yalnızca birincisi yazılsaydı kullanıcı 5.000 ₺ maaş girer, net serveti
 * kıpırdamaz ve "yine kaydolmadı" derdi. Yalnızca ikincisi yazılsaydı para
 * değişir ama nereden geldiği kaybolurdu.
 *
 * 🔴 HAREKET SONRAKİ SNAPSHOT'LARI DA KAYDIRIYOR (29 Eyl 2026). Eskiden yalnızca
 * kendi gününe yazılıyordu; bugün açılan karta dünkü harcama girilince güncel
 * bakiye 0 kalıyor ve liste "▲ +54.066 ₺" gösteriyordu (kullanıcı bildirdi).
 * Kural ve gerekçesi tek yerde: `lib/bakiye-defteri.ts`.
 *
 * 🔴 SERVICE-ROLE YOK — kullanıcının kendi oturumu yetiyor; iki tabloda da
 * `sahibi_hepsi` politikası var. RLS'i bypass eden anahtarı normal yetkinin
 * yettiği bir yazma için kullanmak en az yetki ilkesine aykırı olurdu
 * (AGENTS §9-10).
 *
 * ⚠️ TEK VERİTABANI İŞLEMİ DEĞİL — Supabase istemcisi çok ifadeli işlem
 * açamıyor. Onun yerine telafi: ikinci yazma düşerse birincisi geri alınıyor.
 * Snapshot'lar tek `upsert` ile yazılıyor, yani seri kendi içinde yarım
 * kalamıyor (`features/hesaplar/bakiye-yazimi.ts › noktalariYaz`).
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

const TARIH_KALIBI = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Geçerli tekrar günleri: 1–31 ya da `"son"`.
 *
 * Şemadaki `check` kısıtının birebir ikizi (`20260820120000_islemler.sql`).
 * İkisi birden var çünkü veritabanı son savunma hattı, buradaki kontrol ise
 * kullanıcıya ham Postgres hatası yerine anlaşılır bir cümle döndürüyor.
 */
const TEKRAR_GUNU_KALIBI = /^([1-9]|[12][0-9]|3[01]|son)$/;

export async function islemKaydet(girdi: IslemGirdisi): Promise<IslemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const kurus = kurusCoz(girdi.kurusMetni);
  if (kurus === null) return { hata: "Girdiğin tutar geçerli değil." };

  if (!TARIH_KALIBI.test(girdi.tarih)) return { hata: "Tarih geçerli değil." };

  /* 🔴 İLERİ TARİH YOK. İleri tarihli bir kayıt en yeni snapshot oluyor ve
     bugün yapılan her bakiye güncellemesini ekrandan saklıyordu — "5 Eki"
     tarihli kira, 29 Eyl'deki mutabakatın üstünde "güncel bakiye" diye
     duruyordu. Takvim de ileriyi seçtirmiyor; bu, kuralın sunucudaki ikizi.
     "Bugün" Türkiye günü (`bicimle.ts › bugunIso`). */
  if (girdi.tarih > bugunIso()) {
    return { hata: "İleri tarihli kayıt girilemez. Bugünü ya da geçmiş bir günü seç." };
  }

  /* Kategori KODDAKİ sete karşı doğrulanıyor. Kolon metin olduğu için
     veritabanı bunu kontrol edemiyor; kontrol olmasaydı istemciden gelen
     herhangi bir dize kategori olarak yazılır ve ekranlarda adsız bir satır
     olarak çıkardı. */
  const kategori = kategoriler.find((k) => k.id === girdi.kategoriId);
  if (!kategori) return { hata: "Seçtiğin kategori tanınmıyor. Sayfayı yenile." };
  if (kategori.tip !== girdi.tip) return { hata: "Kategori bu işlem tipine ait değil." };

  /* Şemadaki `odeme_yontemi_yalniz_giderde` kısıtının arayüz tarafındaki ikizi. */
  if (girdi.tip === "gider" && girdi.odemeYontemi === undefined) {
    return { hata: "Nasıl ödediğini seç." };
  }
  if (girdi.tip === "gelir" && girdi.odemeYontemi !== undefined) {
    return { hata: "Gelirde ödeme yöntemi olmaz." };
  }

  /*
   * 🔴 SAYIYA ÇEVİRMEDEN doğrulanıyor. `Number("son")` `NaN` üretir ve `NaN`
   * her sayısal aralık kontrolünü geçer; küme üyeliğine bakmak gerekiyor.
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

  /* Ödeme yöntemi ile hesap tipi eşleşmek zorunda — istemciden gelen serbest
     bir hesapId "maaş hisse portföyüne girdi" ya da "nakit gider karttan
     düştü" gibi imkânsız kayıtlar üretemesin. */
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

  /* 🔴 YALNIZCA ₺ HESAP. Döviz ve altın hesaplarında `miktar` birimin kendisi;
     gelir/gider akışı kur sormuyor, 1.000 ₺'yi 1.000 dolar gibi kaydederdik. */
  if (hesap.para_birimi !== "TRY") {
    return { hata: "Gelir ve gider yalnızca ₺ hesaplara yazılabilir." };
  }

  /* Seri YAZMADAN ÖNCE okunuyor: okunamıyorsa hiçbir şey yazılmamış olmalı,
     yoksa işlem kaydı bakiyesiz kalırdı. */
  const okuma = await hesapNoktalari(supabase, girdi.hesapId);
  if ("hata" in okuma) return { hata: "Hesabın bakiye geçmişi okunamadı. Tekrar dene." };

  const { data: yeni, error: islemHatasi } = await supabase
    .from("islemler")
    .insert({
      user_id: profil.id,
      hesap_id: girdi.hesapId,
      tip: girdi.tip,
      kategori: kategori.id,
      tarih: girdi.tarih,
      tutar: Number(kurus),
      odeme_yontemi: girdi.odemeYontemi ?? null,
      tekrar_gunu: girdi.tekrarGunu ?? null,
      not_metni: not === undefined || not === "" ? null : not,
    })
    .select("id")
    .single();

  if (islemHatasi || !yeni) {
    /* 🔴 SEBEP YUTULMUYOR — "tekrar dene" hiçbir zaman işe yaramayacak bir
       hatayı (ör. tablo yok) geçici arıza gibi gösterirdi. */
    console.error("[islemler] insert:", islemHatasi?.code, islemHatasi?.message);

    /* Tablo yok: Postgres `42P01` ve PostgREST `PGRST205` (şema önbelleğinde
       bulunamadı — uygulamada gelen bu). */
    if (islemHatasi?.code === "42P01" || islemHatasi?.code === "PGRST205") {
      return {
        hata: "Veritabanında `islemler` tablosu yok. supabase/migrations/20260820120000_islemler.sql dosyasını Supabase SQL Editor'de çalıştır.",
      };
    }

    return { hata: `İşlem kaydedilemedi: ${islemHatasi?.message ?? "bilinmeyen hata"}` };
  }

  const satirlar = hareketiIsle(
    okuma.noktalar,
    kurusaCevir(hesap.acilis_bakiyesi),
    girdi.tarih,
    islemEtkisi(girdi.tip, kurus),
  ).map((n) => snapshotSatiri(profil.id, girdi.hesapId, n));

  const yazmaHatasi = await noktalariYaz(supabase, satirlar);
  if (yazmaHatasi) {
    console.error("[islemler] bakiye:", yazmaHatasi.hata);

    /* Telafi: bakiyesi yazılamayan işlem geri alınıyor. Yarım kayıt —
       listede duran ama bakiyeye hiç yansımamış bir gider — kullanıcının
       "bir daha gireyim" deyip çift saymasına yol açardı. */
    const { error: geriAlmaHatasi } = await supabase.from("islemler").delete().eq("id", yeni.id);
    if (geriAlmaHatasi) {
      return {
        hata: "İşlem kaydedildi ama bakiye güncellenemedi. Hesabın sayfasından bu kaydı silip yeniden gir.",
      };
    }
    return { hata: "Bakiye güncellenemediği için kayıt yapılmadı. Tekrar dene." };
  }

  /* TÜM ağaç tazeleniyor: yeni işlem Özet'in net servetini, Cüzdan'ı ve hesap
     detayını aynı anda değiştiriyor. */
  revalidatePath("/", "layout");
  return {};
}

/**
 * İşlemi SİLER ve etkisini seriden geri alır.
 *
 * 🔴 NEDEN VAR (29 Eyl 2026). İşlemler yalnızca yazılıyordu: hiçbir ekran
 * okumuyor, hiçbir yol silmiyordu. 450 yerine 45.000 yazan kullanıcının tek
 * çaresi bakiyeyi elle düzeltmekti ve yanlış kayıt geçmişte kalıyordu.
 *
 * Ters kayıt değil gerçek silme — lot silmedeki kullanıcı kararıyla aynı
 * (`features/yatirimlar/actions.ts › yatirimSil`): kişisel takipte silme
 * "yanlış girdim" demek.
 *
 * Sıra: önce seri, sonra satır. Satır silinemezse seri eski değerlerine geri
 * yazılıyor; iki yazma arasında bir çelişki kalmıyor.
 */
export async function islemSil(islemId: string): Promise<IslemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  /* RLS: başkasının işlemi sorguya girmiyor. Biçimsiz kimlik de (`22P02`)
     "bulunamadı"ya düşüyor. */
  const { data: islem } = await supabase
    .from("islemler")
    .select("id, hesap_id, tip, tutar, tarih")
    .eq("id", islemId)
    .maybeSingle();

  if (!islem) return { hata: "İşlem bulunamadı. Sayfayı yenile." };

  const { data: hesap } = await supabase
    .from("hesaplar")
    .select("id, acilis_bakiyesi")
    .eq("id", islem.hesap_id)
    .maybeSingle();

  if (!hesap) return { hata: "İşlemin hesabı bulunamadı. Sayfayı yenile." };

  const okuma = await hesapNoktalari(supabase, islem.hesap_id);
  if ("hata" in okuma) return { hata: "Hesabın bakiye geçmişi okunamadı. Tekrar dene." };

  const yeniNoktalar = hareketiIsle(
    okuma.noktalar,
    kurusaCevir(hesap.acilis_bakiyesi),
    islem.tarih,
    -islemEtkisi(islem.tip, kurusaCevir(islem.tutar)),
  );

  const yazmaHatasi = await noktalariYaz(
    supabase,
    yeniNoktalar.map((n) => snapshotSatiri(profil.id, islem.hesap_id, n)),
  );
  if (yazmaHatasi) return { hata: "Bakiye güncellenemediği için silinmedi. Tekrar dene." };

  const { data: silinen, error: silmeHatasi } = await supabase
    .from("islemler")
    .delete()
    .eq("id", islem.id)
    .select("id");

  if (silmeHatasi || !silinen || silinen.length === 0) {
    /* Seri eski hâline: var olan günler eski değerine yazılıyor, silme
       sırasında YENİ açılan gün (işlemin gününde nokta yoksa — eski veride
       olası) kaldırılıyor. */
    const eskiler = new Map(okuma.noktalar.map((n) => [n.tarih, n.kurus]));
    await noktalariYaz(
      supabase,
      yeniNoktalar.flatMap((n) => {
        const eski = eskiler.get(n.tarih);
        return eski === undefined
          ? []
          : [snapshotSatiri(profil.id, islem.hesap_id, { tarih: n.tarih, kurus: eski })];
      }),
    );
    const yeniGunler = yeniNoktalar.filter((n) => !eskiler.has(n.tarih)).map((n) => n.tarih);
    if (yeniGunler.length > 0) {
      await supabase
        .from("bakiye_snapshotlari")
        .delete()
        .eq("hesap_id", islem.hesap_id)
        .in("tarih", yeniGunler);
    }
    return { hata: "İşlem silinemedi. Tekrar dene." };
  }

  revalidatePath("/", "layout");
  return {};
}
