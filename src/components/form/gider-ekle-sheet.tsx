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
import { bankaAdi } from "@/config/bankalar";
import { HESAP_TIPI_IKONU } from "@/config/taksonomi";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { bugunIso, tl } from "@/lib/bicimle";
import { cuzdanlar, type Hesap, kategoriler, krediKartlari } from "@/lib/ornek-veri";

/**
 * Gider ekle — üç adım: **harcama türü → nasıl ödedin → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.2.
 *
 * 🔴 "NEREDEN ÇIKTI" YERİNE "NASIL ÖDEDİN", İKİ SEÇENEK: nakit ve kredi kartı.
 *
 * Eski form tüm hesapları listeliyordu — fiziksel altın ve hisse portföyü
 * dâhil. Kullanıcı market alışverişini "hisse portföyünden" ödeyemez; o liste
 * imkânsız kayıtlara açık kapıydı. Üstelik kullanıcı hesap değil **ödeme
 * yöntemi** düşünüyor: "kartla mı verdim, nakit mi?"
 *
 * İki seçimin sonucu farklı ve kullanıcıya yazılı olarak söyleniyor:
 *   nakit       → cüzdan bakiyesinden düşer
 *   kredi kartı → ekstreye eklenir, cüzdana dokunulmaz
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de nakit `islemler` + cüzdan snapshot'ı, kart ise
 * `islemler` + kartın ekstre dönemi (kesim gününe göre) olarak yazılacak.
 */

type KaynakTipi = "nakit" | "kredi_karti";

const KAYNAK_TIPLERI: readonly SecimSecenegi<KaynakTipi>[] = [
  { deger: "nakit", etiket: "Nakit", ikon: "wallet" },
  { deger: "kredi_karti", etiket: "Kredi kartı", ikon: "credit-card" },
];

const KAYNAK_SONUCU: Record<KaynakTipi, string> = {
  /* "Cüzdan" → "hesap" (11 Ağu 2026): cüzdan artık tek bir hesabın değil,
     hesapların TOPLAM nakdinin adı. Eski cümle "toplamdan mı düşüyor" diye
     okunurdu; oysa düşen, seçilen hesabın bakiyesi. */
  nakit: "Seçtiğin hesabın bakiyesinden düşülür.",
  kredi_karti: "Ekstreye eklenir, hesap bakiyen değişmez.",
};

const GIDER_TURLERI: readonly SecimSecenegi<string>[] = kategoriler
  .filter((k) => k.tip === "gider")
  .map((k) => ({ deger: k.id, etiket: k.ad }));

/*
 * 🔴 Kaynak listeleri MODÜL seviyesinde hesaplanamıyor: kullanıcıya göre
 * değişiyorlar (`lib/ornek-veri-kapisi.ts`). Sabit olarak dururken alt
 * kullanıcıya yöneticinin cüzdanları ve kredi kartları seçenek olarak
 * sunuluyordu. Fonksiyona dönüştüler; bileşen kendi listesini kuruyor.
 */
const cuzdanSecenekleriUret = (liste: typeof cuzdanlar): readonly SecimSecenegi<string>[] =>
  liste.map((c) => ({
    deger: c.id,
    etiket: c.ad,
    aciklama: c.kurum,
    ikon: HESAP_TIPI_IKONU[c.tip],
    sagMetin: tl(c.bakiye),
  }));

const kartSecenekleriUret = (liste: typeof krediKartlari): readonly SecimSecenegi<string>[] =>
  liste.map((k) => ({
    deger: k.id,
    etiket: k.ad,
    aciklama: `${bankaAdi(k.banka)} · ekstre ayın ${k.kesimGunu}'i`,
    ikon: "credit-card",
    sagMetin: tl(k.guncelBorc),
  }));

/**
 * Gerçek kartların seçenekleri.
 *
 * ⚠️ Açıklamada EKSTRE KESİM GÜNÜ YOK, örnek veri yolundakinin aksine. O gün
 * `kredi_karti_detay` tablosunda duruyor ve `HesapKaydi` onu taşımıyor. Akla
 * yatkın bir gün uydurmak burada özellikle tehlikeli: kesim günü hangi
 * harcamanın hangi ekstreye gireceğini belirliyor, yanlışı sessizce yanlış
 * ekstre üretirdi. Detay sorgusu geldiğinde satır buraya girer.
 */
const gercekKartSecenekleri = (liste: readonly Hesap[]): readonly SecimSecenegi<string>[] =>
  liste.map((h) => ({
    deger: h.id,
    etiket: h.ad,
    aciklama: h.kurum,
    ikon: "credit-card",
    sagMetin: tl(h.bakiye),
  }));

/** Kira ve faturanın en sık düştüğü gün. */
const VARSAYILAN_TEKRAR_GUNU = "5";

