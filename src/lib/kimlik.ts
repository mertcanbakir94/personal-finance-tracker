import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Identity: internal email addresses and the session profile. Supabase Auth has no username
 * field, so an address that cannot receive mail is derived from it.
 */
const KULLANICI_ALAN_ADI = "kullanici.finance.mertcanbakir.com";

export const sentetikEposta = (kullaniciAdi: string): string =>
  `${kullaniciAdi.toLowerCase()}@${KULLANICI_ALAN_ADI}`;

export interface OturumProfili {
  id: string;
  ad: string | null;
  kullaniciAdi: string;
  rol: "admin" | "kullanici";
}

/** Profile of the signed-in user, or `null` without a session or when the account is inactive. */
export async function oturumProfili(): Promise<OturumProfili | null> {
  const supabase = await supabaseSunucu();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiller")
    .select("id, ad, kullanici_adi, rol, aktif_mi")
    .eq("id", user.id)
    .single();

  if (data?.aktif_mi !== true) return null;

  return {
    id: String(data.id),
    ad: data.ad === null || data.ad === undefined ? null : String(data.ad),
    kullaniciAdi: String(data.kullanici_adi),
    rol: data.rol === "admin" ? "admin" : "kullanici",
  };
}
