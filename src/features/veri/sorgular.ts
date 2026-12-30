import { supabaseSunucu } from "@/lib/supabase/server";
import type { SifirlamaOzeti } from "./tipler";

/** Counts the rows that a reset would delete. */

type SayilanTablo = "hesaplar" | "islemler" | "bakiye_snapshotlari" | "yatirim_islemleri";

/** Row counts of the tables. Returns zeros on error, so the settings page still renders. */
export async function sifirlanacakOzet(): Promise<SifirlamaOzeti> {
  const supabase = await supabaseSunucu();

  const say = async (tablo: SayilanTablo): Promise<number> => {
    const { count, error } = await supabase
      .from(tablo)
      .select("id", { count: "exact", head: true });
    return error ? 0 : (count ?? 0);
  };

  const [hesap, islem, bakiyeKaydi, yatirimIslemi] = await Promise.all([
    say("hesaplar"),
    say("islemler"),
    say("bakiye_snapshotlari"),
    say("yatirim_islemleri"),
  ]);

  return { hesap, islem, bakiyeKaydi, yatirimIslemi };
}
