"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { SIRA_COOKIE } from "@/config/ozet-widgetlari";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { SifirlamaSonucu } from "./tipler";

/** Resets all data of the caller. Never touches the data of other users. */

const YETKISIZ = "Bunu yalnızca yönetici yapabilir.";

/** Message for an interrupted reset, where part of the data may already be gone. */
const YARIM =
  "Sıfırlama yarıda kaldı. Verinin bir kısmı silinmiş olabilir; tekrar denersen kalanı da gider.";

/** Deletion order: child tables first, `hesaplar` last. */
const SILME_SIRASI = ["islemler", "yatirim_islemleri", "bakiye_snapshotlari", "hesaplar"] as const;

export async function tumVeriyiSifirla(): Promise<SifirlamaSonucu> {
  const profil = await oturumProfili();
  if (profil?.rol !== "admin") return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  for (const tablo of SILME_SIRASI) {
    const { error } = await supabase.from(tablo).delete().eq("user_id", profil.id);
    if (error) return { hata: YARIM };
  }

  const kavanoz = await cookies();
  kavanoz.delete(SIRA_COOKIE);

  revalidatePath("/", "layout");
  return {};
}
