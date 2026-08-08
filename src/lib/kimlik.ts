import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Kimlik — sentetik e-posta ve oturum profili.
 *
 * Supabase Auth e-posta + şifre kabul eder; "kullanıcı adı" diye birinci sınıf
 * bir alanı yok. Karar (giris-ve-kullanici-yonetimi.md §75): kullanıcı yalnızca
 * kullanıcı adını yazar, sabit alan adı SUNUCUDA eklenir.
 *
 * ⚠️ Bu adres hiçbir zaman kullanılmaz: mail gitmez, doğrulama yapılmaz. Alan
 * adının MX kaydı yoktur ve olmamalıdır — postalanamaz olması kasıtlı.
 *
 * ⚠️ Eşlemeyi okuyan public bir RPC bilinçli olarak REDDEDİLDİ: giriş
 * yapılmadan okunabilen bir kullanıcı_adı→e-posta tablosu, kullanıcı adı
 * sayımına açık kapı bırakır.
 */
const KULLANICI_ALAN_ADI = "kullanici.finance.mertcanbakir.com";

export const sentetikEposta = (kullaniciAdi: string): string =>
  `${kullaniciAdi.toLowerCase()}@${KULLANICI_ALAN_ADI}`;

/** `profiller` tablosunun oturumla birlikte okunan alanları. */
export interface OturumProfili {
  id: string;
  ad: string | null;
  kullaniciAdi: string;
  rol: "admin" | "kullanici";
}

/**
 * Oturumdaki kullanıcının profili; oturum yoksa ya da hesap pasifleştirilmişse
 * `null`.
 *
 * Pasif hesap oturumsuz sayılır — admin birini kapattığında ilk istekte düşer
 * (giris-ve-kullanici-yonetimi.md §senaryolar).
 */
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

  // Satır yoksa da (`undefined`), hesap kapalıysa da (`false`) oturumsuz sayılır
  if (data?.aktif_mi !== true) return null;

  return {
    id: String(data.id),
    ad: data.ad === null || data.ad === undefined ? null : String(data.ad),
    kullaniciAdi: String(data.kullanici_adi),
    rol: data.rol === "admin" ? "admin" : "kullanici",
  };
}
