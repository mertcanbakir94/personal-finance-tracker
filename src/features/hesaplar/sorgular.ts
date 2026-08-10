import type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { HesapKaydi } from "./tipler";

/**
 * Hesapların OKUNMASI — yalnızca Server Component'lerden.
 *
 * 🔴 `"use server"` YOK ve olmamalı. Bu dosya bir Server Action modülü değil;
 * `"use server"` yazsaydı her export istemciden çağrılabilen bir uç hâline
 * gelirdi. Okuma sunucuda kalıyor, istemciye yalnızca sonucu (`HesapKaydi[]`)
 * prop olarak iniyor (AGENTS §5).
 *
 * 🔴 Sorgularda `user_id` FİLTRESİ YOK — kasıtlı. Kapsamı RLS çiziyor:
 * `hesaplar` ve `bakiye_snapshotlari` üzerinde `sahibi_hepsi` politikası
 * (`auth.uid() = user_id`, `20260806090100_rls.sql`). Aynı kuralı bir de elle
 * yazmak ikinci bir doğruluk kaynağı olurdu; biri değişip diğeri unutulduğunda
 * hangisinin geçerli olduğu anlaşılmazdı.
 */

/** Sparkline'da gösterilecek en fazla nokta — kart dar, fazlası okunmuyor. */
const SERI_UZUNLUGU = 7;

interface SnapshotNoktasi {
  tarih: string;
  kurus: bigint;
}

/**
 * PostgREST `bigint`i JSON sayısı olarak döndürüyor; `numeric` ise sürüme göre
 * sayı ya da metin olabiliyor. İkisini de kuruşa çeviren tek kapı.
 *
 * Kuruş değerleri en fazla 11 hane (`999.999.999,99` — `para-girisi.ts ›
 * MAKS_TAMSAYI_BASAMAK`), yani 2⁵³'ün çok altında: `Number` üzerinden geçmek
 * bu aralıkta kayıp üretmiyor.
 */
const kurusaCevir = (deger: number | string | null | undefined): bigint =>
  deger === null || deger === undefined ? 0n : BigInt(Math.round(Number(deger)));

/**
 * Snapshot listesinden bakiye/fark/seri üçlüsünü çıkarır.
 *
 * Hiç snapshot yoksa açılış bilgisine düşülüyor: hesap az önce açılmış ve
 * snapshot yazımı başarısız olmuş olabilir. O durumda bakiyeyi boş göstermek
 * "hesabım kayboldu" diye okunurdu.
 */
function ozet(noktalar: readonly SnapshotNoktasi[], acilis: SnapshotNoktasi) {
  const seri = noktalar.length === 0 ? [acilis] : noktalar.slice(-SERI_UZUNLUGU);
  const son = seri.at(-1) ?? acilis;
  const onceki = seri.length >= 2 ? seri.at(-2) : undefined;

  return {
    bakiyeKurus: son.kurus.toString(),
    /* Tek nokta varsa kıyas yok — uydurma bir delta yazmaktansa "0" doğru.
       `bicimle.ts › delta()` bunu "—" olarak çiziyor, yanıltıcı bir ok değil. */
    farkKurus: (onceki === undefined ? 0n : son.kurus - onceki.kurus).toString(),
    sonSnapshot: son.tarih,
    /* Grafik ölçeği TL: `Hesap.seri` sözleşmesi böyle (`lib/ornek-veri.ts`). */
    seri: seri.map((n) => Number(n.kurus) / 100),
  };
}

/**
 * Oturumdaki kullanıcının aktif hesapları, bakiye geçmişiyle birlikte.
 *
 * 🔴 Hata durumunda boş dizi DÖNMÜYOR, fırlatıyor. Okuma hatası meşru bir "boş"
 * hâli değil: sekiz hesabı olan kullanıcıya "henüz hesap yok" göstermek
 * verisini kaybettiğini düşündürür. Fırlatınca Next'in hata sınırı devreye
 * giriyor ve kullanıcı gerçekten olanı görüyor.
 *
 * ⚠️ Arşivlenmiş hesaplar (`aktif = false`) listelenmiyor — `/ayarlar/hesaplar`
 * bugün arşiv bölümü göstermiyor (o sayfanın başlığındaki nota bakınız).
 */
