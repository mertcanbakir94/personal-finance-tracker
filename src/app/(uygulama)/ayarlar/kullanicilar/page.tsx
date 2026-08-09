import { notFound, redirect } from "next/navigation";
import { Ikon } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { kullanicilariListele } from "@/features/kullanicilar/actions";
import { oturumProfili } from "@/lib/kimlik";
import { KullaniciListesi } from "./kullanici-listesi";

export const metadata = { title: "Kullanıcılar" };

/**
 * Yönetici ekranı — alt kullanıcı aç, şifre ata, pasifleştir.
 *
 * 🔴 Yetkisize **404**, 403 değil (site-haritasi §3). 403 "burada bir şey var
 * ama sana kapalı" der ve yönetim yüzeyinin varlığını doğrular; 404 hiçbir şey
 * doğrulamaz. Kapıyı kilitlemek yetmez, kapının yerini de söylememek gerekir.
 *
 * 🔴 Rol `profiller` tablosundan okunuyor, JWT iddiasından değil: claim
 * kullanıcının elindeki token'da taşınır ve rol değişikliği token yenilenene
 * kadar yansımaz — yetkisi düşürüldüğü hâlde bir süre daha geçerli kalan bir
 * yönetici oturumu demektir bu.
 */
export default async function KullaniciAyarlariSayfasi() {
  const profil = await oturumProfili();
  if (!profil) redirect("/giris");
  if (profil.rol !== "admin") notFound();

  /*
   * Liste service-role ile okunuyor (`kullanicilariListele`) çünkü "son giriş"
   * yalnızca `auth.users`ta. O fonksiyon da ilk satırında yönetici kontrolü
   * yapıyor — buradaki kontrol tek başına ona güvence olmasın diye değil,
   * KATMAN olsun diye duruyor.
   */
  const { kullanicilar, hata, uyari } = await kullanicilariListele();

  return (
    <Sayfa baslik="Kullanıcılar" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      {hata ? (
        <p className="text-body text-[var(--red-metin)]">{hata}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {/*
            Uyarı listeyi GİZLEMİYOR: eksik olan yazma yeteneği, okuma değil.
            Yöneticiyi boş bir ekranla baş başa bırakmak, neyin çalışıp neyin
            çalışmadığını da gizlerdi.
          */}
          {uyari && (
            <p className="flex items-start gap-2 rounded-ios-lg bg-[color-mix(in_srgb,var(--orange)_15%,transparent)] px-5 py-4 text-subhead text-[var(--orange-metin)]">
              <Ikon ad="triangle-warning" boy={16} className="mt-0.5 shrink-0" />
              <span>{uyari}</span>
            </p>
          )}
          <KullaniciListesi kullanicilar={kullanicilar} />
        </div>
      )}
    </Sayfa>
  );
}