export function GiderEkleSheet({
  acik,
  kapat,
  kartEkle,
  cuzdanEkle,
}: {
  acik: boolean;
  kapat: () => void;
  /** Hiç kart yokken kullanıcıyı kart ekleme akışına götürür */
  kartEkle: () => void;
  /** Hiç cüzdan yokken kullanıcıyı cüzdan ekleme akışına götürür */
  cuzdanEkle: () => void;
}) {
  /*
   * 🔴 ÖNCE GERÇEK HESAPLAR, sonra örnek veri. Bunlar olmadan gerçek cüzdanı ya
   * da kartı olan kullanıcı bu adımda "tanımlı değil" görüyordu: listeler yalnız
   * örnek veriden besleniyordu ve o kapı tam da hesabı olduğu için kapanıyordu
   * (`lib/ornek-veri-kapisi.ts`).
   *
   * Örnek veri yine yalnızca yöneticiye ve yalnızca hiç gerçek hesap yokken.
   */
  const ornekVeri = useOrnekVeri();
  const gercekHesaplar = useGercekHesaplar();
  const gercekCuzdanlar = gercekHesaplar.filter((k) => k.grup === "cuzdan").map(kayittanHesap);
  const gercekKartlar = gercekHesaplar.filter((k) => k.tip === "kredi_karti").map(kayittanHesap);

  const gorunenCuzdanlar =
    gercekCuzdanlar.length > 0 ? gercekCuzdanlar : ornekVeri ? cuzdanlar : [];
  const cuzdanSecenekleri = cuzdanSecenekleriUret(gorunenCuzdanlar);

  /* Kartların iki ayrı üreticisi var: gerçek kartta ekstre kesim günü
     bulunmuyor (yukarıdaki nota bakınız). */
  const kartSecenekleri =
    gercekKartlar.length > 0
      ? gercekKartSecenekleri(gercekKartlar)
      : kartSecenekleriUret(ornekVeri ? krediKartlari : []);

  /* Boş durum dallarının koşulu: gerçek ya da örnek, hiç kart var mı. */
  const kartSayisi = kartSecenekleri.length;

  const [aktif, setAktif] = useState(1);
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [kaynakTipi, setKaynakTipi] = useState<KaynakTipi | null>(null);
  const [kaynakId, setKaynakId] = useState<string | null>(null);
  const [tutar, setTutar] = useState("");
  /* Kontrollü: `TarihGirdi` bir `<button>` + panel, DOM'da okunacak bir
     `value` yok — tarih React state'inde yaşamak zorunda. */
  const [tarih, setTarih] = useState(bugunIso);
  const [tekrarAcik, setTekrarAcik] = useState(false);
  const [tekrarGunu, setTekrarGunu] = useState(VARSAYILAN_TEKRAR_GUNU);

  const kategori = kategoriler.find((k) => k.id === kategoriId);
  /* Kart adı seçenek listesinden okunuyor: gerçek ve örnek kartlar iki ayrı
     üreticiden geçiyor, ortak noktaları bu liste. */
  const kaynakAdi =
    kaynakTipi === "nakit"
      ? gorunenCuzdanlar.find((c) => c.id === kaynakId)?.ad
      : kartSecenekleri.find((o) => o.deger === kaynakId)?.etiket;

  const kategoriSec = (id: string) => {
    setKategoriId(id);
    /* Kira, fatura ve abonelik doğaları gereği aylık (ornek-veri › tekrarlayanOnerilir) */
    setTekrarAcik(kategoriler.find((k) => k.id === id)?.tekrarlayanOnerilir ?? false);
    setAktif(2);
  };

  /* Kaynak tipi değişince seçili kaynak geçersiz: cüzdan kimliği kart
     listesinde yok. Sıfırlanmazsa "nakit + Bonus kartı" gibi bir kayıt kalır. */
  const kaynakTipiSec = (tip: KaynakTipi) => {
    setKaynakTipi(tip);
    setKaynakId(null);
  };

  const kaynakSec = (id: string) => {
    setKaynakId(id);
    setAktif(3);
  };

  const hazir = kategoriId !== null && kaynakId !== null && tutar.trim() !== "";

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

              {/* Sonuç cümlesi seçimle birlikte beliriyor: kullanıcı kaydetmeden
                  önce ne olacağını biliyor, sürprizle karşılaşmıyor. */}
              {kaynakTipi && (
                <p className="text-footnote text-[var(--label-2)]">{KAYNAK_SONUCU[kaynakTipi]}</p>
              )}

              {kaynakTipi === "nakit" &&
                (gorunenCuzdanlar.length === 0 ? (
                  /* Kart dalındaki desenin aynısı: çıkmaz sokak bırakma,
                     eksik olanı ekleme yolunu göster. */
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
              {/* Etikette "(₺)" YOK — işaret artık alanın kendi sağında. */}
              <ParaGirdi etiket="Tutar" deger={tutar} degistir={setTutar} autoFocus />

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
                ipucu="İsteğe bağlı. Örneğin: Ağustos elektrik faturası."
                autoComplete="off"
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="pt-4">
        <Buton boy="lg" className="w-full" disabled={!hazir} onClick={kapat}>
          Gideri kaydet
        </Buton>
      </div>
    </Sheet>
  );
}
