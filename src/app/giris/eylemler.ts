"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { sentetikEposta } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/** Sign-in Server Action. One error message for all failures, to prevent username enumeration. */
const HATA_MESAJI = "Kullanıcı adı veya şifre hatalı";

const girisSemasi = z.object({
  kullaniciAdi: z.string().regex(/^[a-z0-9_]{3,32}$/, HATA_MESAJI),
  sifre: z.string().min(1, HATA_MESAJI),
  donus: z
    .string()
    .regex(/^\/(?!\/)[\w\-/?=&.]*$/)
    .optional()
    .catch(undefined),
});

export interface GirisDurumu {
  hata?: string;
}

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const sonuc = girisSemasi.safeParse({
    kullaniciAdi: form.get("kullaniciAdi"),
    sifre: form.get("sifre"),
    donus: form.get("donus") ?? undefined,
  });

  if (!sonuc.success) return { hata: HATA_MESAJI };

  const istemciIp = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "bilinmeyen";
  if (hizSiniriAsildi(`${istemciIp}|${sonuc.data.kullaniciAdi}`)) {
    console.error(`[giris] hiz siniri — kullanici: ${sonuc.data.kullaniciAdi}, ip: ${istemciIp}`);
    return { hata: "Çok fazla deneme yapıldı. 1 dakika sonra tekrar dene." };
  }

  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: sentetikEposta(sonuc.data.kullaniciAdi),
    password: sonuc.data.sifre,
  });

  if (error) {
    console.error(
      `[giris] basarisiz — kullanici: ${sonuc.data.kullaniciAdi}, sebep: ${error.message}`,
    );
    return { hata: HATA_MESAJI };
  }

  if (data.user) {
    const { data: profil, error: profilHatasi } = await supabase
      .from("profiller")
      .select("aktif_mi")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profilHatasi && profil?.aktif_mi !== true) {
      console.error(`[giris] pasif hesap — kullanici: ${sonuc.data.kullaniciAdi}`);
      await supabase.auth.signOut();
      redirect("/giris?durum=pasif");
    }
  }

  redirect(sonuc.data.donus ?? "/");
}
