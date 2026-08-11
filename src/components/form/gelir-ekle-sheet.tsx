"use client";

import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { CipGrup, SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Tekrar } from "@/components/form/tekrar";
import { useGercekHesaplar, useOrnekVeri } from "@/components/layout/kabuk";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { HESAP_TIPI_IKONU } from "@/config/taksonomi";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { bugunIso, tl } from "@/lib/bicimle";
import { cuzdanlar, kategoriler } from "@/lib/ornek-veri";

/**
 * Gelir ekle — üç adım: **tür → hangi hesap → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.1.
 *
 * ⚠️ Adım 2'nin başlığı 11 Ağu 2026'da "Hangi cüzdana girdi"den "Hangi hesaba
 * girdi"ye döndü. Sebep kelimenin anlam değiştirmesi: "cüzdan" artık tek bir
 * hesap değil, hesapların TOPLAM nakdi (`/cuzdan` sayfası). Eski başlık
 * kullanıcıya "toplamı mı seçiyorum" dedirtirdi. Süzgeç `grup === "cuzdan"`
 * olarak kalıyor — şema enum'ı değişmedi, yalnızca kullanıcıya verilen ad.
 *
 * 🔴 LİSTEDE TEMETTÜ VE FAİZ YOK. İkisi de bir pozisyonun getirisi; gelir
 * olarak da yazılsalardı aynı para iki kez sayılırdı — bir kez akışta, bir kez
 * varlığın değerlemesinde. Kullanıcıyı boşlukta bırakmamak için adımın altında
 * nereye girecekleri yazıyor. Bu bir hata mesajı değil, modeli öğreten bir cümle.
 *
 * 🔴 "NEREYE GİRDİ" YERİNE "HANGİ CÜZDANA GİRDİ". Eski form tüm hesapları
 * listeliyordu; içinde fiziksel altın ve hisse portföyü de vardı. "Maaşım hisse
 * portföyüme girdi" anlamsız bir cümle. Gelir cüzdana girer, başka yere değil.
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de `islemler`e satır, tekrarlayan işaretliyse
 * `tekrarlayan_kayitlar`a kural yazılacak.
 */

const GELIR_TURLERI: readonly SecimSecenegi<string>[] = kategoriler
  .filter((k) => k.tip === "gelir")
  .map((k) => ({ deger: k.id, etiket: k.ad }));

/** Maaş günü olarak en sık girilen değer; kullanıcı değiştirebilir. */
const VARSAYILAN_TEKRAR_GUNU = "15";

export function GelirEkleSheet({
  acik,
  kapat,
  cuzdanEkle,
}: {
  acik: boolean;
  kapat: () => void;
  /** Hiç cüzdan yokken kullanıcıyı cüzdan ekleme akışına götürür */
  cuzdanEkle: () => void;
}) {
  /*
   * 🔴 Cüzdan listesi MODÜL seviyesinde hesaplanamıyor: kullanıcıya göre
   * değişiyor. Sabit olarak durduğunda alt kullanıcıya yöneticinin cüzdanları
   * seçenek olarak sunuluyordu.
   *
   * 🔴 ÖNCE GERÇEK CÜZDANLAR. Bunlar olmadan gerçek cüzdanı olan kullanıcı bu
   * adımda "Cüzdan tanımlı değil" görüyordu: liste yalnız örnek veriden
   * besleniyordu ve o kapı tam da hesabı olduğu için kapanıyordu
   * (`lib/ornek-veri-kapisi.ts`).
   *
   * Yalnızca `cuzdan` grubu: gelir cüzdana girer, hisse portföyüne değil
   * (yukarıdaki karar).
   */
  const ornekVeri = useOrnekVeri();
  const gercekCuzdanlar = useGercekHesaplar()
    .filter((k) => k.grup === "cuzdan")
    .map(kayittanHesap);
  const gorunenCuzdanlar =
    gercekCuzdanlar.length > 0 ? gercekCuzdanlar : ornekVeri ? cuzdanlar : [];
  const cuzdanSecenekleri: readonly SecimSecenegi<string>[] = gorunenCuzdanlar.map((c) => ({
    deger: c.id,
    etiket: c.ad,
    aciklama: c.kurum,
    ikon: HESAP_TIPI_IKONU[c.tip],
    sagMetin: tl(c.bakiye),
  }));

  const [aktif, setAktif] = useState(1);
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [cuzdanId, setCuzdanId] = useState<string | null>(null);
  const [tutar, setTutar] = useState("");
  /* Kontrollü: `TarihGirdi` bir `<button>` + panel, DOM'da okunacak bir
     `value` yok — tarih React state'inde yaşamak zorunda. */
  const [tarih, setTarih] = useState(bugunIso);
  const [tekrarAcik, setTekrarAcik] = useState(false);
  const [tekrarGunu, setTekrarGunu] = useState(VARSAYILAN_TEKRAR_GUNU);

  const kategori = kategoriler.find((k) => k.id === kategoriId);
  const cuzdan = gorunenCuzdanlar.find((c) => c.id === cuzdanId);
  /* Tek cüzdan varsa 2. adımın soracak bir şeyi yok — sormadan geçiyoruz. */
  const tekCuzdan = gorunenCuzdanlar.length === 1 ? gorunenCuzdanlar[0] : undefined;

  const kategoriSec = (id: string) => {
    setKategoriId(id);
    /* Maaş ve kira geliri doğaları gereği aylık: anahtarı her seferinde
       kullanıcıya açtırmak gereksiz bir dokunuş (ornek-veri › tekrarlayanOnerilir). */
    setTekrarAcik(kategoriler.find((k) => k.id === id)?.tekrarlayanOnerilir ?? false);
    if (tekCuzdan) {
      setCuzdanId(tekCuzdan.id);
      setAktif(3);
      return;
    }
    setAktif(2);
  };

  const hazir = kategoriId !== null && cuzdanId !== null && tutar.trim() !== "";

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
              /* 🔴 Metin tek başına ÇIKMAZ SOKAK: kullanıcıya eksik olanı
                 söylüyor ama düzeltme yolunu vermiyordu. Kredi kartı dalındaki
                 desenin aynısı (`gider-ekle-sheet.tsx`) — eksik olanı ekleme
                 akışına götüren bir buton. Sheet kapanıp cüzdan akışı açılıyor;
                 seçilen gelir türü kayboluyor ama zaten cüzdan olmadan bu kayıt
                 tamamlanamıyordu. */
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
              {/* Adım açılınca klavye hazır gelsin: kademeli yapının eklediği
                  dokunuş burada geri kazanılıyor.
                  Etikette "(₺)" YOK — işaret artık alanın kendi sağında. */}
              <ParaGirdi etiket="Tutar" deger={tutar} degistir={setTutar} autoFocus />

              {/* Varsayılan bugün: en sık durum sıfır tıklamalı olsun */}
              <TarihGirdi etiket="Tarih" deger={tarih} degistir={setTarih} />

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
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      {/* Yapışkan değil: cam zeminin üstüne opak bant materyali bölüyordu */}
      <div className="pt-4">
        <Buton boy="lg" className="w-full" disabled={!hazir} onClick={kapat}>
          Geliri kaydet
        </Buton>
      </div>
    </Sheet>
  );
}
