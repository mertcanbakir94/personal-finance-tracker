import { notFound, redirect } from "next/navigation";
import { Ikon } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { kullanicilariListele } from "@/features/kullanicilar/actions";
import { oturumProfili } from "@/lib/kimlik";
import { KullaniciListesi } from "./kullanici-listesi";

export const metadata = { title: "Kullanıcılar" };

/** Admin page. Returns 404 instead of 403 so its existence is not revealed. */
export default async function KullaniciAyarlariSayfasi() {
  const profil = await oturumProfili();
  if (!profil) redirect("/giris");
  if (profil.rol !== "admin") notFound();

  /* Read with the service role because the last sign-in is stored in `auth.users`. That function
     checks for the admin role first. */
  const { kullanicilar, hata, uyari } = await kullanicilariListele();

  return (
    <Sayfa baslik="Kullanıcılar" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      {hata ? (
        <p className="text-body text-[var(--red-metin)]">{hata}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {/* The warning does not hide the list: only writing is unavailable. */}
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
