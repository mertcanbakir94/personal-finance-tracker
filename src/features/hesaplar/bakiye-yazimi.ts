import "server-only";

import type { BakiyeNoktasi } from "@/lib/bakiye-defteri";
import type { Kurus } from "@/lib/para";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import type { supabaseSunucu } from "@/lib/supabase/server";

/**
 * `bakiye_snapshotlari` okuma/yazma kapısı — kuralın kendisi
 * `lib/bakiye-defteri.ts`te, burada yalnızca veritabanıyla konuşan kısım.
 *
 * 🔴 `"use server"` YOK. Fonksiyonlar bir Supabase istemcisi alıyor; Server
 * Action olsalardı istemciden çağrılabilir uçlar hâline gelirlerdi. Çağıranlar
 * `features/islemler/actions.ts` ve `features/hesaplar/actions.ts` — ikisi de
 * yetki kontrolünü kendi başında yapıyor.
 *
 * Önceden `liraMetni` ve `kurusaCevir` bu iki dosyada ayrı ayrı kopyalanmıştı;
 * snapshot yazan her yol artık aynı dönüşümden geçiyor.
 */

type Istemci = Awaited<ReturnType<typeof supabaseSunucu>>;

/**
 * PostgREST `bigint`i sayı, `numeric`i sürüme göre sayı ya da metin
 * döndürüyor. Kuruş değerleri 2⁵³'ün çok altında (`para-girisi.ts ›
 * MAKS_TAMSAYI_BASAMAK`), `Number` üzerinden geçmek kayıp üretmiyor.
 */
export const kurusaCevir = (deger: number | string | null | undefined): Kurus =>
  deger === null || deger === undefined ? 0n : BigInt(Math.round(Number(deger)));

/**
 * Kuruş → `numeric` metni: `8742000n` → `"87420.00"`.
 *
 * `bakiye_snapshotlari.miktar` "gram/adet/birim" taşıyor; ₺ hesapta bu,
 * liranın kendisi. Değer hiçbir noktada ikili kayan noktadan geçmiyor.
 */
export function liraMetni(kurus: Kurus): string {
  const negatif = kurus < 0n;
  const mutlak = negatif ? -kurus : kurus;
  return `${negatif ? "-" : ""}${mutlak / 100n}.${(mutlak % 100n).toString().padStart(2, "0")}`;
}

/**
 * Bir hesabın TÜM noktaları, kronolojik.
 *
 * Sayfalı okuma şart: kaydırma kuralı sonraki bütün noktalara dokunuyor ve
 * 1000 satır tavanında kesilen bir liste, kesilen noktaları kaydırmadan
 * bırakırdı (`lib/supabase/sayfali.ts`). `unique (hesap_id, tarih)` sırayı
 * tek başına kararlı kılıyor.
 */
export async function hesapNoktalari(
  db: Istemci,
  hesapId: string,
): Promise<{ noktalar: BakiyeNoktasi[] } | { hata: string }> {
  const { data, error } = await tumSatirlariOku(
    (bas, son) =>
      db
        .from("bakiye_snapshotlari")
        .select("tarih, tl_karsiligi")
        .eq("hesap_id", hesapId)
        .order("tarih", { ascending: true })
        .range(bas, son),
    "bakiye_snapshotlari",
  );

  if (error) return { hata: error.message };
  return { noktalar: data.map((s) => ({ tarih: s.tarih, kurus: kurusaCevir(s.tl_karsiligi) })) };
}

/** `upsert`e giden satır — yalnızca ₺ hesaplar (miktar = liranın kendisi). */
export const snapshotSatiri = (userId: string, hesapId: string, nokta: BakiyeNoktasi) => ({
  user_id: userId,
  hesap_id: hesapId,
  tarih: nokta.tarih,
  miktar: liraMetni(nokta.kurus),
  birim: "TRY",
  tl_karsiligi: Number(nokta.kurus),
});

/**
 * Noktaları TEK istekte yazar.
 *
 * Tek `upsert` tek SQL ifadesi: ya hepsi yazılır ya hiçbiri. Kaydırılan on
 * noktadan yedisinin yazılıp üçünün eski değerde kalması — serinin kendi
 * içinde çelişmesi — bu yüzden mümkün değil.
 */
export async function noktalariYaz(
  db: Istemci,
  satirlar: readonly ReturnType<typeof snapshotSatiri>[],
): Promise<{ hata: string } | null> {
  if (satirlar.length === 0) return null;
  const { error } = await db
    .from("bakiye_snapshotlari")
    .upsert([...satirlar], { onConflict: "hesap_id,tarih" });
  return error ? { hata: error.message } : null;
}
