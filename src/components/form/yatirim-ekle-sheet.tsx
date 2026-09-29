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

/**
 * Yatırım ekle — üç adım: **ne aldın → alt ürün → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.3.
 *
 * 🔴 İLK SORU "NE ALDIN", İŞLEM TİPİ DEĞİL.
 *
 * Eski form ilk satırda `ALIŞ · SATIŞ · TEMETTÜ · BEDELSİZ · BEDELLİ · SPLIT`
 * gösteriyordu. Son üçü BIST kurumsal aksiyonu: girişlerin ~%1'i, üstelik altın,
 * döviz ve vadeli mevduat için tamamen anlamsız. Kullanıcının kafasındaki soru
 * "ne aldım", muhasebe olayının adı değil. Kurumsal aksiyonların yeni yeri
 * `/portfoy/[sembol]` detayı — pozisyon zaten oradayken.
 *
 * 🔴 Adım 1 değişince adım 2 ve 3 sıfırlanır. Döviz→Altın geçişinde "Dolar"
 * seçili kalsaydı "altın · Dolar" gibi imkânsız bir kayıt üretilirdi.
 *
 * 🔴 Kur veya fiyat o tarihte yoksa **1:1 varsayılmaz** (AGENTS §3). Geçmiş
 * tarih seçilince beliren uyarı bu kuralın kullanıcıya bakan yüzü.
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de işlem anında kur ve gram altın fiyatı
 * DONDURULACAK (`fx_rate` + `fx_rate_source`).
 */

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

/**
 * Ana ürün → katalog sınıfı. Hisse ararken fonların listeye girmemesi için.
 *
 * 🔴 Arama artık KATALOGDAN yapılıyor (`enstruman_katalogu`, ~3.300 sembol),
 *    örnek pozisyonlardan değil. Eskiden kullanıcının kendi pozisyonları
 *    süzülüyordu; yani henüz almadığın bir hisseyi arayamıyordun ve ilk
 *    alımda arama hep boş dönerdi.
 */
const KATALOG_SINIFI: Partial<Record<AnaUrun, KatalogSinifi>> = {
  hisse: "bist_hisse",
  fon: "tefas_fon",
};

/**
 * Enstrümanı ÇAĞIRAN belirlediğinde — `/portfoy/THYAO`daki "Lot ekle".
 *
 * 🔴 Kullanıcı zaten THYAO sayfasındayken "Ne aldın? → Hisse → THYAO ara"
 * dizisini tekrar yürütmek, bildiği bir şeyi üç dokunuşta yeniden söyletmekti;
 * üstelik yanlış sembolü seçip başka pozisyona lot yazma ihtimali de vardı.
 */
export interface SabitEnstruman {
  ana: AnaUrun;
  sembol: string;
  /** Katalog adı — kilitli adımın özet satırında görünüyor. */
  ad: string;
}

