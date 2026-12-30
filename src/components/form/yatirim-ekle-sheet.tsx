"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { CipGrup, SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { SembolArama } from "@/components/form/sembol-arama";
import { YatirimHesapSecici } from "@/components/form/yatirim-hesap-secici";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { ALTIN_YERLERI, BANKALAR, bankaAdi } from "@/config/bankalar";
import {
  ANA_URUNLER,
  type AnaUrun,
  altUrunler,
  anaUrunTanimi,
  FIYAT_ETIKETI,
  ISLEM_SECENEKLERI,
  MIKTAR_ETIKETI,
  URUN_NOTU,
} from "@/config/yatirim-taksonomi";
import type { KatalogSinifi } from "@/features/enstrumanlar/katalog-ara";
import { yatirimKaydet } from "@/features/yatirimlar/actions";
import { EN_UZUN_NOT } from "@/features/yatirimlar/tipler";
import { bugunIso } from "@/lib/bicimle";
import { FON_ONDALIK, KUR_ONDALIK, paraMikroya } from "@/lib/para-girisi";

/** Add investment: product, sub-product, details. */

const ANA_URUN_SECENEKLERI: readonly SecimSecenegi<AnaUrun>[] = ANA_URUNLER.map((u) => ({
  deger: u.anahtar,
  etiket: u.ad,
  aciklama: u.aciklama,
  ikon: u.ikon,
}));

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

const ALTIN_YERI_SECENEKLERI: readonly SecimSecenegi<string>[] = ALTIN_YERLERI.map((y) => ({
  deger: y.anahtar,
  etiket: y.ad,
}));

const KATALOG_SINIFI: Partial<Record<AnaUrun, KatalogSinifi>> = {
  hisse: "bist_hisse",
  fon: "tefas_fon",
};

export interface SabitEnstruman {
  ana: AnaUrun;
  sembol: string;
  ad: string;
}

