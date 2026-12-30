import { redirect } from "next/navigation";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { gorunenAyarBolumleri } from "@/config/navigasyon";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";
import { CikisSatiri, GenelBolum, ProfilKarti } from "./genel-kontroller";

export const metadata = { title: "Ayarlar" };

/** Sign-out must be a Server Action because the session cookie is cleared on the server. */
async function cikisYap() {
  "use server";
  const supabase = await supabaseSunucu();
  await supabase.auth.signOut();
  redirect("/giris");
}

function Tile({ ikon, renk }: { ikon: IkonAdi; renk: string }) {
  return (
    <span
      aria-hidden
      className="grid size-7 shrink-0 place-items-center rounded-[7px] text-white"
      style={{ background: renk }}
    >
      <Ikon ad={ikon} boy={16} />
    </span>
  );
}

/** Settings hub. The sections come from `config/navigasyon.ts`. */
export default async function AyarlarSayfasi() {
  const profil = await oturumProfili();
  if (!profil) redirect("/giris");

  const bolumler = gorunenAyarBolumleri(profil.rol);

  return (
    <Sayfa baslik="Ayarlar" ekleButonu={false}>
      <div className="flex flex-col gap-6">
        <ProfilKarti />
        <GenelBolum />

        {bolumler.map((bolum) => (
          <ListeGrup key={bolum.baslik} baslik={bolum.baslik}>
            {bolum.satirlar.map((satir) => (
              <ListeSatir
                key={satir.href}
                href={satir.href}
                sol={<Tile ikon={satir.ikon} renk={satir.tile} />}
              >
                <span className="block text-body">{satir.etiket}</span>
                {satir.aciklama && (
                  <span className="block text-footnote text-[var(--label-2)]">
                    {satir.aciklama}
                  </span>
                )}
              </ListeSatir>
            ))}
          </ListeGrup>
        ))}

        <CikisSatiri cikisYap={cikisYap} />

        <p className="pb-2 text-center text-footnote text-[var(--label-3)]">
          finance.mertcanbakir.com · Faz 1 tasarım önizlemesi
        </p>
      </div>
    </Sayfa>
  );
}
