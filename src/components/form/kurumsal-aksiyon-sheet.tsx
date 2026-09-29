"use client";

import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Ikon } from "@/components/ikon";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { bugunIso } from "@/lib/bicimle";
import {
  KURUMSAL_ACIKLAMA,
  KURUMSAL_ADI,
  type KurumsalTip,
  type Pozisyon,
  type VarlikSinifi,
} from "@/lib/portfoy-veri";

/**
 * Kurumsal aksiyon ekle — bedelsiz · bedelli · split · fon birleşmesi.
 *
 * 🔴 BU AKIŞ "YATIRIM EKLE"DEN AYRI, VE BİLEREK BURADA.
 *
 * Dördü de yılda bir-iki kez olan, girişlerin ~%1'ini oluşturan olaylar; üstelik
 * altın, döviz ve vadeli mevduat için tamamen anlamsızlar. Kritik yoldaki "Ne
 * aldın?" sorusunun yanına konduklarında her yatırım girişinde okunması gereken
 * dört gereksiz satır üretiyorlardı. Yerleri pozisyonun kendi detayı — kullanıcı
 * zaten oradayken (ekle-akislari.md §4.3, feature-listesi §2).
 *
 * 🔴 KURUMSAL AKSİYONDA HAM FİYAT KULLANILIR. Hak kullanım gününde birim fiyat
 * düşer, adet artar, çarpım korunur. Düzeltilmiş (adjusted) fiyat kullanılırsa
 * geçmiş değerleme iki kez düzeltilmiş olur ve portföy geriye dönük şişer.
 * Kural kullanıcıya da yazılı gösteriliyor — sonucu okuyacak olan o.
 *
 * ⛔ KAYIT YOK — VE DÜĞME ARTIK BUNU SÖYLÜYOR (29 Eyl 2026). "Kaydet"
 * `onClick={kapat}` idi: girilen oran sessizce çöpe gidiyor, bilgi kutusu ise
 * "ortalama maliyetin yeniden hesaplanır" diyordu. Kaydetmeyen bir düğme
 * kaydediyormuş gibi davranamaz; düğme kapalı ve "yakında" yazıyor.
 *
 * Neden şimdi yazılmıyor: şemadaki `yatirim_islem_tipi` split/bedelsiz/bedelli
 * taşıyor ama adet farkını sabit `miktar_delta` olarak yazmak, sonradan
 * girilen eski bir lotu bölünmenin dışında bırakırdı; pozisyon birden fazla
 * hesaba dağılabiliyor; kaydı listeleyip silecek bir yol da yok (liste örnek
 * `kurumsalAksiyonlar` dizisini okuyor). Üçü birlikte çözülmeden yazmak
 * maliyet tabanını bozar.
 */

/**
 * Hangi sınıfta hangi aksiyon mümkün.
 *
 * Altın ve döviz boş: bir gram altının bedelsizi olmaz. Boş sınıfta bu sheet
 * hiç açılmıyor — çağıran kartı da render etmiyor. "Seçenek yok" yazan bir ekran
 * göstermektense hiç göstermemek doğru.
 */
export const KURUMSAL_TIPLER: Record<VarlikSinifi, readonly KurumsalTip[]> = {
  hisse: ["bedelsiz", "bedelli", "split"],
  fon: ["fon_birlesme"],
  altin: [],
  doviz: [],
};

