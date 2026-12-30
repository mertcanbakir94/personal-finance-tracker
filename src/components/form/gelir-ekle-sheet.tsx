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
import { kategoriler } from "@/lib/ornek-veri";
import { paraKurusa } from "@/lib/para-girisi";

/** Add income: type, account, details. */

const GELIR_TURLERI: readonly SecimSecenegi<string>[] = kategoriler
  .filter((k) => k.tip === "gelir")
  .map((k) => ({ deger: k.id, etiket: k.ad }));

const VARSAYILAN_TEKRAR_GUNU = "15";

export function GelirEkleSheet({
  acik,
  kapat,
  cuzdanEkle,
}: {
  acik: boolean;
  kapat: () => void;
  cuzdanEkle: () => void;
}) {
  const gorunenCuzdanlar = useGercekHesaplar()
    .filter((k) => k.grup === "cuzdan")
    .map(kayittanHesap);
  const cuzdanSecenekleri: readonly SecimSecenegi<string>[] = gorunenCuzdanlar.map((c) => ({
    deger: c.id,
    etiket: c.ad,
    aciklama: c.kurum,
    ikon: HESAP_TIPI_IKONU[c.tip],
    sagMetin: tl(c.bakiye),
  }));

  const bildir = useBildirim();
  const [aktif, setAktif] = useState(1);
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [cuzdanId, setCuzdanId] = useState<string | null>(null);
  const [tutar, setTutar] = useState("");
  const [tarih, setTarih] = useState(bugunIso);
  const [tekrarAcik, setTekrarAcik] = useState(false);
  const [tekrarGunu, setTekrarGunu] = useState(VARSAYILAN_TEKRAR_GUNU);
  const [not, setNot] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const kaydetKilidi = useRef(false);

  const kategori = kategoriler.find((k) => k.id === kategoriId);
  const cuzdan = gorunenCuzdanlar.find((c) => c.id === cuzdanId);
  const tekCuzdan = gorunenCuzdanlar.length === 1 ? gorunenCuzdanlar[0] : undefined;

  const kategoriSec = (id: string) => {
    setKategoriId(id);
    setTekrarAcik(kategoriler.find((k) => k.id === id)?.tekrarlayanOnerilir ?? false);
    if (tekCuzdan) {
      setCuzdanId(tekCuzdan.id);
      setAktif(3);
      return;
    }
    setAktif(2);
  };

  const hazir = kategoriId !== null && cuzdanId !== null && tutar.trim() !== "";

  const kaydet = async () => {
    if (kaydetKilidi.current) return;
    if (kategoriId === null || cuzdanId === null) return;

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
        tip: "gelir",
        kategoriId,
        hesapId: cuzdanId,
        kurusMetni: kurus.toString(),
        tarih,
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
      baslik: "Gelir kaydedildi",
      aciklama: `${kategori?.ad ?? "Gelir"} · ${tl(kurus)}`,
    });
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Gelir ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Gelir türü"
          ozet={kategori?.ad}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          not="Temettü ve faiz gelir değil, yatırım getirisidir — Yatırım'dan ekle."
        >
          <CipGrup
            secenekler={GELIR_TURLERI}
            deger={kategoriId}
            degistir={kategoriSec}
            etiket="Gelir türü"
          />
        </Adim>

        {kategoriId && (
          <Adim
            no={2}
            baslik="Hangi hesaba girdi"
            ozet={cuzdan?.ad}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            {gorunenCuzdanlar.length === 0 ? (
              <div className="flex flex-col items-start gap-2">
                <p className="text-footnote text-[var(--label-2)]">
                  Hesap tanımlı değil. Gelirin nereye gireceğini bilmek için önce bir hesap ekle.
                </p>
                <Buton gorunum="renkli" boy="sm" onClick={cuzdanEkle}>
                  Hesap ekle
                </Buton>
              </div>
            ) : (
              <SecimListesi
                secenekler={cuzdanSecenekleri}
                deger={cuzdanId}
                degistir={(id) => {
                  setCuzdanId(id);
                  setAktif(3);
                }}
                etiket="Hesap"
              />
            )}
          </Adim>
        )}

        {cuzdanId && (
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
                ipucu="İsteğe bağlı. Örneğin: Eylülde zam gelecek."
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
          {kaydediliyor ? "Kaydediliyor…" : "Geliri kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
