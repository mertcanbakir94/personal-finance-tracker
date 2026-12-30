"use server";

import { revalidatePath } from "next/cache";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/** Maximum length of the display name. */
const EN_FAZLA_KARAKTER = 60;

export interface EylemSonucu {
  hata?: string;
}

/** Updates the display name. The id comes from the session, never from the client. */
export async function adiGuncelle(ad: string): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: "Oturumun düşmüş görünüyor. Yeniden giriş yap." };

  const temiz = ad.trim();
  if (temiz.length === 0) return { hata: "Ad boş olamaz." };
  if (temiz.length > EN_FAZLA_KARAKTER) {
    return { hata: `Ad en fazla ${EN_FAZLA_KARAKTER} karakter olabilir.` };
  }

  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("profiller").update({ ad: temiz }).eq("id", profil.id);

  if (error) {
    /* Database messages are not shown to the user because they expose schema details. */
    return { hata: "Ad kaydedilemedi. Tekrar dene." };
  }

  /* The name is rendered on the server, so the layout has to be revalidated. */
  revalidatePath("/", "layout");
  return {};
}
