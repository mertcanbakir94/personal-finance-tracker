"use client";

import { useRef, useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { CipGrup, SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Tekrar } from "@/components/form/tekrar";
import { useBildirim } from "@/components/layout/bildirimler";
import { useGercekHesaplar } from "@/components/layout/kabuk";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { HESAP_TIPI_IKONU } from "@/config/taksonomi";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { islemKaydet } from "@/features/islemler/actions";
import { EN_UZUN_NOT } from "@/features/islemler/tipler";
import { bugunIso, tl } from "@/lib/bicimle";
import { type Hesap, kategoriler } from "@/lib/ornek-veri";
import { paraKurusa } from "@/lib/para-girisi";

/** Add expense: category, payment method, details. */

type KaynakTipi = "nakit" | "kredi_karti";

const KAYNAK_TIPLERI: readonly SecimSecenegi<KaynakTipi>[] = [
  { deger: "nakit", etiket: "Nakit", ikon: "wallet" },
  { deger: "kredi_karti", etiket: "Kredi kartı", ikon: "credit-card" },
];

const KAYNAK_SONUCU: Record<KaynakTipi, string> = {
  nakit: "Seçtiğin hesabın bakiyesinden düşülür.",
  kredi_karti: "Kartın borcuna eklenir, banka hesabın değişmez.",
};

const GIDER_TURLERI: readonly SecimSecenegi<string>[] = kategoriler
  .filter((k) => k.tip === "gider")
  .map((k) => ({ deger: k.id, etiket: k.ad }));

const cuzdanSecenekleriUret = (liste: readonly Hesap[]): readonly SecimSecenegi<string>[] =>
  liste.map((c) => ({
    deger: c.id,
    etiket: c.ad,
    aciklama: c.kurum,
    ikon: HESAP_TIPI_IKONU[c.tip],
    sagMetin: tl(c.bakiye),
  }));

const gercekKartSecenekleri = (liste: readonly Hesap[]): readonly SecimSecenegi<string>[] =>
  liste.map((h) => ({
    deger: h.id,
    etiket: h.ad,
    aciklama: h.kurum,
    ikon: "credit-card",
    sagMetin: tl(h.bakiye),
  }));

const VARSAYILAN_TEKRAR_GUNU = "5";

export function GiderEkleSheet({
  acik,
  kapat,
  kartEkle,
  cuzdanEkle,
}: {
  acik: boolean;
  kapat: () => void;
  kartEkle: () => void;
  cuzdanEkle: () => void;
}) {
  const gercekHesaplar = useGercekHesaplar();
  const gorunenCuzdanlar = gercekHesaplar.filter((k) => k.grup === "cuzdan").map(kayittanHesap);
  const gercekKartlar = gercekHesaplar.filter((k) => k.tip === "kredi_karti").map(kayittanHesap);

  const cuzdanSecenekleri = cuzdanSecenekleriUret(gorunenCuzdanlar);
  const kartSecenekleri = gercekKartSecenekleri(gercekKartlar);

  const kartSayisi = kartSecenekleri.length;

  const bildir = useBildirim();
  const [aktif, setAktif] = useState(1);
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [kaynakTipi, setKaynakTipi] = useState<KaynakTipi | null>(null);
  const [kaynakId, setKaynakId] = useState<string | null>(null);
  const [tutar, setTutar] = useState("");
  const [tarih, setTarih] = useState(bugunIso);
  const [tekrarAcik, setTekrarAcik] = useState(false);
  const [tekrarGunu, setTekrarGunu] = useState(VARSAYILAN_TEKRAR_GUNU);
  const [not, setNot] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const kaydetKilidi = useRef(false);

  const kategori = kategoriler.find((k) => k.id === kategoriId);
  const kaynakAdi =
    kaynakTipi === "nakit"
      ? gorunenCuzdanlar.find((c) => c.id === kaynakId)?.ad
      : kartSecenekleri.find((o) => o.deger === kaynakId)?.etiket;

  const kategoriSec = (id: string) => {
    setKategoriId(id);
    setTekrarAcik(kategoriler.find((k) => k.id === id)?.tekrarlayanOnerilir ?? false);
    setAktif(2);
  };

  const kaynakTipiSec = (tip: KaynakTipi) => {
    setKaynakTipi(tip);
    setKaynakId(null);
  };

  const kaynakSec = (id: string) => {
    setKaynakId(id);
    setAktif(3);
  };

  const hazir = kategoriId !== null && kaynakId !== null && tutar.trim() !== "";

  const kaydet = async () => {
    if (kaydetKilidi.current) return;
    if (kategoriId === null || kaynakId === null || kaynakTipi === null) return;

    const kurus = paraKurusa(tutar);
    if (kurus === null || kurus <= 0n) {
      setHata("Tutar geçerli değil.");
      return;
    }

    kaydetKilidi.current = true;
    setKaydediliyor(true);
    setHata(null);

    let sonuc: Awaited<ReturnType<typeof islemKaydet>>;
    try {
      sonuc = await islemKaydet({
        tip: "gider",
        kategoriId,
        hesapId: kaynakId,
        kurusMetni: kurus.toString(),
        tarih,
        odemeYontemi: kaynakTipi,
        tekrarGunu: tekrarAcik ? tekrarGunu : undefined,
        not: not.trim() === "" ? undefined : not,
      });
    } catch {
      sonuc = { hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." };
    } finally {
      kaydetKilidi.current = false;
      setKaydediliyor(false);
    }

    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }

    kapat();
    bildir({
      ton: "basari",
      baslik: "Gider kaydedildi",
      aciklama: `${kategori?.ad ?? "Gider"} · ${tl(kurus)}`,
    });
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Gider ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Harcama türü"
          ozet={kategori?.ad}
          acik={aktif === 1}
          ac={() => setAktif(1)}
        >
          <CipGrup
            secenekler={GIDER_TURLERI}
            deger={kategoriId}
            degistir={kategoriSec}
            etiket="Harcama türü"
          />
        </Adim>

        {kategoriId && (
          <Adim
            no={2}
            baslik="Nasıl ödedin"
            ozet={kaynakAdi}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <div className="flex flex-col gap-3">
              <CipGrup
                secenekler={KAYNAK_TIPLERI}
                deger={kaynakTipi}
                degistir={kaynakTipiSec}
                etiket="Ödeme kaynağı"
              />

              {kaynakTipi && (
                <p className="text-footnote text-[var(--label-2)]">{KAYNAK_SONUCU[kaynakTipi]}</p>
              )}

              {kaynakTipi === "nakit" &&
                (gorunenCuzdanlar.length === 0 ? (
                  <div className="flex flex-col items-start gap-2">
                    <p className="text-footnote text-[var(--label-2)]">
                      Hesap tanımlı değil. Nakit ödemenin nereden düşeceğini bilmek için önce bir
                      hesap ekle.
                    </p>
                    <Buton gorunum="renkli" boy="sm" onClick={cuzdanEkle}>
                      Hesap ekle
                    </Buton>
                  </div>
                ) : (
                  <SecimListesi
                    secenekler={cuzdanSecenekleri}
                    deger={kaynakId}
                    degistir={kaynakSec}
                    etiket="Hesap"
                  />
                ))}

              {kaynakTipi === "kredi_karti" &&
                (kartSayisi === 0 ? (
                  <div className="flex flex-col items-start gap-2">
                    <p className="text-footnote text-[var(--label-2)]">
                      Kart tanımlı değil. Önce kredi kartı ekle.
                    </p>
                    <Buton gorunum="renkli" boy="sm" onClick={kartEkle}>
                      Kredi kartı ekle
                    </Buton>
                  </div>
                ) : (
                  <SecimListesi
                    secenekler={kartSecenekleri}
                    deger={kaynakId}
                    degistir={kaynakSec}
                    etiket="Kredi kartı"
                  />
                ))}
            </div>
          </Adim>
        )}

        {kaynakId && (
          <Adim
            no={3}
            baslik="Detaylar"
            ozet={tutar.trim() === "" ? null : `${tutar} ₺`}
            acik={aktif === 3}
            ac={() => setAktif(3)}
          >
            <div className="flex flex-col gap-4">
              <ParaGirdi
                etiket="Tutar"
                deger={tutar}
                degistir={(v) => {
                  setTutar(v);
                  setHata(null);
                }}
                autoFocus
              />

              <TarihGirdi etiket="Tarih" deger={tarih} degistir={setTarih} enGec={bugunIso()} />

              <Tekrar
                acik={tekrarAcik}
                degistir={setTekrarAcik}
                gun={tekrarGunu}
                gunDegistir={setTekrarGunu}
              />

              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Örneğin: Ağustos elektrik faturası."
                autoComplete="off"
                maxLength={EN_UZUN_NOT}
                value={not}
                onChange={(o) => setNot(o.target.value)}
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="flex flex-col gap-2 pt-4">
        {hata !== null && <p className="text-footnote text-[var(--red-metin)]">{hata}</p>}
        <Buton
          boy="lg"
          className="w-full"
          disabled={!hazir || kaydediliyor}
          onClick={() => void kaydet()}
        >
          {kaydediliyor ? "Kaydediliyor…" : "Gideri kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