export function YatirimEkleSheet({
  acik,
  kapat,
  sabit,
}: {
  acik: boolean;
  kapat: () => void;
  sabit?: SabitEnstruman;
}) {
  const router = useRouter();
  const bildir = useBildirim();
  const [aktif, setAktif] = useState(sabit ? 3 : 1);
  const [ana, setAna] = useState<AnaUrun | null>(sabit?.ana ?? null);
  const [alt, setAlt] = useState<string | null>(sabit?.sembol ?? null);
  const [altAdi, setAltAdi] = useState<string | null>(sabit?.ad ?? null);
  const [islem, setIslem] = useState("alis");
  const [islemTarihi, setIslemTarihi] = useState(bugunIso);
  const [vadeBaslangici, setVadeBaslangici] = useState(bugunIso);
  const [vadeBitisi, setVadeBitisi] = useState("");
  const [altinYeri, setAltinYeri] = useState<string | null>(null);
  const [anapara, setAnapara] = useState("");
  const [temettuTutari, setTemettuTutari] = useState("");
  const [fiyat, setFiyat] = useState("");
  const [miktar, setMiktar] = useState("");
  const [hesapId, setHesapId] = useState<string | null>(null);
  const [not, setNot] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [kayitHatasi, setKayitHatasi] = useState<string | null>(null);

  const tanim = ana ? anaUrunTanimi(ana) : null;

  const anaSec = (u: AnaUrun) => {
    setAna(u);
    setAlt(null);
    setAltAdi(null);
    setIslem("alis");
    setAltinYeri(null);
    setAktif(2);
  };

  const altSec = (anahtar: string, ad: string) => {
    setAlt(anahtar);
    setAltAdi(ad);
    setAktif(3);
  };

  const gecmisTarih = islemTarihi < bugunIso();
  const katalogSinifi = ana === null ? undefined : KATALOG_SINIFI[ana];
  const temettu = islem === "temettu";
  const tutarDolu = temettu ? temettuTutari.trim() !== "" : fiyat.trim() !== "";
  const miktarDolu = temettu || miktar.trim() !== "";
  const hazir =
    katalogSinifi !== undefined && alt !== null && hesapId !== null && tutarDolu && miktarDolu;

  const kaydet = async () => {
    if (ana === null || katalogSinifi === undefined || alt === null || hesapId === null) return;

    const mikro = paraMikroya(temettu ? temettuTutari : fiyat);
    if (mikro === null || mikro <= 0n) {
      setKayitHatasi(temettu ? "Temettü tutarı geçersiz." : "Birim fiyat geçersiz.");
      return;
    }

    setKaydediliyor(true);
    setKayitHatasi(null);
    const sonuc = await yatirimKaydet({
      hesapId,
      sembol: alt,
      sinif: katalogSinifi,
      islem: temettu ? "temettu" : islem === "satis" ? "satis" : "alis",
      tarih: islemTarihi,
      miktarMetni: miktar,
      mikroMetni: mikro.toString(),
      notMetni: not,
    });
    setKaydediliyor(false);

    if (sonuc.hata !== undefined) {
      setKayitHatasi(sonuc.hata);
      return;
    }
    kapat();

    bildir({
      ton: "basari",
      baslik: temettu
        ? "Temettü kaydedildi"
        : islem === "satis"
          ? "Satış kaydedildi"
          : "Yatırım eklendi",
      aciklama: temettu ? (altAdi ?? alt) : `${alt} · ${miktar} ${MIKTAR_ETIKETI[ana]}`,
    });
    if (sabit) router.refresh();
    else router.push("/portfoy");
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik={sabit ? `${sabit.sembol} · lot ekle` : "Yatırım ekle"}>
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Ne aldın?"
          ozet={tanim?.ad}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          kilitli={sabit !== undefined}
        >
          <SecimListesi
            secenekler={ANA_URUN_SECENEKLERI}
            deger={ana}
            degistir={anaSec}
            etiket="Yatırım ürünü"
          />
        </Adim>

        {ana && tanim && (
          <Adim
            no={2}
            baslik={tanim.altBaslik}
            ozet={altAdi}
            acik={aktif === 2}
            ac={() => setAktif(2)}
            not={URUN_NOTU[ana]}
            kilitli={sabit !== undefined}
          >
            {tanim.altSecim === "liste" && (
              <CipGrup
                secenekler={altUrunler(ana).map((a) => ({ deger: a.anahtar, etiket: a.ad }))}
                deger={alt}
                degistir={(anahtar) => {
                  const bulunan = altUrunler(ana).find((a) => a.anahtar === anahtar);
                  altSec(anahtar, bulunan?.ad ?? anahtar);
                }}
                etiket={tanim.altBaslik}
              />
            )}

            {tanim.altSecim === "banka" && (
              <SecimListesi
                secenekler={BANKA_SECENEKLERI}
                deger={alt}
                degistir={(b) => altSec(b, bankaAdi(b))}
                etiket="Banka"
              />
            )}

            {tanim.altSecim === "arama" && KATALOG_SINIFI[ana] !== undefined && (
              <SembolArama
                key={ana}
                sinifi={KATALOG_SINIFI[ana]}
                etiket={ana === "hisse" ? "Sembol" : "Fon kodu"}
                placeholder={ana === "hisse" ? "THYAO, Türk Hava…" : "TP2, Ak Portföy…"}
                sec={altSec}
              />
            )}
          </Adim>
        )}

        {ana && alt && (
          <Adim no={3} baslik="Detaylar" acik={aktif === 3} ac={() => setAktif(3)}>
            <div className="flex flex-col gap-4">
              {ISLEM_SECENEKLERI[ana].length > 0 && (
                <CipGrup
                  secenekler={ISLEM_SECENEKLERI[ana].map((s) => ({
                    deger: s.deger,
                    etiket: s.etiket,
                  }))}
                  deger={islem}
                  degistir={setIslem}
                  etiket="İşlem"
                />
              )}

              {ana === "vadeli" && (
                <>
                  <div className="flex gap-3">
                    <ParaGirdi
                      etiket="Anapara"
                      deger={anapara}
                      degistir={setAnapara}
                      className="flex-1"
                      autoFocus
                    />
                    <Girdi
                      etiket="Faiz oranı (%)"
                      inputMode="decimal"
                      placeholder="0,00"
                      className="flex-1"
                      autoComplete="off"
                    />
                  </div>
                  <div className="flex flex-col gap-3">
                    <TarihGirdi
                      etiket="Vade başlangıcı"
                      deger={vadeBaslangici}
                      degistir={setVadeBaslangici}
                      className="flex-1"
                    />
                    <TarihGirdi
                      etiket="Vade bitişi"
                      deger={vadeBitisi}
                      degistir={setVadeBitisi}
                      className="flex-1"
                    />
                  </div>
                </>
              )}

              {ana !== "vadeli" && temettu && (
                <div className="flex flex-col gap-3">
                  <ParaGirdi
                    etiket="Temettü tutarı"
                    deger={temettuTutari}
                    degistir={setTemettuTutari}
                    className="flex-1"
                    autoFocus
                  />
                  <TarihGirdi
                    etiket="Tarih"
                    deger={islemTarihi}
                    degistir={setIslemTarihi}
                    enGec={bugunIso()}
                    className="flex-1"
                  />
                </div>
              )}

              {ana !== "vadeli" && !temettu && (
                <>
                  <div className="flex gap-3">
                    <Girdi
                      etiket={MIKTAR_ETIKETI[ana]}
                      inputMode="decimal"
                      placeholder="0"
                      className="flex-1"
                      value={miktar}
                      onChange={(o) => setMiktar(o.target.value)}
                      autoComplete="off"
                      autoFocus
                    />
                    <ParaGirdi
                      etiket={FIYAT_ETIKETI[ana]}
                      deger={fiyat}
                      degistir={setFiyat}
                      ondalik={
                        ana === "doviz" ? KUR_ONDALIK : ana === "fon" ? FON_ONDALIK : undefined
                      }
                      className="flex-1"
                    />
                  </div>

                  <div className="flex flex-col gap-3">
                    <TarihGirdi
                      etiket="Tarih"
                      deger={islemTarihi}
                      degistir={setIslemTarihi}
                      enGec={bugunIso()}
                      className="flex-1"
                    />
                    {ana === "doviz" && (
                      <Girdi
                        etiket="Kurum"
                        placeholder="Garanti BBVA"
                        className="flex-1"
                        autoComplete="off"
                      />
                    )}
                  </div>
                </>
              )}

              {ana !== "vadeli" && katalogSinifi !== undefined && (
                <YatirimHesapSecici sinif={katalogSinifi} deger={hesapId} degistir={setHesapId} />
              )}

              {ana === "altin" && (
                <div>
                  <p className="mb-2 text-subhead font-[590]">Nerede duruyor</p>
                  <CipGrup
                    secenekler={ALTIN_YERI_SECENEKLERI}
                    deger={altinYeri}
                    degistir={setAltinYeri}
                    etiket="Altının yeri"
                  />
                </div>
              )}

              {gecmisTarih && (
                <div className="flex gap-3 rounded-ios-md bg-[color-mix(in_srgb,var(--orange)_12%,transparent)] p-3">
                  <Ikon
                    ad="triangle-warning"
                    boy={18}
                    className="mt-0.5 shrink-0 text-[var(--orange-metin)]"
                  />
                  <p className="text-footnote text-[var(--label)]">
                    <span className="font-[590] text-[var(--orange-metin)]">
                      Geçmiş tarihli işlem.
                    </span>{" "}
                    O günün kuru ve gram altın fiyatı yoksa değer hesaplanamaz — 1:1 varsayılmaz.
                    Eksik günler Ayarlar → Fiyatlar'da listelenir, elle girebilirsin.
                  </p>
                </div>
              )}

              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Örneğin: düğün takısı, satılmayacak."
                autoComplete="off"
                value={not}
                onChange={(o) => setNot(o.target.value)}
                maxLength={EN_UZUN_NOT}
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="pt-4">
        {kayitHatasi !== null && (
          <p className="mb-3 text-footnote text-[var(--red-metin)]">{kayitHatasi}</p>
        )}
        <Buton boy="lg" className="w-full" disabled={!hazir || kaydediliyor} onClick={kaydet}>
          {kaydediliyor ? "Kaydediliyor…" : "Yatırımı kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
