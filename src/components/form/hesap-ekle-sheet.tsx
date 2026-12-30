"use client";

import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { BANKALAR, bankaAdi } from "@/config/bankalar";
import { hesapOlustur } from "@/features/hesaplar/actions";
import { paraKurusa } from "@/lib/para-girisi";

/** Add account: bank, then details. */

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

export function HesapEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [aktif, setAktif] = useState(1);
  const [banka, setBanka] = useState<string | null>(null);
  const [ad, setAd] = useState("");
  const [nakit, setNakit] = useState("");
  const [not, setNot] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const [adElle, setAdElle] = useState(false);

  const bankaSec = (b: string) => {
    setBanka(b);
    if (!adElle) setAd(`${bankaAdi(b)} vadesiz`);
    setAktif(2);
  };

  const adDegistir = (yeni: string) => {
    setAd(yeni);
    setAdElle(yeni.trim() !== "");
  };

  const hazir = banka !== null && ad.trim() !== "";

  const kaydet = async () => {
    if (!hazir || banka === null) return;

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await hesapOlustur({
      kurumAnahtari: banka,
      ad,
      nakitKurus: (paraKurusa(nakit) ?? 0n).toString(),
      not,
    });

    setKaydediliyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapat();
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Hesap ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Hangi banka"
          ozet={banka ? bankaAdi(banka) : null}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          not="Hesap yalnızca ₺ tutar. Döviz ve altın Yatırım'a girer."
        >
          <SecimListesi
            secenekler={BANKA_SECENEKLERI}
            deger={banka}
            degistir={bankaSec}
            etiket="Banka"
          />
        </Adim>

        {banka && (
          <Adim
            no={2}
            baslik="Detaylar"
            ozet={ad.trim() === "" ? null : ad}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <div className="flex flex-col gap-4">
              <Girdi
                etiket="Hesap adı"
                placeholder="Garanti vadesiz"
                value={ad}
                onChange={(o) => adDegistir(o.target.value)}
                autoComplete="off"
              />

              <ParaGirdi etiket="Hesaptaki nakit" deger={nakit} degistir={setNakit} />

              <p className="text-footnote text-[var(--label-2)]">
                Şu anda o hesapta duran tutar. Bugüne kaydedilir; sonra değişirse Cüzdan'daki "Nakit
                ekle" ile güncellersin.
              </p>

              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Örneğin: maaş bu hesaba yatıyor."
                autoComplete="off"
                value={not}
                onChange={(o) => setNot(o.target.value)}
              />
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
          {kaydediliyor ? "Kaydediliyor…" : "Hesabı ekle"}
        </Buton>
      </div>
    </Sheet>
  );
}
