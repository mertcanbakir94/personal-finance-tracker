"use client";

import { useEffect, useId, useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Ikon } from "@/components/ikon";
import { useGercekHesaplar, useOrnekVeri } from "@/components/layout/kabuk";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { bakiyeGuncelle } from "@/features/hesaplar/actions";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";
import { paraKurusa } from "@/lib/para-girisi";

/** Add cash: account, then current amount. */
export function NakitEkleSheet({
  acik,
  kapat,
  hesapEkle,
}: {
  acik: boolean;
  kapat: () => void;
  hesapEkle: () => void;
}) {
  const ornekVeri = useOrnekVeri();
  const gercekHesaplar = useGercekHesaplar()
    .filter((k) => k.grup === "cuzdan")
    .map(kayittanHesap);
  const gorunenHesaplar =
    gercekHesaplar.length > 0
      ? gercekHesaplar
      : ornekVeri
        ? hesaplar.filter((h) => h.grup === "cuzdan")
        : [];

  const tekHesap = gorunenHesaplar.length === 1 ? gorunenHesaplar[0] : undefined;

  const [hesapId, setHesapId] = useState<string | null>(tekHesap?.id ?? null);
  const [aktif, setAktif] = useState(tekHesap ? 2 : 1);
  const [tutar, setTutar] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const tutarId = useId();
  const tekHesapVar = tekHesap !== undefined;
  useEffect(() => {
    if (!acik || !tekHesapVar) return;
    const kare = requestAnimationFrame(() => document.getElementById(tutarId)?.focus());
    return () => cancelAnimationFrame(kare);
  }, [acik, tekHesapVar, tutarId]);

  const hesap = gorunenHesaplar.find((h) => h.id === hesapId);

  const hesapSecenekleri: readonly SecimSecenegi<string>[] = gorunenHesaplar.map((h) => ({
    deger: h.id,
    etiket: h.ad,
    aciklama: h.kurum,
    ikon: HESAP_TIPI_IKONU[h.tip],
    sagMetin: tl(h.bakiye),
  }));

  const hazir = hesapId !== null && tutar.trim() !== "";

  const kaydet = async () => {
    if (!hazir || hesapId === null) return;

    if (!gercekHesaplar.some((h) => h.id === hesapId)) {
      kapat();
      return;
    }

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await bakiyeGuncelle([
      { hesapId, kurusMetni: (paraKurusa(tutar) ?? 0n).toString() },
    ]).catch(() => ({ hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." }));

    setKaydediliyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapat();
  };

  if (gorunenHesaplar.length === 0) {
    return (
      <Sheet acik={acik} kapat={kapat} baslik="Nakit ekle" boy="yarim">
        <BosDurum
          ikon={<Ikon ad="bank" boy={40} />}
          baslik="Önce bir hesap gerekiyor"
          aciklama="Nakit bir hesabın içinde durur. Banka hesabını ekle, tutarını hemen ardından gir."
          eylem={
            <Buton onClick={hesapEkle}>
              <Ikon ad="plus" />
              Hesap ekle
            </Buton>
          }
        />
      </Sheet>
    );
  }

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Nakit ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Hangi hesap"
          ozet={hesap?.ad}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          not="Nakit bir hesabın içinde durur. Cüzdan'daki toplam bu hesapların nakdinden çıkar."
        >
          <SecimListesi
            secenekler={hesapSecenekleri}
            deger={hesapId}
            degistir={(id) => {
              setHesapId(id);
              setAktif(2);
            }}
            etiket="Hesap"
          />
        </Adim>

        {hesapId && (
          <Adim
            no={2}
            baslik="Güncel tutar"
            ozet={tutar.trim() === "" ? null : `${tutar} ₺`}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <div className="flex flex-col gap-3">
              <ParaGirdi
                id={tutarId}
                etiket="Hesaptaki nakit"
                deger={tutar}
                degistir={setTutar}
                autoFocus
              />

              {hesap && (
                <p className="num text-footnote text-[var(--label-2)]">
                  Şu an kayıtlı: {tl(hesap.bakiye)} · {tarih(hesap.sonSnapshot)}
                </p>
              )}

              <p className="text-footnote text-[var(--label-2)]">
                Eklediğin tutarı değil, hesapta şu anda duran toplamı yaz. Bugüne kaydedilir; geçmiş
                günlere dokunulmaz.
              </p>
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="pt-4">
        {hata !== null && (
          <p role="alert" className="mb-3 text-footnote text-[var(--red-metin)]">
            {hata}
          </p>
        )}

        <Buton boy="lg" className="w-full" disabled={!hazir || kaydediliyor} onClick={kaydet}>
          {kaydediliyor ? "Kaydediliyor…" : "Nakdi kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
