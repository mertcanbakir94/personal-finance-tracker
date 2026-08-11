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

/**
 * Hesap ekle — **iki adım: banka → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.4.
 *
 * 🔴 PARA BİRİMİ SORULMUYOR. HESAP HER ZAMAN ₺.
 *
 * Eski form dört seçenek gösteriyordu: TRY · USD · EUR · Gram altın. Türkiye'de
 * dolar ve altın *harcanacak para* değil **yatırım aracı**: alış kuru, maliyeti
 * ve K/Z'si var. Hesaba konduklarında bunların hiçbiri sorulmuyor — sonradan da
 * sorulamıyor, çünkü hangi kurdan alındığı kayıtta hiç yok. Doğru davranış
 * "USD seçeneğini iyileştirmek" değil, **kaldırmak**.
 *
 * Kullanıcı bunu deneme yanılmayla keşfetmesin diye 1. adımın altında hep
 * görünen bir satır var: *"Hesap yalnızca ₺ tutar. Döviz ve altın Yatırım'a
 * girer."*
 *
 * ─────────────────────────────────────────────────────────────────────────
 * 🔴 11 AĞU 2026 — ÜÇ ADIM İKİYE İNDİ (kullanıcı kararı)
 *
 * Dosyanın eski adı `cuzdan-ekle-sheet.tsx`, bileşenin adı `CuzdanEkleSheet`di.
 * "Cüzdan" artık bir hesap türünün değil, **hesaplardaki toplam nakdin** adı
 * (`/cuzdan` sayfası); aynı kelimenin iki şeyi birden adlandırması modeli
 * bulandırıyordu.
 *
 * **① "Tür" adımı (Vadesiz · Nakit) kalktı.** *"Hesap ekle aksiyonunda nakit
 * para ekleme kaldırılacak. … Hesap ekle ye tıklayınca ilk olarak banka seçimi
 * gelecek yani."* Akış yalnızca banka hesabı açıyor; tür sorulmadığı için
 * `NAKIT_YERLERI` listesi (Yastık altı · Kasa · Cüzdan) de bu formdan düştü.
 * Şemadaki `nakit` hesap tipi duruyor — yalnızca ekleme yolu kapandı.
 *
 * **② Tarih alanı kalktı.** *"Hesap eklerken tarih seçmesi biraz saçma. O
 * hesabı ne zaman açtığını birçok kişi bilmez. O yüzden gereksiz."* Sunucu
 * bugünü yazıyor (`features/hesaplar/actions.ts › hesapOlustur`).
 *
 * **③ Tutarın anlamı değişti.** *"Orada yazılacak fiyat da anlık olarak o
 * hesapta ne kadar nakitin olduğudur."* Etiket "Açılış bakiyesi" değil
 * **"Hesaptaki nakit"**. İkisi aynı alan değil: eskisi geçmişte bir noktaydı ve
 * geçmiş tarihle birleşince net servet eğrisini hiç yaşanmamış bir platoyla
 * geriye çiziyordu. Yeni okuma bugüne düşüyor, uydurma bir geçmiş üretmiyor.
 *
 * Üçü birbirine bağlı: tarihi kaldırmak ancak tutar "şu an" anlamına gelirse
 * tutarlı. Birini geri alan, üçünü birden düşünmek zorunda.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * ✅ KAYIT GERÇEK. `hesapOlustur()` `hesaplar` satırını ve bugüne düşen ilk
 * `bakiye_snapshotlari` kaydını yazıyor.
 */

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

export function HesapEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [aktif, setAktif] = useState(1);
  const [banka, setBanka] = useState<string | null>(null);
  const [ad, setAd] = useState("");
  /* Para maskesi kontrollü çalışır (biçimlendirilmiş metni geri yazıyor),
     bu yüzden tutar kontrolsüz bir alan olamıyor. */
  const [nakit, setNakit] = useState("");
  /* Not da kontrollü: kaydediliyor, yani DOM'dan okunmayı bekleyemez. */
  const [not, setNot] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /*
   * 🔴 ÖNERİLEN AD, ELLE YAZILAN ADDAN AYRI TUTULUYOR.
   *
   * Eski koşul "ad boşsa öner"di ve şu kusuru üretiyordu: kullanıcı Garanti'yi
   * seçince ad "Garanti BBVA vadesiz" oluyor, sonra "Değiştir"le Enpara'ya
   * geçince ad DEĞİŞMİYORDU — çünkü artık boş değildi. Sonuç, canlı veride
   * gözlenen satır: *"Garanti BBVA vadesiz · Vadesiz · Enpara"*. Ad ile kurum
   * birbirini yalanlıyordu.
   *
   * Bayrak "bu metni kullanıcı mı yazdı" sorusunu cevaplıyor. Elle yazılan ad
   * her zaman öncelikli; alan temizlenirse bayrak da düşüyor ve öneri yeniden
   * devreye giriyor.
   */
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

  /**
   * Kaydeder ve ancak başarılı olursa kapatır.
   *
   * 🔴 Hata gelirse sheet AÇIK kalıyor. Kapatıp bir bildirim göstermek
   * kullanıcının doldurduğu alanları çöpe atardı — üstelik bu sheet kapanınca
   * unmount oluyor (`layout/aksiyon-sheet.tsx`), yani geri açtığında her şey
   * sıfırdan. Hata, girdinin yanında durmalı.
   */
  const kaydet = async () => {
    /* `hazir` butonu zaten kilitliyor; bu dal tip daraltması için. */
    if (!hazir || banka === null) return;

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await hesapOlustur({
      kurumAnahtari: banka,
      ad,
      /* Boş alan `null` dönüyor (`paraKurusa`: "girilmedi" ile "sıfır lira"
         aynı şey değil). Tutarı girilmemiş hesap sıfırdan başlar; kullanıcı
         sonradan Cüzdan'daki "Nakit ekle" ile yazabiliyor. */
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

              {/* Etikette "(₺)" YOK — işaret alanın kendi sağında. Maske
                  kontrollü olmak zorunda, bu yüzden kendi state'i var. */}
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
        {/* Hata butonun ÜSTÜNDE: kullanıcının gözü butondan sonuca inerken
            oraya düşüyor. `role="alert"` ekran okuyucuya da anında iletiyor. */}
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
