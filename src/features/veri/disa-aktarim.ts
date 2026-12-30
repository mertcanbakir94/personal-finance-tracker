import "server-only";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { SorguHatasi } from "@/lib/yeniden-dene";
import type { DisaAktarimVerisi, DisaSatir } from "./disa-aktarim-bicimi";
import type { DisaTablo } from "./tipler";

/** Reads the user's own data for the export, with their own session, so RLS applies. */

/** Column selections. Amounts are cast to text to keep their precision. */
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

/** Ids per `in.(…)` filter, to keep the URL short. */
const IN_PARCASI = 100;

type Sayfa<S> = (
  bas: number,
  son: number,
) => PromiseLike<{ data: S[] | null; error: SorguHatasi | null }>;

async function oku<S extends DisaSatir>(
  ad: string,
  sayfa: Sayfa<S>,
): Promise<readonly DisaSatir[]> {
  const { data, error } = await tumSatirlariOku(sayfa, `disa-aktar:${ad}`);
  if (error) throw new Error(`${ad} okunamadı: ${error.message}`);
  return data;
}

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
 * Reads the requested tables. `hesaplar` is always read, because other tables need the account
 * names.
 */
export async function disaAktarimVerisiniOku(
  kullaniciId: string,
  tablolar: readonly DisaTablo[],
): Promise<DisaAktarimVerisi> {
  const supabase = await supabaseSunucu();
  const ister = (tablo: DisaTablo) => tablolar.includes(tablo);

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
