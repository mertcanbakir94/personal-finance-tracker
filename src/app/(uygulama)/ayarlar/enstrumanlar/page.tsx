"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { tarih } from "@/lib/bicimle";
import { type Enstruman, enstrumanlar, KAYNAK_ADI, SINIF_ADI } from "@/lib/ornek-ayarlar";

/** Class order, same as the Portfolio page. */
const SIRA: readonly Enstruman["sinif"][] = ["altin", "doviz", "hisse", "fon"];

/**
 * Tracked symbols and their price sources. The source is always named so the user knows where a
 * wrong price came from.
 */
export default function EnstrumanAyarlariSayfasi() {
  const ac = useAksiyon();
  const [arsivGoster, setArsivGoster] = useState(false);

  /* Sample instruments are shown to admins only, see `lib/ornek-veri-kapisi.ts`. */
  const gorunenler = useOrnekVeri() ? enstrumanlar : [];
  const takipte = gorunenler.filter((e) => e.takipte);
  const birakilan = gorunenler.filter((e) => !e.takipte);

  return (
    <Sayfa
      baslik="Enstrümanlar"
      geri={{ href: "/ayarlar", etiket: "Ayarlar" }}
      ekleButonu={false}
      aksiyon={
        <Buton boy="sm">
          <Ikon ad="plus" />
          Ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-6">
        {gorunenler.length === 0 && (
          <ListeGrup>
            <BosDurum
              ikon={<Ikon ad="list" boy={40} />}
              baslik="İzlenen sembol yok"
              aciklama="Bir yatırım eklediğinde sembolü buraya düşer ve fiyat kaynağını buradan yönetirsin."
              eylem={
                <Buton gorunum="renkli" onClick={() => ac("yatirim")}>
                  <Ikon ad="plus" />
                  Yatırım ekle
                </Buton>
              }
            />
          </ListeGrup>
        )}

        {SIRA.map((sinif) => {
          const grup = takipte.filter((e) => e.sinif === sinif);
          if (grup.length === 0) return null;

          return (
            <ListeGrup key={sinif} baslik={SINIF_ADI[sinif]}>
              {grup.map((e) => (
                <ListeSatir
                  key={e.sembol}
                  tiklanabilir
                  chevronlu
                  sag={
                    e.sonFiyatTarihi === null ? (
                      <AracIpucu
                        ton="hata"
                        metin="Bu sembol için hiç fiyat çekilemedi. Fiyatlar ekranından elle girebilirsin."
                      />
                    ) : (
                      <span className="num text-footnote text-[var(--label-3)]">
                        {tarih(e.sonFiyatTarihi)}
                      </span>
                    )
                  }
                >
                  <span className="flex items-center gap-2">
                    <span className="num text-body font-[590]">{e.sembol}</span>
                    <span className="min-w-0 truncate text-body text-[var(--label-2)]">{e.ad}</span>
                  </span>
                  <span className="block text-footnote text-[var(--label-2)]">
                    {KAYNAK_ADI[e.kaynak]}
                    {e.kullanim > 0
                      ? ` · ${e.kullanim} pozisyonda kullanılıyor`
                      : " · kullanılmıyor"}
                  </span>
                </ListeSatir>
              ))}
            </ListeGrup>
          );
        })}

        {gorunenler.length > 0 && (
          <ListeGrup
            baslik="Takibi bırakılanlar"
            dipnot="Takibi bırakılan sembolün fiyatı artık çekilmez. Geçmiş fiyatları durur — eski işlemlerin değerlemesi bozulmasın diye."
          >
            <ListeSatir
              tiklanabilir
              chevronlu={false}
              sag={<Ikon ad="angle-right" boy={14} className={sarmalSinifi(arsivGoster)} />}
            >
              <button
                type="button"
                onClick={() => setArsivGoster((a) => !a)}
                aria-expanded={arsivGoster}
                className="w-full text-left text-body"
              >
                {birakilan.length} sembol
              </button>
            </ListeSatir>

            {arsivGoster &&
              birakilan.map((e) => (
                <ListeSatir key={e.sembol} tiklanabilir chevronlu sag={<Rozet>Bırakıldı</Rozet>}>
                  <span className="flex items-center gap-2">
                    <span className="num text-body font-[590] text-[var(--label-2)]">
                      {e.sembol}
                    </span>
                    <span className="min-w-0 truncate text-body text-[var(--label-3)]">{e.ad}</span>
                  </span>
                  <span className="block text-footnote text-[var(--label-3)]">
                    Son fiyat {e.sonFiyatTarihi === null ? "yok" : tarih(e.sonFiyatTarihi)}
                  </span>
                </ListeSatir>
              ))}
          </ListeGrup>
        )}
      </div>
    </Sayfa>
  );
}

function sarmalSinifi(acik: boolean): string {
  return acik
    ? "rotate-90 transition-transform duration-[var(--sure-hizli)]"
    : "transition-transform duration-[var(--sure-hizli)]";
}
