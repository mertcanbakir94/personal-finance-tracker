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

/** Bakiyesi nakitten değil pozisyondan gelen hesap tipleri. */
const YATIRIM_TIPLERI: readonly HesapTipi[] = ["hisse", "yatirim_fonu"];

/** Sparkline'da gösterilecek en fazla nokta — kart dar, fazlası okunmuyor. */
const SERI_UZUNLUGU = 7;

/**
 * Snapshot listesinden bakiye/fark/seri üçlüsünü çıkarır.
 *
 * Hiç snapshot yoksa açılış bilgisine düşülüyor: hesap az önce açılmış ve
 * snapshot yazımı başarısız olmuş olabilir. O durumda bakiyeyi boş göstermek
 * "hesabım kayboldu" diye okunurdu.
 *
 * 🔴 FARK SON 30 GÜNÜN DEĞİŞİMİ, SON İKİ NOKTANIN FARKI DEĞİL (29 Eyl 2026).
 * Eski fark, geriye tarihli bir harcama araya nokta sokunca "0 − (−54.066) =
 * ▲ +54.066" gibi yön değiştiriyordu. Hesap detayı zaten "Delta son 30 günün
 * değişimi" diyordu; artık doğru söylüyor (`lib/bakiye-defteri.ts ›
 * donemFarki`).
 */
function ozet(noktalar: readonly BakiyeNoktasi[], acilis: BakiyeNoktasi, bugun: string) {
  const son = noktalar.at(-1) ?? acilis;

  return {
    bakiyeKurus: son.kurus.toString(),
    /* Kıyas noktası açılışa düşüyorsa (yeni hesap) fark sıfır — `bicimle.ts ›
       delta()` bunu "—" çiziyor, hesabın açılışı artış gibi okunmuyor. */
    farkKurus: donemFarki(noktalar, acilis.kurus, bugun).toString(),
    sonSnapshot: son.tarih,
    acilisKurus: acilis.kurus.toString(),
    /* Grafik ölçeği TL: `Hesap.seri` sözleşmesi böyle (`lib/ornek-veri.ts`). */
    seri: sonNoktalar(noktalar, acilis.kurus, SERI_UZUNLUGU).map((k) => Number(k) / 100),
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
 * ⚠️ Arşivlenmiş hesaplar (`aktif = false`) bu listeye GİRMİYOR ve girmemeli:
 * kapatılmış hesap net servete de, Ekle akışlarının seçeneklerine de dahil
 * olmamalı. Onları `arsivlenmisHesaplariGetir()` okuyor ve yalnızca
 * `/ayarlar/hesaplar` sayfasının Arşiv bölümü gösteriyor.
 */
export async function hesaplariGetir(): Promise<HesapKaydi[]> {
  const supabase = await supabaseSunucu();

  /* 🔴 GEÇİCİ HATADA TEKRAR DENE, KALICI HATADA FIRLAT (17 Ağu 2026).
     `JWT issued at future` bu ekranı komple hata ekranına çeviriyordu; teşhis
     `lib/yeniden-dene.ts` başında — saat de token de bağlantı da sağlamdı,
     hata token tazelendikten sonraki saniye altı pencerede doğup kendiliğinden
     geçiyordu. Aşağıdaki `throw` yerinde duruyor ve gerekçesi de (okuma hatası
     meşru bir "boş" hâli değildir) değişmedi; yalnızca artık bir kerelik
     takılmalar oraya ulaşmıyor. Yeniden deneme SADECE okumada — yazmada çift
     kayıt üretirdi. */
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

  /* İkinci sorgu da aynı korumayı alıyor: ilki geçtikten sonra kopan bir
     bağlantı, ekranı yine komple hata ekranına çevirirdi.

     🔴 SAYFALI. PostgREST 1000 satırda sessizce kesiyor ve artan tarih
     sırasında kesilen kısım EN YENİ satırlar: seri büyüdükçe "güncel bakiye"
     geriye kayardı (`lib/supabase/sayfali.ts`). */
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

  /* Tek sorgu + bellekte gruplama; hesap başına ayrı sorgu N+1 olurdu. */
  const gruplu = new Map<string, BakiyeNoktasi[]>();
  for (const s of snapshotlar) {
    const liste = gruplu.get(s.hesap_id) ?? [];
    liste.push({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) });
    gruplu.set(s.hesap_id, liste);
  }

  /*
   * 🔴 YATIRIM HESABININ BAKİYESİ POZİSYONLARDAN GELİR.
   *
   * Hisse ve fon hesapları nakit tutmaz, pozisyon tutar; `bakiye_snapshotlari`
   * satırları da yoktur. Yalnızca snapshot'a bakan kod onları 0 okuyordu ve
   * 11.395 ₺'lik portföy Özet'te net servete hiç girmiyordu (12 Ağu 2026'da
   * ölçüldü) — eksik değil, YANLIŞ bir sayı.
   *
   * Snapshot yazmak çözüm DEĞİLDİ: her fiyat değişiminde satır gerekirdi ve bir
   * lot düzenlendiğinde geçmiş yanlış kalırdı. Değer her okumada türetiliyor.
   */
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
      /* Pozisyon değeri yoksa (lot girilmemiş ya da fiyat çekilememiş) snapshot
         değeri korunuyor — 0 yazmak "param kayboldu" diye okunurdu. */
      ...(YATIRIM_TIPLERI.includes(tip) && pozisyonDegeri !== undefined
        ? {
            bakiyeKurus: pozisyonDegeri.deger.toString(),
            /* Değer geçmişi henüz türetilmiyor; uydurma bir delta yerine 0 —
               `bicimle.ts › delta()` sıfırı "—" olarak çiziyor. */
            farkKurus: "0",
            /* Açılış günü değil, değerin dayandığı fiyat günü. */
            sonSnapshot: pozisyonDegeri.tarih,
            seri: [Number(pozisyonDegeri.deger) / 100],
          }
        : {}),
    };
  });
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
/**
 * Net servetin GÜNLÜK serisi — Özet hero'sundaki eğri.
 *
 * 🔴 İKİ KAYNAK TOPLANIYOR, TEK KAYNAK DEĞİL.
 *
 *   yatırım hesapları → `portfoyDegerSerisi()` (pozisyon × o günün fiyatı)
 *   diğer hesaplar    → `bakiye_snapshotlari`, o güne kadarki SON kayıt
 *
 * Yalnız snapshot'a bakan eski kart eğriyi hiç çizemiyordu: yatırım hesabının
 * snapshot'ı yok (bakiyesi pozisyondan türüyor), dolayısıyla "hesap başına en
 * az iki bakiye kaydı gerekiyor" koşulu asla sağlanmıyordu. 11.386 ₺'lik
 * portföyü olan kullanıcı boş bir kart görüyordu (12 Ağu 2026'da ölçüldü).
 *
 * 🔴 EKSEN YATIRIM SERİSİNDEN. Snapshot'lar seyrek ve elle giriliyor; yalnız
 * onları eksen yapsaydım iki nokta arasında portföyün gerçek hareketi
 * kaybolurdu. Nakit taraf her gün için "o güne kadarki son snapshot" ile
 * taşınıyor — `yatirimlar/sorgular.ts › asOfFiyatlar`daki desenin aynısı.
 *
 * 🔴 `net_degere_dahil = false` olan hesap TOPLAMA GİRMİYOR; kartın üstündeki
 * rakam da aynı süzgeci kullanıyor, ikisi ayrışamaz.
 *
 * ⚠️ Yatırım hesabı yoksa eksen yalnızca snapshot günlerinden oluşuyor. Tek
 * snapshot varsa tek nokta dönüyor ve çağıran eğri yerine açıklamayı çiziyor —
 * iki noktası olmayan bir seriden trend uydurulmuyor.
 */
