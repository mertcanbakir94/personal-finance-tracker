"use client";

import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Secme, type SecmeSecenegi } from "@/components/ui/secme";
import { Sheet } from "@/components/ui/sheet";
import { BANKALAR, bankaAdi } from "@/config/bankalar";
import { krediKartiOlustur } from "@/features/hesaplar/actions";
import { bugunIso } from "@/lib/bicimle";
import { paraKurusa } from "@/lib/para-girisi";
import { ayGunSayisi, gunEkle, isoYap } from "@/lib/takvim";

/** Add credit card: bank, card details, statement. */

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

const GUNLER: readonly SecmeSecenegi[] = Array.from({ length: 31 }, (_, i) => ({
  deger: String(i + 1),
  etiket: String(i + 1),
}));

const SON_ODEME_ARALIGI = 10;

function varsayilanSonOdeme(kesim: string): string {
  const [yil = 2000, ay = 1] = bugunIso().split("-").map(Number);
  const kesimGunu = Math.min(Number(kesim), ayGunSayisi(yil, ay));
  return String(Number(gunEkle(isoYap(yil, ay, kesimGunu), SON_ODEME_ARALIGI).slice(8)));
}

export function KrediKartiEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [aktif, setAktif] = useState(1);
  const [banka, setBanka] = useState<string | null>(null);
  const [kartAdi, setKartAdi] = useState("");
  const [limit, setLimit] = useState("");
  const [kartOnaylandi, setKartOnaylandi] = useState(false);
  const [kesimGunu, setKesimGunu] = useState("1");
  const [sonOdemeGunu, setSonOdemeGunu] = useState(varsayilanSonOdeme("1"));
  const [sonKullanma, setSonKullanma] = useState("");
  const [not, setNot] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const bankaSec = (b: string) => {
    setBanka(b);
    if (kartAdi.trim() === "") setKartAdi(bankaAdi(b));
    setAktif(2);
  };

  const kesimSec = (g: string) => {
    setKesimGunu(g);
    setSonOdemeGunu(varsayilanSonOdeme(g));
  };

  const kartOnayla = () => {
    setKartOnaylandi(true);
    setAktif(3);
  };

  const kartHazir = kartAdi.trim() !== "" && limit.trim() !== "";
  const hazir = banka !== null && kartHazir;

  const kaydet = async () => {
    if (!hazir || banka === null) return;

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await krediKartiOlustur({
      kurumAnahtari: banka,
      ad: kartAdi,
      limitKurus: (paraKurusa(limit) ?? 0n).toString(),
      kesimGunu: Number(kesimGunu),
      sonOdemeGunu: Number(sonOdemeGunu),
      sonKullanma,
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
    <Sheet acik={acik} kapat={kapat} baslik="Kredi kartı ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Banka"
          ozet={banka ? bankaAdi(banka) : null}
          acik={aktif === 1}
          ac={() => setAktif(1)}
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
            baslik="Kart bilgileri"
            ozet={kartOnaylandi && kartHazir ? kartAdi : null}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <div className="flex flex-col gap-4">
              <Girdi
                etiket="Kart adı"
                placeholder="Bonus"
                value={kartAdi}
                onChange={(o) => setKartAdi(o.target.value)}
                autoComplete="off"
                autoFocus
              />

              <div className="flex gap-3">
                <ParaGirdi etiket="Limit" deger={limit} degistir={setLimit} className="flex-1" />
                <Girdi
                  etiket="Son kullanma"
                  type="month"
                  className="flex-1"
                  value={sonKullanma}
                  onChange={(o) => setSonKullanma(o.target.value)}
                />
              </div>

              <Buton
                gorunum="renkli"
                className="self-start"
                disabled={!kartHazir}
                onClick={kartOnayla}
              >
                Devam
              </Buton>
            </div>
          </Adim>
        )}

        {kartOnaylandi && (
          <Adim
            no={3}
            baslik="Ekstre"
            ozet={`Kesim ${kesimGunu} · ödeme ${sonOdemeGunu}`}
            acik={aktif === 3}
            ac={() => setAktif(3)}
          >
            <div className="flex flex-col gap-4">
              <div className="flex gap-3">
                <Secme
                  etiket="Kesim günü"
                  secenekler={GUNLER}
                  deger={kesimGunu}
                  degistir={kesimSec}
                  className="flex-1"
                />
                <Secme
                  etiket="Son ödeme günü"
                  secenekler={GUNLER}
                  deger={sonOdemeGunu}
                  degistir={setSonOdemeGunu}
                  className="flex-1"
                />
              </div>

              <p className="text-footnote text-[var(--label-2)]">
                Son ödeme genelde kesim gününden 10 gün sonra. Kartının ekstresinde yazıyor.
              </p>

              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Örneğin: yalnızca market alışverişinde kullanılıyor."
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
          {kaydediliyor ? "Kaydediliyor…" : "Kartı ekle"}
        </Buton>
      </div>
    </Sheet>
  );
}
