import "server-only";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { SorguHatasi } from "@/lib/yeniden-dene";
import type { DisaAktarimVerisi, DisaSatir } from "./disa-aktarim-bicimi";
import type { DisaTablo } from "./tipler";

/**
 * Dışa aktarım OKUMASI — oturumdaki kullanıcının kendi finansal verisi.
 *
 * 🔴 KULLANICININ KENDİ OTURUMUYLA, SERVICE-ROLE İLE DEĞİL. Export bir okuma
 * ve RLS (`sahibi_hepsi`) kapsamı zaten doğru çiziyor. RLS'i bypass eden
 * anahtarla okunsaydı tek bir filtre hatası başka kullanıcıların verisini
 * birinin diskine yazardı (AGENTS §9-10). `user_id` filtresi RLS'in üstüne
 * AYRICA yazılıyor — RLS son savunma hattı, tek hat değil.
 *
 * 🔴 SAYFALI OKUMA (`tumSatirlariOku`). PostgREST 1000. satırdan sonrasını
 * sessizce kesiyor; tarihe göre sıralı bir işlem listesinde kesilen kısım EN
 * YENİ kayıtlar olurdu. Bir yedeğin eksik olduğunu kullanıcı ancak geri
 * yüklemeye çalıştığında anlardı.
 *
 * 🔴 YARIM YEDEK YOK. Herhangi bir tablo okunamazsa FIRLATIYOR; route 500
 * dönüyor. Eksik bir dosyayı "yedeğin hazır" diye indirmek, hiç indirmemekten
 * kötü.
 *
 * Para ve ondalık kolonlar `::text` ile okunuyor: `bigint` kuruş JSON'da sayı
 * olarak gelse float'a girerdi, `numeric(20,8)` ise hane kaybederdi.
 */

/**
 * Kolon seçimleri. Kuruş (`bigint`) ve ondalık (`numeric`) kolonlar metne
 * çevriliyor; diğerleri olduğu gibi. `user_id` yok — hepsi zaten oturumdaki
 * kullanıcının.
 */
const SECIM = {
  hesaplar:
    "id, ad, tip, grup, para_birimi, kurum_anahtari, acilis_tarihi, acilis_bakiyesi::text, net_degere_dahil, negatif_bakiye_izinli, fiziksel_mi, aktif, ikon, renk, not_metni, created_at",
  islemler:
    "id, hesap_id, tarih, tip, kategori, tutar::text, odeme_yontemi, tekrar_gunu, not_metni, created_at",
  bakiye_snapshotlari:
    "id, hesap_id, tarih, miktar::text, birim, tl_karsiligi::text, kur::text, kur_kaynagi, gram_altin_fiyati::text, created_at",
  yatirim_islemleri:
    "id, hesap_id, enstruman_id, tarih, tip, miktar_delta::text, nakit_delta::text, birim_fiyat::text, komisyon::text, oran::text, durum, not_metni, created_at",
  kredi_karti_detay:
    "hesap_id, kesim_gunu, son_odeme_gunu, limit_kurus::text, asgari_oran::text, son_kullanma",
  enstrumanlar: "id, sembol, sinif, ad, para_birimi, birim",
} as const;

/**
 * `in.(…)` filtresinde tek istekte gönderilen kimlik sayısı. 100 uuid ≈ 3,7 KB
 * sorgu metni — URL sınırlarının rahatça altında.
 */
const IN_PARCASI = 100;

type Sayfa<S> = (
  bas: number,
  son: number,
) => PromiseLike<{ data: S[] | null; error: SorguHatasi | null }>;

/** Bir tablonun tüm sayfaları; hata FIRLATIR (yarım yedek yok — başlık notu). */
async function oku<S extends DisaSatir>(
  ad: string,
  sayfa: Sayfa<S>,
): Promise<readonly DisaSatir[]> {
  const { data, error } = await tumSatirlariOku(sayfa, `disa-aktar:${ad}`);
  if (error) throw new Error(`${ad} okunamadı: ${error.message}`);
  return data;
}