export async function netServetSerisi(): Promise<DegerNoktasi[]> {
  const supabase = await supabaseSunucu();

  /* 🔴 HATA YUTULMUYOR (29 Eyl 2026). Eskiden iki sorgunun da hatası
     görmezden geliniyordu: hesap okuması düşerse eğri yalnızca yatırımdan,
     snapshot okuması düşerse açılış bakiyelerinden çiziliyor ve başlıktaki
     rakamla sessizce çelişiyordu. Artık geçici hatada tekrar deneniyor,
     kalıcı hatada `hesaplariGetir` gibi fırlatılıyor. */
  const [yatirimNoktalari, { data: hesapSatirlari, error: hesapHatasi }] = await Promise.all([
    /* Başlıktaki toplam `net_degere_dahil = false` hesabı saymıyor; eğri de
       saymamalı — yoksa ikisi aynı kartta birbirini yalanlıyordu. */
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

  /* Sayfalı — gerekçe `hesaplariGetir`teki aynı okumada. */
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

  /* hesap → kronolojik snapshot listesi. Tek sorgu + bellekte gruplama. */
  const gruplu = new Map<string, BakiyeNoktasi[]>();
  for (const s of snapshotlar) {
    const liste = gruplu.get(s.hesap_id) ?? [];
    liste.push({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) });
    gruplu.set(s.hesap_id, liste);
  }

  /* 🔴 EKSEN GÜNLÜK (29 Eyl 2026, grafik testi). Eskiden yalnızca kayıt olan
     günlerdi; grafik ekseni kategorik olduğu için 52 günlük boşluk ile 1 günlük
     aralık aynı eni kaplıyordu ve "Haftalık" pencere son KAYDA göre sayılıyordu.
     Artık ilk veriden bugüne her gün; nakit tarafı kayıt olmayan günde bir
     önceki kaydı taşıyor. Yıllık pencereden eskisi hiçbir sekmede çizilmiyor,
     eksen de oradan başlıyor — `yatirimlar/sorgular.ts › GECMIS_GUN` ile aynı. */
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

  /* Hesap başına imleç: her gün yalnızca YENİ snapshot okunuyor (366 gün ×
     hesap × satır süzmek yerine) — `defter.ts › degerSerisiTuret` deseni. */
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
    /* Yatırım serisinin İÇİNDE eksik gün = o gün açık pozisyonların hiçbiri
       fiyatlanamadı (`degerSerisiTuret`). Yatırımı 0 sayıp nakitle yazmak
       sahte bir çöküş çizerdi; gün atlanıyor. */
    const yatirimBosluk =
      yatirim === undefined &&
      yatirimIlk !== undefined &&
      yatirimSon !== undefined &&
      gun >= yatirimIlk &&
      gun <= yatirimSon;

    let toplam = yatirim ?? 0n;
    for (const h of imlecler) {
      /* ISO `YYYY-MM-DD` sabit genişlikte — sözlüksel kıyas kronolojik. */
      for (let s = h.liste[h.i]; s !== undefined && s.tarih <= gun; s = h.liste[h.i]) {
        h.son = s.kurus;
        h.i += 1;
      }
      if (h.son !== undefined) {
        toplam += h.son;
      } else if (h.acilisTarihi <= gun) {
        /* Snapshot'tan önceki günler: hesap o tarihte açıksa açılış bakiyesi.
           Açılıştan öncesi için 0 — hesap henüz yoktu, uydurma bir bakiye
           geçmişi net serveti geriye doğru şişirirdi. */
        toplam += h.acilis;
      }
    }

    if (!yatirimBosluk) noktalar.push({ tarih: gun, kurus: toplam });
  }
  return noktalar;
}

