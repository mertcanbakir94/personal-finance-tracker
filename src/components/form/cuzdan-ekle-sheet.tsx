"use client";

import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { BANKALAR, bankaAdi, NAKIT_YERLERI } from "@/config/bankalar";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU } from "@/config/taksonomi";
import { cuzdanOlustur } from "@/features/hesaplar/actions";
import { bugunIso } from "@/lib/bicimle";
import { paraKurusa } from "@/lib/para-girisi";

/**
 * Cüzdan ekle — üç adım: **tür → nerede → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.4.
 *
 * 🔴 PARA BİRİMİ SORULMUYOR. CÜZDAN HER ZAMAN ₺.
 *
 * Eski form dört seçenek gösteriyordu: TRY · USD · EUR · Gram altın. Türkiye'de
 * dolar ve altın *harcanacak para* değil **yatırım aracı**: alış kuru, maliyeti
 * ve K/Z'si var. Cüzdana konduklarında bunların hiçbiri sorulmuyor — sonradan da
 * sorulamıyor, çünkü hangi kurdan alındığı kayıtta hiç yok. Doğru davranış
 * "USD seçeneğini iyileştirmek" değil, **kaldırmak**.
 *
 * Kullanıcı bunu deneme yanılmayla keşfetmesin diye 1. adımın altında hep
 * görünen bir satır var: *"Cüzdan yalnızca ₺ tutar. Döviz ve altın Yatırım'a
 * girer."*
 *
 * ✅ KAYIT GERÇEK. `cuzdanOlustur()` `hesaplar` satırını ve açılış tarihine
 * düşen ilk `bakiye_snapshotlari` kaydını yazıyor
 * (`features/hesaplar/actions.ts`). Bu akış eskiden yalnızca sheet'i
 * kapatıyordu — bildirilen hata buydu.
 *
 * ⚠️ Geçmiş tarihli açılış kendi tarihine yazılıyor ama aradaki günler HENÜZ
 * carry-forward ile doldurulmuyor: seri tek noktadan başlıyor, ikinci
 * snapshot mutabakatla geliyor.
 */

type CuzdanTuru = "vadesiz" | "nakit";

const TURLER: readonly SecimSecenegi<CuzdanTuru>[] = [
  {
    deger: "vadesiz",
    etiket: HESAP_TIPI_ADI.vadesiz,
    aciklama: "Bankadaki ₺ hesabın",
    ikon: HESAP_TIPI_IKONU.vadesiz,
  },
  {
    deger: "nakit",
    etiket: HESAP_TIPI_ADI.nakit,
    aciklama: "Elinde duran ₺",
    ikon: HESAP_TIPI_IKONU.nakit,
  },
];

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

const YER_SECENEKLERI: readonly SecimSecenegi<string>[] = NAKIT_YERLERI.map((y) => ({
  deger: y.anahtar,
  etiket: y.ad,
}));