/** Kimlik listesini parçalara bölüp sırayla okur. Boş listede istek yok. */
async function parcalarla(
  kimlikler: readonly string[],
  parcaOku: (parca: string[]) => Promise<readonly DisaSatir[]>,
): Promise<readonly DisaSatir[]> {
  const sonuc: DisaSatir[] = [];
  for (let i = 0; i < kimlikler.length; i += IN_PARCASI) {
    sonuc.push(...(await parcaOku(kimlikler.slice(i, i + IN_PARCASI))));
  }
  return sonuc;
}

const BOS: readonly DisaSatir[] = [];

/**
 * İstenen tabloları okur; istenmeyenler boş döner.
 *
 * `hesaplar` HER ZAMAN okunuyor: CSV'deki hesap adları ve kredi kartı
 * ayrıntısının kapsamı ondan çıkıyor. Yatırım işlemi istenmişse işlemlerin
 * andığı enstrümanlar da (sembol, ad) yanında geliyor — kimlikler tek başına
 * dosyanın dışında hiçbir şey anlatmıyor.
 */
export async function disaAktarimVerisiniOku(
  kullaniciId: string,
  tablolar: readonly DisaTablo[],
): Promise<DisaAktarimVerisi> {
  const supabase = await supabaseSunucu();
  const ister = (tablo: DisaTablo) => tablolar.includes(tablo);

  /* Birbirinden bağımsız dört okuma — sıralı beklemenin sebebi yok. */
  const [hesaplar, islemler, bakiyeSnapshotlari, yatirimIslemleri] = await Promise.all([
    oku("hesaplar", (bas, son) =>
      supabase
        .from("hesaplar")
        .select(SECIM.hesaplar)
        .eq("user_id", kullaniciId)
        .order("created_at")
        .order("id")
        .range(bas, son),
    ),
    ister("islemler")
      ? oku("islemler", (bas, son) =>
          supabase
            .from("islemler")
            .select(SECIM.islemler)
            .eq("user_id", kullaniciId)
            .order("tarih")
            .order("id")
            .range(bas, son),
        )
      : BOS,
    ister("bakiye_snapshotlari")
      ? oku("bakiye_snapshotlari", (bas, son) =>
          supabase
            .from("bakiye_snapshotlari")
            .select(SECIM.bakiye_snapshotlari)
            .eq("user_id", kullaniciId)
            .order("tarih")
            .order("id")
            .range(bas, son),
        )
      : BOS,
    ister("yatirim_islemleri")
      ? oku("yatirim_islemleri", (bas, son) =>
          supabase
            .from("yatirim_islemleri")
            .select(SECIM.yatirim_islemleri)
            .eq("user_id", kullaniciId)
            .order("tarih")
            .order("id")
            .range(bas, son),
        )
      : BOS,
  ]);

  /*
   * `kredi_karti_detay`ta `user_id` yok; sahiplik hesap üzerinden
   * (`20260806090100_rls.sql`). Filtre bu yüzden kullanıcının KENDİ hesap
   * kimlikleriyle — RLS aynı sınırı ikinci kez çiziyor.
   */
  const hesapKimlikleri = hesaplar.map((h) => String(h.id));
  const enstrumanKimlikleri = [...new Set(yatirimIslemleri.map((y) => String(y.enstruman_id)))];

  const [krediKartiDetay, enstrumanlar] = await Promise.all([
    ister("kredi_karti_detay")
      ? parcalarla(hesapKimlikleri, (parca) =>
          oku("kredi_karti_detay", (bas, son) =>
            supabase
              .from("kredi_karti_detay")
              .select(SECIM.kredi_karti_detay)
              .in("hesap_id", parca)
              .order("hesap_id")
              .range(bas, son),
          ),
        )
      : BOS,
    parcalarla(enstrumanKimlikleri, (parca) =>
      oku("enstrumanlar", (bas, son) =>
        supabase
          .from("enstrumanlar")
          .select(SECIM.enstrumanlar)
          .in("id", parca)
          .order("id")
          .range(bas, son),
      ),
    ),
  ]);

  return {
    hesaplar,
    islemler,
    bakiye_snapshotlari: bakiyeSnapshotlari,
    yatirim_islemleri: yatirimIslemleri,
    kredi_karti_detay: krediKartiDetay,
    enstrumanlar,
  };
}
