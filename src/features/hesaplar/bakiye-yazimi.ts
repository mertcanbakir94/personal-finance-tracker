import "server-only";

import type { BakiyeNoktasi } from "@/lib/bakiye-defteri";
import type { Kurus } from "@/lib/para";
import { tumSatirlariOku } from "@/lib/supabase/sayfali";
import type { supabaseSunucu } from "@/lib/supabase/server";

/** Reads and writes `bakiye_snapshotlari`. The rules are in `lib/bakiye-defteri.ts`. */

type Istemci = Awaited<ReturnType<typeof supabaseSunucu>>;

/** PostgREST returns `bigint` as a number and `numeric` as a number or a string. */
export const kurusaCevir = (deger: number | string | null | undefined): Kurus =>
  deger === null || deger === undefined ? 0n : BigInt(Math.round(Number(deger)));

/** Kuruş to `numeric` text: `8742000n` → `"87420.00"`. */
export function liraMetni(kurus: Kurus): string {
  const negatif = kurus < 0n;
  const mutlak = negatif ? -kurus : kurus;
  return `${negatif ? "-" : ""}${mutlak / 100n}.${(mutlak % 100n).toString().padStart(2, "0")}`;
}

/**
 * All points of an account in chronological order, read page by page because of the 1000-row
 * limit.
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

export const snapshotSatiri = (userId: string, hesapId: string, nokta: BakiyeNoktasi) => ({
  user_id: userId,
  hesap_id: hesapId,
  tarih: nokta.tarih,
  miktar: liraMetni(nokta.kurus),
  birim: "TRY",
  tl_karsiligi: Number(nokta.kurus),
});

/** Writes all points in one upsert, so either all or none are stored. */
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