export function KurumsalAksiyonSheet({
  acik,
  kapat,
  pozisyon,
}: {
  acik: boolean;
  kapat: () => void;
  pozisyon: Pozisyon;
}) {
  const [aktif, setAktif] = useState(1);
  const [tip, setTip] = useState<KurumsalTip | null>(null);
  const [tarih, setTarih] = useState(bugunIso);
  const [oran, setOran] = useState("");
  const [carpan, setCarpan] = useState("");
  const [rucanFiyati, setRucanFiyati] = useState("");
  const [hedefFon, setHedefFon] = useState("");

  const secenekler: readonly SecimSecenegi<KurumsalTip>[] = KURUMSAL_TIPLER[pozisyon.sinif].map(
    (t) => ({ deger: t, etiket: KURUMSAL_ADI[t], aciklama: KURUMSAL_ACIKLAMA[t] }),
  );

  /* Tip değişince 2. adımın alanları sıfırlanır: "split · rüçhan fiyatı 18,50"
     gibi imkânsız bir kayıt ekranda kalmasın (adim.tsx'teki kuralın aynısı). */
  const tipSec = (yeni: KurumsalTip) => {
    setTip(yeni);
    setOran("");
    setCarpan("");
    setRucanFiyati("");
    setHedefFon("");
    setAktif(2);
  };

  /*
   * ⛔ Buradaki `kapatVeSifirla` KALDIRILDI. `aktif` ve `tip`i sıfırlıyor,
   * `tarih` · `oran` · `carpan` · `rucanFiyati` · `hedefFon` alanlarını olduğu
   * gibi bırakıyordu — yani "sıfırlıyorum" deyip yarısını taşıyordu. Elle
   * yazılan sıfırlamanın tipik sonu bu.
   *
   * Sıfırlama artık MONTE ÖMRÜNDEN geliyor: çağıran (`pozisyon-icerik.tsx`)
   * sheet'i yalnız açıkken render ediyor, kapanınca bileşen tümden gidiyor.
   * Tam gerekçe `layout/aksiyon-sheet.tsx`.
   */

  /* `hazir` (tip başına zorunlu alan kontrolü) kaydetme gelince geri dönecek;
     düğme şimdilik hep kapalı olduğu için okunmayan bir değişken kalmasın. */

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Kurumsal aksiyon">
      <p className="mx-1 mb-3 text-footnote text-[var(--label-2)]">
        <span className="num font-[590]">{pozisyon.sembol}</span> · {pozisyon.ad} ·{" "}
        <span className="num">{pozisyon.adet.toLocaleString("tr-TR")}</span> {pozisyon.birim}
      </p>

      {/* Alanları doldurmadan ÖNCE söyleniyor: sonunda kapalı bir düğmeyle
          karşılaşmak, yazılanı boşa yazdırmak olurdu. */}
      <div className="mb-3 flex gap-3 rounded-ios-md bg-[color-mix(in_srgb,var(--orange)_12%,transparent)] p-3">
        <Ikon
          ad="triangle-warning"
          boy={18}
          className="mt-0.5 shrink-0 text-[var(--orange-metin)]"
        />
        <p className="text-footnote text-[var(--label)]">
          <span className="font-[590] text-[var(--orange-metin)]">Kaydetme henüz yok.</span>{" "}
          Bedelsiz, bedelli ve bölünme kaydı yakında geliyor. O zamana kadar böyle bir olaydan sonra
          adet ve değer eksik görünür.
        </p>
      </div>

      <Sihirbaz>
        <Adim
          no={1}
          baslik="Ne oldu?"
          ozet={tip ? KURUMSAL_ADI[tip] : null}
          acik={aktif === 1}
          ac={() => setAktif(1)}
        >
          <SecimListesi
            secenekler={secenekler}
            deger={tip}
            degistir={tipSec}
            etiket="Kurumsal aksiyon türü"
          />
        </Adim>

        {tip && (
          <Adim no={2} baslik="Detaylar" acik={aktif === 2} ac={() => setAktif(2)}>
            <div className="flex flex-col gap-4">
              {(tip === "bedelsiz" || tip === "bedelli") && (
                <Girdi
                  etiket={tip === "bedelsiz" ? "Bedelsiz oranı (%)" : "Bedelli oranı (%)"}
                  inputMode="decimal"
                  placeholder="100"
                  value={oran}
                  onChange={(o) => setOran(o.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              )}

              {tip === "bedelli" && (
                /* Rüçhan fiyatı PARA — genelde 1,00 ₺ nominal ama şirket primli
                   de belirleyebiliyor. Sabit varsaymak yanlış kayıt üretirdi. */
                <ParaGirdi etiket="Rüçhan fiyatı" deger={rucanFiyati} degistir={setRucanFiyati} />
              )}

              {tip === "split" && (
                <Girdi
                  etiket="Bölünme çarpanı"
                  inputMode="decimal"
                  placeholder="2"
                  value={carpan}
                  onChange={(o) => setCarpan(o.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              )}

              {tip === "fon_birlesme" && (
                <>
                  <Girdi
                    etiket="Devralan fon kodu"
                    placeholder="AFA"
                    value={hedefFon}
                    onChange={(o) => setHedefFon(o.target.value)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoFocus
                  />
                  <Girdi
                    etiket="Dönüşüm oranı"
                    inputMode="decimal"
                    placeholder="1,0000"
                    value={carpan}
                    onChange={(o) => setCarpan(o.target.value)}
                    autoComplete="off"
                  />
                </>
              )}

              {/* "Hak kullanım tarihi", "işlem tarihi" değil: burada bir alım
                  satım yok, hakkın doğduğu gün var. */}
              <TarihGirdi
                etiket="Hak kullanım tarihi"
                deger={tarih}
                degistir={setTarih}
                enGec={bugunIso()}
              />

              {/* "Ortalama maliyetin yeniden hesaplanır" cümlesi ÇIKTI: kayıt
                  yazılmıyorken hiçbir şey yeniden hesaplanmıyor. */}
              <div className="flex gap-3 rounded-ios-md bg-[color-mix(in_srgb,var(--blue)_10%,transparent)] p-3">
                <Ikon ad="info" boy={18} className="mt-0.5 shrink-0 text-[var(--blue-metin)]" />
                <p className="text-footnote text-[var(--label)]">
                  Bu olay <span className="font-[590]">adedi</span> değiştirir, cebinden para
                  çıkarmaz{tip === "bedelli" ? " — bedellide ödenen rüçhan bedeli hariç" : ""}.
                  Değerleme ham fiyatla yapılır: hak kullanım gününde birim fiyat düşer, adet artar,
                  çarpım korunur.
                </p>
              </div>

              <Alan
                etiket="Açıklama"
                placeholder="KAP bildirimi, oran detayı"
                ipucu="İsteğe bağlı. Sonradan 'bu neydi?' dememek için tek satır yeter."
                autoComplete="off"
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="pt-4">
        {/* Hep kapalı: `onClick={kapat}` girilen her şeyi sessizce atıyordu. */}
        <Buton boy="lg" className="w-full" disabled>
          Kaydetme yakında
        </Buton>
      </div>
    </Sheet>
  );
}
