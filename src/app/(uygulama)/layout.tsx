import { redirect } from "next/navigation";
import { Kabuk } from "@/components/layout/kabuk";
import { kabukHesaplari } from "@/features/hesaplar/sorgular";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/** Sign-out must be a Server Action because the session cookie is cleared on the server. */
async function cikisYap() {
  "use server";
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  redirect("/giris");
}

export default async function UygulamaLayout({ children }: { children: React.ReactNode }) {
  const profil = await oturumProfili();
  if (!profil) redirect("/giris");

  const hesapKayitlari = await kabukHesaplari();

  return (
    <Kabuk
      kullanici={{ ad: profil.ad, kullaniciAdi: profil.kullaniciAdi, rol: profil.rol }}
      hesapKayitlari={hesapKayitlari}
      cikisYap={cikisYap}
    >
      {children}
    </Kabuk>
  );
}
