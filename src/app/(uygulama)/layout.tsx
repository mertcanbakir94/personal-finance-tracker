import { Kabuk } from "@/components/layout/kabuk";
import type { Kullanici } from "@/components/layout/sidebar";

/*
 * TODO(auth): oturumdan gelecek — `profiller` tablosundan ad, kullanici_adi ve
 * rol okunup buraya verilecek. Giriş akışı henüz yok, o yüzden yer tutucu.
 * Bkz. 03-urun/akislar/giris-ve-kullanici-yonetimi.md §5
 */
const YER_TUTUCU_KULLANICI: Kullanici = {
  ad: "Mertcan Bakır",
  kullaniciAdi: "mertcan",
  rol: "admin",
};

/**
 * Çıkış — Server Action olmak zorunda: oturum çerezi sunucuda temizlenir ve
 * server component'ten client'a fonksiyon ancak bu şekilde geçebilir.
 *
 * TODO(auth): `supabase.auth.signOut()` + `redirect("/giris")`. Giriş akışı
 * henüz kurulmadığı için gövde şimdilik boş — buton görünür ve doğru
 * biçimlendirilmiş durumda, ama tıklama bir şey yapmıyor.
 * Bkz. 03-urun/akislar/giris-ve-kullanici-yonetimi.md
 */
async function cikisYap() {
  "use server";
}

/**
 * Adaptif kabuk: masaüstünde sidebar'lı dashboard, mobilde tab bar'lı uygulama.
 * Kabuk `Kabuk` bileşeninde çünkü sidebar'ın daralma durumu hem menüyü hem
 * içeriğin sol boşluğunu besliyor ve bu bir client durumu.
 */
export default function UygulamaLayout({ children }: { children: React.ReactNode }) {
  return (
    <Kabuk kullanici={YER_TUTUCU_KULLANICI} cikisYap={cikisYap}>
      {children}
    </Kabuk>
  );
}