export function YatirimEkleSheet({
  acik,
  kapat,
  sabit,
}: {
  acik: boolean;
  kapat: () => void;
  /** Verilirse 1. ve 2. adım cevaplı+kilitli açılır, sihirbaz 3. adımdan başlar. */
  sabit?: SabitEnstruman;
}) {
  const router = useRouter();
  const bildir = useBildirim();
  /* Sabit enstrümanda ilk iki soru zaten cevaplı — sihirbaz Detaylar'da açılıyor. */
  const [aktif, setAktif] = useState(sabit ? 3 : 1);
  const [ana, setAna] = useState<AnaUrun | null>(sabit?.ana ?? null);
  const [alt, setAlt] = useState<string | null>(sabit?.sembol ?? null);
  const [altAdi, setAltAdi] = useState<string | null>(sabit?.ad ?? null);
  const [islem, setIslem] = useState("alis");
  const [islemTarihi, setIslemTarihi] = useState(bugunIso);
  const [vadeBaslangici, setVadeBaslangici] = useState(bugunIso);
  /* Vade bitişi boş başlıyor — bankanın verdiği tarih, tahmin edilemez. */
  const [vadeBitisi, setVadeBitisi] = useState("");
  const [altinYeri, setAltinYeri] = useState<string | null>(null);
  /* Para maskeleri kontrollü çalışıyor (biçimlenmiş metni geri yazıyorlar),
     bu yüzden bu dört alan artık kontrolsüz değil. */
  const [anapara, setAnapara] = useState("");
  const [temettuTutari, setTemettuTutari] = useState("");
  const [fiyat, setFiyat] = useState("");
  /* Adet PARA DEĞİL — maske yok, ham metin. Sunucu `numeric(20,8)`e çeviriyor. */
  const [miktar, setMiktar] = useState("");
  const [hesapId, setHesapId] = useState<string | null>(null);
  /* Açıklama alanı eskiden kontrolsüzdü ve yazılan hiçbir yere gitmiyordu. */
  const [not, setNot] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [kayitHatasi, setKayitHatasi] = useState<string | null>(null);

  const tanim = ana ? anaUrunTanimi(ana) : null;

  /* Ana ürün değişince alt ürün ve arama kutusu sıfırlanır — yoksa
     "altın · Dolar" gibi imkânsız bir kombinasyon ekranda kalır. */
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
  /** Yalnızca hisse ve fon enstrüman olarak kaydediliyor (bkz. `KATALOG_SINIFI`). */
  const katalogSinifi = ana === null ? undefined : KATALOG_SINIFI[ana];
  const temettu = islem === "temettu";
  /*
   * Kaydetme YALNIZCA hisse ve fon için açık. Döviz, altın ve vadeli mevduat
   * enstrüman olarak değil hesap bakiyesi olarak modelleniyor; onların yazma
   * yolu ayrı bir iş. Düğme onlarda pasif kalıyor — sessizce hiçbir şey
   * yapmaktansa devre dışı durmak dürüst.
   */
  const tutarDolu = temettu ? temettuTutari.trim() !== "" : fiyat.trim() !== "";
  const miktarDolu = temettu || miktar.trim() !== "";
  const hazir =
    katalogSinifi !== undefined && alt !== null && hesapId !== null && tutarDolu && miktarDolu;

  const kaydet = async () => {
    /* `ana` da kontrol ediliyor: `katalogSinifi` zaten ondan türüyor ama
       derleyici bağı kuramıyor ve onay metnindeki `MIKTAR_ETIKETI[ana]`
       erişimi tipsiz kalıyordu. */
    if (ana === null || katalogSinifi === undefined || alt === null || hesapId === null) return;

    /* 🔴 `paraKurusa` DEĞİL: o metni kuruşa indiriyor ve fonun 6 ondalığını
       daha sunucuya varmadan siliyordu. Mikro-lira (1e-6 ₺) hem hisseyi hem
       fonu kayıpsız taşıyor (`lib/para.ts › BirimFiyat`). */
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
      /* 🔴 HATA BİLDİRİMDE DEĞİL, SATIR İÇİNDE. HIG: "Use an alert — not a
         notification — to display an error message." Kullanıcının düzeltmesi
         gereken bir girdi söz konusu; mesaj formun içinde, alanların yanında
         kalmalı ki düzeltirken hâlâ görünsün. */
      setKayitHatasi(sonuc.hata);
      return;
    }
    kapat();

    /* Onay, sheet KAPANDIKTAN sonra: kapanan yüzeyin üstünde beliren bir kart
       hangisinin hangisini kapattığını okunmaz hâle getirirdi. */
    bildir({
      ton: "basari",
      baslik: temettu
        ? "Temettü kaydedildi"
        : islem === "satis"
          ? "Satış kaydedildi"
          : "Yatırım eklendi",
      aciklama: temettu ? (altAdi ?? alt) : `${alt} · ${miktar} ${MIKTAR_ETIKETI[ana]}`,
    });
    /* Sabit enstrümanda kullanıcı zaten o pozisyonun sayfasında; `/portfoy`e
       itmek onu az önce baktığı ekrandan koparırdı. `refresh()` sunucu
       bileşenlerini yeniden çalıştırıyor, yeni lot yerinde beliriyor. */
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

            {/* Arama katalogdan yapılıyor: 619 BIST hissesi + ~2.700 TEFAS
                fonu. Hem kod hem isim eşleşiyor — "THY" de bulur, "Türk
                Hava" da. `key` ana ürüne bağlı: hisseden fona geçince
                kutunun içindeki metin ve sonuçlar sıfırlanmalı, yoksa
                "fon · THYAO" gibi imkânsız bir seçim ekranda kalır. */}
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
                    {/* Faiz oranı PARA DEĞİL — yüzde. Para maskesi burada yanlış
                        olurdu: ₺ işareti ve binlik ayırıcı anlamsız kalır. */}
                    <Girdi
                      etiket="Faiz oranı (%)"
                      inputMode="decimal"
                      placeholder="0,00"
                      className="flex-1"
                      autoComplete="off"
                    />
                  </div>
                  {/* HER GENİŞLİKTE ALT ALTA: yan yana alan sheet'te 225px,
                      takvim paneli alanla birebir olduğu için ızgara hücresi
                      28,7px'e düşüyor (ölçüldü) — 44px eşiğinin çok altı. Alt
                      alta inince alan ~472px, hücre 45,7px.

                      Ölçüm eskiden `cuzdan-ekle-sheet`te de yazılıydı; o dosya
                      11 Ağu 2026'da tarih alanını kaybedip `hesap-ekle-sheet`e
                      dönüştü, gerekçenin tek kopyası burada kaldı. */}
                  <div className="flex flex-col gap-3">
                    <TarihGirdi
                      etiket="Vade başlangıcı"
                      deger={vadeBaslangici}
                      degistir={setVadeBaslangici}
                      className="flex-1"
                    />
                    {/* Varsayılanı YOK: vade sonu bankanın verdiği bir tarih,
                        tahmin edilirse yanlış vade sessizce kaydedilir. */}
                    <TarihGirdi
                      etiket="Vade bitişi"
                      deger={vadeBitisi}
                      degistir={setVadeBitisi}
                      className="flex-1"
                    />
                  </div>
                </>
              )}

              {/* Temettüde adet ve birim fiyat yok: eline geçen tutar var.
                  Gelir listesinden çıkarıldığı için girilecek tek yer burası. */}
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
                    {/* Miktar PARA DEĞİL — adet/gram/pay. Şemada
                        `miktar numeric(20,8)`; 2 ondalığa kırpmak 12,5 gram
                        altını ya da kesirli fon payını bozardı. */}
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
                    {/* Ondalık ÜRÜNE GÖRE. Dövizde kur 4 hane: 2'ye kırpılsa
                        47,7123 → 47,71 olur ve değerlemenin tamamı kayar.
                        Fonda NAV 6 hane: kuruşa inince AFA'da 0,38 puanlık K/Z
                        sapması ölçüldü (12 Ağu 2026). Hissede 2 yeterli —
                        BIST zaten kuruş adımıyla işlem görüyor. */}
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
                    {/* İleri tarih seçilemiyor — sunucu da reddediyor
                        (`actions.ts › tarihHatasi`). */}
                    <TarihGirdi
                      etiket="Tarih"
                      deger={islemTarihi}
                      degistir={setIslemTarihi}
                      enGec={bugunIso()}
                      className="flex-1"
                    />
                    {/* Komisyon alanı KALDIRILDI (12 Ağu 2026 kullanıcı kararı):
                        kafa karıştırıyordu. Şemadaki `yatirim_islemleri.komisyon`
                        kolonu duruyor — ileride gerekirse alan geri gelir, veri
                        modeli bozulmadı. */}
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

              {/* 🔴 Serbest metin "Aracı kurum" alanı KALDIRILDI: yazılan
                  hiçbir yere gitmiyordu. Şema her yatırım işlemini bir hesaba
                  bağlıyor (`hesap_id not null`), o yüzden burada gerçek bir
                  seçici olmak zorunda.

                  🔴 TEMETTÜDE DE GÖRÜNÜR. Eskiden alış/satış bloğunun içindeydi:
                  Temettü seçilince kayboluyor ama kaydet yine `hesapId`
                  istiyordu — sıfır ya da iki+ hesabı olan kullanıcı temettüyü
                  hiç kaydedemiyordu (tek hesapta otomatik seçim kurtarıyordu). */}
              {ana !== "vadeli" && katalogSinifi !== undefined && (
                <YatirimHesapSecici sinif={katalogSinifi} deger={hesapId} degistir={setHesapId} />
              )}

              {/* Fiziksel altında "nerede duruyor" bir muhasebe alanı değil:
                  kasadaki altınla bankadaki altın aynı kalem gibi görünmemeli. */}
              {ana === "altin" && (
                <div>
                  {/* Görünür başlık; grup semantiğini CipGrup'un kendi
                      fieldset'i taşıyor — iç içe fieldset gerekmiyor. */}
                  <p className="mb-2 text-subhead font-[590]">Nerede duruyor</p>
                  <CipGrup
                    secenekler={ALTIN_YERI_SECENEKLERI}
                    deger={altinYeri}
                    degistir={setAltinYeri}
                    etiket="Altının yeri"
                  />
                </div>
              )}

              {/*
                Eksik kur/fiyat uyarısı. Ton sakin ve nötr, çözüm yolu gösteriliyor —
                "bir hata oluştu" değil. Renk tek sinyal değil: ikon da taşıyor.
              */}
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
          /* Hata TEK SATIR ve butonun ÜSTÜNDE — alanların altına ayrı ayrı
             yazmak hangi alanın yanlış olduğunu ele verirdi ve zaten sunucu
             tek bir sebep döndürüyor. */
          <p className="mb-3 text-footnote text-[var(--red-metin)]">{kayitHatasi}</p>
        )}
        {/*
          Kaydettikten sonra Portföy'e gidiliyor (kullanici-akislari.md §4:
          "H → /portfoy — pozisyon güncel"). Sheet'i kapatıp kullanıcıyı
          bulunduğu ekranda bırakmak, girdiği kaydın nereye gittiğini
          göstermeyen sessiz bir son olurdu; hangi ekrandan açılırsa açılsın
          akış aynı yerde bitiyor.
        */}
        <Buton boy="lg" className="w-full" disabled={!hazir || kaydediliyor} onClick={kaydet}>
          {kaydediliyor ? "Kaydediliyor…" : "Yatırımı kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