export async function hesaplariGetir(): Promise<HesapKaydi[]> {
  const supabase = await supabaseSunucu();

  const { data: satirlar, error } = await supabase
    .from("hesaplar")
    .select(
      "id, ad, tip, grup, para_birimi, net_degere_dahil, acilis_bakiyesi, acilis_tarihi, kurum_anahtari",
    )
    .eq("aktif", true)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`Hesaplar okunamadı: ${error.message}`);
  if (!satirlar || satirlar.length === 0) return [];

  const { data: snapshotlar, error: snapshotHatasi } = await supabase
    .from("bakiye_snapshotlari")
    .select("hesap_id, tarih, tl_karsiligi")
    .in(
      "hesap_id",
      satirlar.map((s) => s.id),
    )
    .order("tarih", { ascending: true });

  if (snapshotHatasi) throw new Error(`Bakiye geçmişi okunamadı: ${snapshotHatasi.message}`);

  /* Tek sorgu + bellekte gruplama; hesap başına ayrı sorgu N+1 olurdu. */
  const gruplu = new Map<string, SnapshotNoktasi[]>();
  for (const s of snapshotlar ?? []) {
    const liste = gruplu.get(s.hesap_id) ?? [];
    liste.push({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) });
    gruplu.set(s.hesap_id, liste);
  }

  return satirlar.map((satir) => ({
    id: satir.id,
    ad: satir.ad,
    tip: satir.tip as HesapTipi,
    grup: satir.grup as HesapGrubu,
    kurumAnahtari: satir.kurum_anahtari,
    paraBirimi: satir.para_birimi,
    netDegereDahil: satir.net_degere_dahil,
    ...ozet(gruplu.get(satir.id) ?? [], {
      tarih: satir.acilis_tarihi,
      kurus: kurusaCevir(satir.acilis_bakiyesi),
    }),
  }));
}

/**
 * Kabuğun ihtiyaç duyduğu hesap listesi — örnek veri kapısı ve "Ekle"
 * akışlarının cüzdan/kart seçenekleri.
 *
 * 🔴 `hesaplariGetir`in aksine FIRLATMIYOR. Bu çağrı `(uygulama)/layout.tsx`te,
 * yani her rotanın üstünde: fırlatırsa geçici bir okuma hatası uygulamanın
 * TAMAMINI düşürür. Boş dizi dönünce kabuk bugünkü davranışına iniyor (örnek
 * veri kapısı yalnız role bakıyor, Ekle listeleri boş) ve gerçek hata zaten
 * ilgili sayfada `hesaplariGetir` üzerinden görünür oluyor.
 *
 * Sessiz yutma değil, bilinçli düşüş: hatanın görüneceği yer sayfa, kabuk değil.
 */
export async function kabukHesaplari(): Promise<HesapKaydi[]> {
  try {
    return await hesaplariGetir();
  } catch {
    return [];
  }
}

/**
 * Kullanıcının hiç gerçek hesabı var mı — örnek veri kapısının ikinci koşulu
 * (`lib/ornek-veri-kapisi.ts`).
 *
 * 🔴 Burada fırlatılMIYOR, `hesaplariGetir`in aksine. Bu çağrı kabuk
 * layout'unda: fırlatırsa geçici bir okuma hatası uygulamanın TAMAMINI
 * düşürür. Hata hâlinde `false` dönüyor, yani kapı bugünkü davranışına
 * (yalnızca role bakan hâline) düşüyor — gerçek hata zaten ilgili sayfada
 * `hesaplariGetir` üzerinden görünür oluyor.
 *
 * `head: true` + `count: "exact"`: satır gövdesi taşınmıyor, yalnızca sayı.
 */
export async function hesapVarMi(): Promise<boolean> {
  const supabase = await supabaseSunucu();

  const { count } = await supabase
    .from("hesaplar")
    .select("id", { count: "exact", head: true })
    .eq("aktif", true);

  return (count ?? 0) > 0;
}
