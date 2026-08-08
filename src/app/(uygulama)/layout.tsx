import { redirect } from "next/navigation";
import { Kabuk } from "@/components/layout/kabuk";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Çıkış — Server Action olmak zorunda: oturum çerezi sunucuda temizlenir ve
 * server component'ten client'a fonksiyon ancak bu şekilde geçebilir.
 */
async function cikisYap() {
  "use server";
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  redirect("/giris");
}

/**
 * Adaptif kabuk: masaüstünde sidebar'lı dashboard, mobilde tab bar'lı uygulama.
 * Daralma durumu client'ta tutulduğu için sarmalayıcı `Kabuk` bileşeninde.
 *
 * Profil BURADA okunur ve aşağıya prop olarak iner (AGENTS §5: veri çekme
 * server component'te). Profil yoksa — oturum düşmüş ya da admin hesabı
 * kapatmış — middleware zaten yönlendirir; buradaki kontrol ikinci savunma
 * hattı ve `kullanici` tipini null'dan arındırır.
 */
export default async function UygulamaLayout({ children }: { children: React.ReactNode }) {
  const profil = await oturumProfili();
  if (!profil) redirect("/giris");

  return (
    <Kabuk
      kullanici={{ ad: profil.ad, kullaniciAdi: profil.kullaniciAdi, rol: profil.rol }}
      cikisYap={cikisYap}
    >
      {children}
    </Kabuk>
  );
}
