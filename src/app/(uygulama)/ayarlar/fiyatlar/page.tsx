"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Rozet } from "@/components/ui/rozet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { bugunIso, tarih } from "@/lib/bicimle";
import { enstrumanlar } from "@/lib/ornek-ayarlar";
import { fiyatBosluklari } from "@/lib/ornek-veri";
import { sinif } from "@/lib/sinif";

/** Maximum number of months shown in the bulk entry table. */
const AY_LIMITI = 12;

/* The month label includes the year, since a gap can span two years. */
const ayFmt = new Intl.DateTimeFormat("tr-TR", { month: "short", year: "numeric" });
const ayEtiketi = (isoGun: string): string => ayFmt.format(new Date(isoGun));

/** First day of every month in the gap. */
function aylar(baslangic: string, bitis: string): readonly string[] {
  const [by, bm] = baslangic.split("-").map(Number);
  const [sy, sm] = bitis.split("-").map(Number);
  if (!by || !bm || !sy || !sm) return [];

  const liste: string[] = [];
  let y = by;
  let m = bm;
  while (y < sy || (y === sy && m <= sm)) {
    liste.push(`${y}-${`${m}`.padStart(2, "0")}-01`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return liste;
}

/**
 * Manual price entry and gaps in the price history. Gaps are shown instead of being filled with
 * zero.
 */
export default function FiyatAyarlariSayfasi() {
  const ac = useAksiyon();
  const ornekVeri = useOrnekVeri();
  const gorunenEnstrumanlar = ornekVeri ? enstrumanlar : [];
  const gorunenBosluklar = ornekVeri ? fiyatBosluklari : [];

  const [acikBosluk, setAcikBosluk] = useState<string | null>(null);
  const [secili, setSecili] = useState(enstrumanlar[0]?.sembol ?? "");
  const [aylikDeger, setAylikDeger] = useState<Record<string, string>>({});
  const [fiyat, setFiyat] = useState("");
  const [seciliTarih, setSeciliTarih] = useState(bugunIso);

  if (gorunenEnstrumanlar.length === 0) {
    return (
      <Sayfa baslik="Fiyatlar" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
        <BosDurum
          ikon={<Ikon ad="coins" boy={44} />}
          baslik="İzlenen sembol yok"
          aciklama="Manuel fiyat girişi bir sembole yazılır. Bir yatırım eklediğinde sembolü buraya düşer ve eksik günleri buradan doldurabilirsin."
          eylem={
            <Buton boy="lg" onClick={() => ac("yatirim")}>
              <Ikon ad="plus" />
              Yatırım ekle
            </Buton>
          }
        />
      </Sayfa>
    );
  }

  return (
    <Sayfa baslik="Fiyatlar" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      <div className="flex flex-col gap-6">
        <ListeGrup
          baslik="Eksik veri"
          dipnot="Sistemin dolduramadığı aralıklar. Kapatana kadar bu tarihlerdeki net servet düşük görünür — eksik varlık sıfır sayılmaz, hesaba hiç katılmaz."
        >
          {gorunenBosluklar.length === 0 ? (
            <p className="px-5 text-subhead text-[var(--label-2)]">
              Eksik veri yok. Bütün geçmiş dolu.
            </p>
          ) : (
            gorunenBosluklar.map((bosluk) => {
              const acik = acikBosluk === bosluk.sembol;
              const aylik = aylar(bosluk.baslangic, bosluk.bitis);

              return (
                <div key={`${bosluk.sembol}-${bosluk.baslangic}`}>
                  <ListeSatir
                    tiklanabilir
                    chevronlu={false}
                    sol={
                      <Ikon
                        ad="triangle-warning"
                        boy={18}
                        className="shrink-0 text-[var(--orange-metin)]"
                      />
                    }
                    sag={<Rozet ton="uyari">{bosluk.gunSayisi} gün</Rozet>}
                  >
                    <button
                      type="button"
                      onClick={() => setAcikBosluk(acik ? null : bosluk.sembol)}
                      aria-expanded={acik}
                      className="w-full text-left"
                    >
                      <span className="block text-body">
                        <span className="num font-[590]">{bosluk.sembol}</span> · {bosluk.ad}
                      </span>
                      <span className="block text-footnote text-[var(--label-2)]">
                        {tarih(bosluk.baslangic)} – {tarih(bosluk.bitis)} · {bosluk.sebep}
                      </span>
                    </button>
                  </ListeSatir>

                  {/* One price per month is enough; the days in between are interpolated. */}
                  {acik && (
                    <div className="border-b-[0.5px] border-[var(--separator-v)] bg-[var(--fill-3)] px-5 py-4">
                      <p className="mb-3 text-footnote text-[var(--label-2)]">
                        Her ay için bir nokta gir; aradaki günler bu noktalar arasında doğrusal
                        olarak dolar. Boş bıraktığın ay boş kalır.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {aylik.slice(0, AY_LIMITI).map((ay) => (
                          <ParaGirdi
                            key={ay}
                            etiket={ayEtiketi(ay)}
                            deger={aylikDeger[ay] ?? ""}
                            degistir={(d) => setAylikDeger((o) => ({ ...o, [ay]: d }))}
                          />
                        ))}
                      </div>
                      {aylik.length > AY_LIMITI && (
                        <p className="mt-3 text-footnote text-[var(--label-3)]">
                          İlk {AY_LIMITI} ay gösteriliyor · toplam {aylik.length} ay
                        </p>
                      )}
                      <div className="mt-4">
                        <Buton>Bu aralığı kaydet</Buton>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </ListeGrup>

        <ListeGrup
          baslik="Tek fiyat gir"
          dipnot="Girdiğin fiyat o günün otomatik değerinin yerine geçer ve bir daha üzerine yazılmaz."
        >
          <div className="flex flex-col gap-4 px-5 py-4">
            <fieldset>
              <legend className="mb-2 text-subhead font-[590]">Sembol</legend>
              <div className="flex flex-wrap gap-2">
                {gorunenEnstrumanlar
                  .filter((e) => e.takipte)
                  .map((e) => (
                    <button
                      key={e.sembol}
                      type="button"
                      onClick={() => setSecili(e.sembol)}
                      aria-pressed={secili === e.sembol}
                      className={sinif(
                        "num min-h-11 rounded-ios-md px-3 text-subhead font-[590]",
                        "transition-colors duration-[var(--sure-hizli)]",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                        secili === e.sembol
                          ? "bg-[var(--blue-aksiyon)] text-white"
                          : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
                      )}
                    >
                      {e.sembol}
                    </button>
                  ))}
              </div>
            </fieldset>

            <div className="flex flex-col gap-3 sm:flex-row">
              <TarihGirdi
                etiket="Tarih"
                deger={seciliTarih}
                degistir={setSeciliTarih}
                className="flex-1"
              />
              <ParaGirdi etiket="Fiyat" deger={fiyat} degistir={setFiyat} className="flex-1" />
            </div>

            <div>
              <Buton>Kaydet</Buton>
            </div>
          </div>
        </ListeGrup>
      </div>
    </Sayfa>
  );
}