export function CuzdanEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [aktif, setAktif] = useState(1);
  const [tur, setTur] = useState<CuzdanTuru | null>(null);
  const [yer, setYer] = useState<string | null>(null);
  const [ad, setAd] = useState("");
  /* Para maskesi kontrollü çalışır (biçimlendirilmiş metni geri yazıyor),
     bu yüzden açılış bakiyesi artık kontrolsüz bir alan değil. */
  const [bakiye, setBakiye] = useState("");
  /* Açılış bakiyesinin snapshot günü. Kontrollü: `TarihGirdi` bir `<button>`
     + panel, DOM'da okunacak bir `value` yok. */
  const [tarih, setTarih] = useState(bugunIso);
  /* Not artık kontrollü: kaydediliyor, yani DOM'dan okunmayı bekleyemez. */
  const [not, setNot] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /* Tür değişince yer geçersiz: banka anahtarı nakit listesinde yok.
     Sıfırlanmazsa "nakit + Garanti BBVA" gibi bir kayıt kalır. */
  const turSec = (t: CuzdanTuru) => {
    setTur(t);
    setYer(null);
    setAktif(2);
  };

  const yerSec = (y: string) => {
    setYer(y);
    /* Ad boşsa akla yatkın bir başlangıç öner: "Garanti BBVA vadesiz".
       Kullanıcı yazdıysa dokunma — kendi verdiği ad her zaman öncelikli. */
    if (ad.trim() === "") {
      setAd(tur === "vadesiz" ? `${bankaAdi(y)} vadesiz` : bankaAdi(y));
    }
    setAktif(3);
  };

  const hazir = tur !== null && yer !== null && ad.trim() !== "";

  /**
   * Kaydeder ve ancak başarılı olursa kapatır.
   *
   * 🔴 Hata gelirse sheet AÇIK kalıyor. Kapatıp bir bildirim göstermek
   * kullanıcının doldurduğu üç adımı çöpe atardı — üstelik bu sheet kapanınca
   * unmount oluyor (`layout/aksiyon-sheet.tsx`), yani geri açtığında her şey
   * sıfırdan. Hata, girdinin yanında durmalı.
   */
  const kaydet = async () => {
    /* `hazir` butonu zaten kilitliyor; bu dal tip daraltması için. */
    if (!hazir || tur === null || yer === null) return;

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await cuzdanOlustur({
      tur,
      kurumAnahtari: yer,
      ad,
      /* Boş alan `null` dönüyor (`paraKurusa`: "girilmedi" ile "sıfır lira"
         aynı şey değil). Açılış bakiyesi girilmemiş cüzdan sıfırdan başlar. */
      acilisBakiyesiKurus: (paraKurusa(bakiye) ?? 0n).toString(),
      acilisTarihi: tarih,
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
    <Sheet acik={acik} kapat={kapat} baslik="Cüzdan ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Tür"
          ozet={tur ? HESAP_TIPI_ADI[tur] : null}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          not="Cüzdan yalnızca ₺ tutar. Döviz ve altın Yatırım'a girer."
        >
          <SecimListesi secenekler={TURLER} deger={tur} degistir={turSec} etiket="Cüzdan türü" />
        </Adim>

        {tur && (
          <Adim
            no={2}
            baslik={tur === "vadesiz" ? "Hangi banka" : "Nerede duruyor"}
            ozet={yer ? bankaAdi(yer) : null}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <SecimListesi
              secenekler={tur === "vadesiz" ? BANKA_SECENEKLERI : YER_SECENEKLERI}
              deger={yer}
              degistir={yerSec}
              etiket={tur === "vadesiz" ? "Banka" : "Yer"}
            />
          </Adim>
        )}

        {yer && (
          <Adim
            no={3}
            baslik="Detaylar"
            ozet={ad.trim() === "" ? null : ad}
            acik={aktif === 3}
            ac={() => setAktif(3)}
          >
            <div className="flex flex-col gap-4">
              <Girdi
                etiket="Cüzdan adı"
                placeholder="Garanti vadesiz"
                value={ad}
                onChange={(o) => setAd(o.target.value)}
                autoComplete="off"
              />

              {/* HER GENİŞLİKTE ALT ALTA. İki gerekçe üst üste biniyor: (1) 375px'te
                  yan yana düzen tetikleyiciye 138px bırakıyor ve "10 Ağu 2026" iki
                  satıra kırılıyor; (2) takvim paneli artık alanla birebir aynı
                  genişlikte, sheet'te yan yana bir alan ise 225px — ızgara hücresi
                  28,7px'e düşüyor (ölçüldü), 44px eşiğinin çok altı. Alt alta
                  inince alan ~472px ve hücre 45,7px. */}
              <div className="flex flex-col gap-3">
                {/* Etikette "(₺)" YOK — işaret alanın kendi sağında. Maske
                    kontrollü olmak zorunda, bu yüzden kendi state'i var. */}
                <ParaGirdi
                  etiket="Açılış bakiyesi"
                  deger={bakiye}
                  degistir={setBakiye}
                  className="flex-1"
                />
                {/* Varsayılan bugün: en sık durum sıfır tıklamalı olsun */}
                <TarihGirdi etiket="Tarihi" deger={tarih} degistir={setTarih} className="flex-1" />
              </div>

              <p className="text-footnote text-[var(--label-2)]">
                Geçmiş bir tarih girersen net servet grafiği o güne kadar geriye çizilir. O aralıkta
                eksik fiyat varsa Ayarlar → Fiyatlar'da listelenir.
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
          {kaydediliyor ? "Kaydediliyor…" : "Cüzdanı ekle"}
        </Buton>
      </div>
    </Sheet>
  );
}
