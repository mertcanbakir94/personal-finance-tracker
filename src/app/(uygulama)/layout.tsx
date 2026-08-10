import { redirect } from "next/navigation";
import { Kabuk } from "@/components/layout/kabuk";
import { kabukHesaplari } from "@/features/hesaplar/sorgular";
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

  /*
   * Hesaplar burada bir kez okunuyor (AGENTS §5) ve kabukta iki işi birden
   * görüyor:
   *
   *   1. Örnek veri kapısının ikinci koşulu — gerçek hesap varsa sentetik veri
   *      tamamen susuyor (`lib/ornek-veri-kapisi.ts`).
   *   2. "Ekle" akışlarının cüzdan ve kart listesi. Bu olmadan gerçek cüzdanı
   *      olan kullanıcı "Gelir ekle"nin 2. adımında "Cüzdan tanımlı değil"
   *      görüyordu: liste örnek veriden besleniyor, kapı ise tam da hesabı
   *      olduğu için kapanıyordu.
   *
   * Her sayfa kendi başına sorsaydı aynı sorgu her rotada tekrarlanır, üstelik
   * bir ekranda unutulduğunda kural orada sessizce eski hâlinde çalışırdı.
   */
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