/**
 * ARŞİVLENMİŞ hesaplar — `aktif = false`.
 *
 * 🔴 `hesaplariGetir()`in aynadaki hâli; tek farkı süzgecin yönü. Ayrı bir
 * fonksiyon çünkü iki liste hiçbir ekranda birlikte görünmüyor: aktifler her
 * yerde, arşiv yalnızca `Ayarlar › Hesaplar`ın en altında. Tek fonksiyona
 * parametre koymak, çağıranlardan biri bayrağı ters verdiğinde arşivlenmiş
 * hesabı net servete geri sokardı.
 *
 * 🔴 Hata hâlinde FIRLATMIYOR, boş dönüyor — `hesaplariGetir`in aksine. Orada
 * boş liste "verini kaybettin" diye okunur; burada okunmaz, çünkü arşivin boş
 * olması normal ve beklenen durum. Geçici bir okuma hatası yüzünden hesap
 * ayarları ekranının tamamını düşürmek orantısız olurdu.
 *
 * ⚠️ BAKİYE VE SERİ ÇEKİLMİYOR. Liste yalnızca adı ve kurumu gösteriyor;
 * arşivdeki bir hesabın "güncel" bakiyesi anlamlı bir rakam değil ve onu
 * hesaplamak her satır için ayrı snapshot sorgusu demek olurdu.
 */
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

/** Hesap detayında gösterilen en yeni işlem sayısı — tamamı dışa aktarımda. */
const ISLEM_LISTESI = 50;

/**
 * `/hesap/[id]` — bir hesabın TÜM bakiye noktaları ve son işlemleri.
 *
 * 🔴 NEDEN AYRI (29 Eyl 2026). Detay sayfası `hesaplariGetir`in sparkline için
 * kestiği yedi TL değerini `lib/hesap-serisi.ts`e veriyordu; o dosya örnek veri
 * için yazılmıştı ve TARİH UYDURUYORDU (her noktayı bir önceki aya koyarak)
 * ve eski değerleri bir oranla ÖLÇEKLİYORDU. 25 Eyl'deki gerçek bir kayıt
 * "29 Ağu" diye, tutarı da değişmiş olarak listeleniyordu. Burada noktalar
 * olduğu gibi, gerçek tarihleriyle dönüyor.
 *
 * İşlemler de ilk kez burada OKUNUYOR: tablo yazılıyordu ama hiçbir ekran
 * göstermiyordu; yanlış girilen bir gider görülemiyor, silinemiyordu.
 *
 * Hesap bulunamazsa (başkasının, arşivlenmiş ya da hiç olmayan) `null`.
 */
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
