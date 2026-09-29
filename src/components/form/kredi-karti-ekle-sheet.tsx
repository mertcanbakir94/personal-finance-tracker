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

/**
 * Kredi kartı ekle — üç adım: **banka → kart bilgileri → ekstre**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.5.
 *
 * 🔴 BU AKIŞ HİÇ YOKTU. Taksonomide `kredi_karti` tipi, şemada
 * `kredi_karti_detay` tablosu duruyordu ama kullanıcıya ulaşan bir yol yoktu;
 * dolayısıyla Gider'de "kartla ödedim" de denemiyordu.
 *
 * ⚠️ KESİM GÜNÜ VE SON ÖDEME GÜNÜ kullanıcının saydığı alanlar arasında yoktu
 * ama zorunlu: "kredi kartı seçersen ekstreye eklenir" sözü kesim günü olmadan
 * hesaplanamaz — hangi harcamanın hangi ekstreye gireceğini o gün belirliyor.
 * Son ödeme günü varsayılanı **kesim + 10** (TR'de yaygın), değiştirilebilir.
 *
 * ⚠️ ASGARİ ORAN SORULMUYOR — limitten türetiliyor (BDDK: <50.000 ₺ → %20,
 * ≥50.000 ₺ → %40). Sorulsaydı ikinci bir doğruluk kaynağı oluşurdu.
 *
 * ✅ KAYIT GERÇEK. `krediKartiOlustur()` üç satır yazıyor: `hesaplar` (tip
 * `kredi_karti`), `kredi_karti_detay` ve sıfır borçlu açılış snapshot'ı
 * (`features/hesaplar/actions.ts`).
 *
 * ⚠️ SON KULLANMA KAYDEDİLMİYOR: şemada karşılığı olan bir kolon yok
 * (ekle-akislari.md §7). Alan formda duruyor — kullanıcı kartına bakıp
 * yazabiliyor — ama hiçbir yere gitmiyor. Kolon eklenene kadar durum bu.
 */

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

const GUNLER: readonly SecmeSecenegi[] = Array.from({ length: 31 }, (_, i) => ({
  deger: String(i + 1),
  etiket: String(i + 1),
}));

/** TR'de yaygın: son ödeme kesimden bu kadar TAKVİM günü sonra. */
const SON_ODEME_ARALIGI = 10;

/**
 * Son ödeme günü önerisi: bu ayın kesim gününe 10 takvim günü eklenmiş gün.
 *
 * 🔴 (29 Eyl 2026, kart testi) Eskiden her ay 31 gün sayılıyordu: Eylül'de
 * 26'sında kesilen kartın ödemesi 6 Ekim iken "5" öneriliyordu. Kesim ayın
 * son gününü aşıyorsa (31 → Eylül'de 30) o son güne çekiliyor.
 */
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
  /* Son kullanma ve not artık kontrollü: kaydediliyorlar, DOM'dan okunmayı
     bekleyemezler. Alan boş kalabilir — kartın tarihi zorunlu değil. */
  const [sonKullanma, setSonKullanma] = useState("");
  const [not, setNot] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const bankaSec = (b: string) => {
    setBanka(b);
    /* Kart adı boşsa bankanın adını öner: çoğu kullanıcı kartını zaten
       bankasının adıyla anıyor. Yazdıysa dokunma. */
    if (kartAdi.trim() === "") setKartAdi(bankaAdi(b));
    setAktif(2);
  };

  /* Kesim günü değişince son ödeme günü onunla birlikte kayar. Kullanıcı
     sonradan elle değiştirebilir; iki alanı da sıfırdan doldurtmak, %90 durumda
     birbirinden türeyen bir şeyi iki kez sormak olurdu. */
  const kesimSec = (g: string) => {
    setKesimGunu(g);
    setSonOdemeGunu(varsayilanSonOdeme(g));
  };

  /* 2. adım tek dokunuşluk bir seçim değil, üç alanlık bir form — bu yüzden
     kendi "Devam"ı var. Seçim adımları kendiliğinden ilerliyor, form adımları
     ilerlemiyor: kullanıcı yazmayı ne zaman bitirdiğini yalnızca kendisi bilir. */
  const kartOnayla = () => {
    setKartOnaylandi(true);
    setAktif(3);
  };

  const kartHazir = kartAdi.trim() !== "" && limit.trim() !== "";
  const hazir = banka !== null && kartHazir;

  /**
   * Kaydeder ve ancak başarılı olursa kapatır.
   *
   * Hata gelirse sheet AÇIK kalıyor: bu sheet kapanınca unmount oluyor
   * (`layout/aksiyon-sheet.tsx`), yani kapatmak doldurulan üç adımı çöpe atmak
   * olurdu. Hata girdinin yanında durmalı.
   */
  const kaydet = async () => {
    /* `hazir` butonu zaten kilitliyor; bu dal tip daraltması için. */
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
                {/* Etikette "(₺)" YOK — işaret alanın kendi sağında. */}
                <ParaGirdi etiket="Limit" deger={limit} degistir={setLimit} className="flex-1" />
                {/* type="month": kartın üstündeki AA/YY'nin native karşılığı.
                    Gün sorulmuyor — kart ayın son günü akşamına kadar geçerli;
                    çevirme sunucuda (`actions.ts › ayinSonGunu`). */}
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
        {/* Hata butonun ÜSTÜNDE: kullanıcının gözü butondan sonuca inerken
            oraya düşüyor. `role="alert"` ekran okuyucuya da anında iletiyor. */}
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
