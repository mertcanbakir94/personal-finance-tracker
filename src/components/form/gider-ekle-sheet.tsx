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
 * Kayıt gerçek (`features/islemler/actions.ts`): nakit seçilen hesabın, kart
 * kartın bakiyesini düşürüyor — kartta bakiye borç olduğu için bu, borcun
 * artması demek. Ekstre dönemi (kesim gününe göre) henüz hesaplanmıyor.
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
  /* "Ekstreye eklenir" tek başına kartın borcunun arttığını söylemiyordu;
     kart bakiyesi kullanıcıya "borç" olarak görünüyor, cümle de onu kullanıyor. */
  kredi_karti: "Kartın borcuna eklenir, banka hesabın değişmez.",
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
const cuzdanSecenekleriUret = (liste: readonly Hesap[]): readonly SecimSecenegi<string>[] =>
  liste.map((c) => ({
    deger: c.id,
    etiket: c.ad,
    aciklama: c.kurum,
    ikon: HESAP_TIPI_IKONU[c.tip],
    sagMetin: tl(c.bakiye),
  }));

/*
 * ⛔ `kartSecenekleriUret` KALDIRILDI (20 Ağu 2026). Tek işi örnek kredi
 * kartlarını (`krediKartlari`) seçenek listesine çevirmekti; gider artık
 * gerçekten kaydedildiği için sahte kartlar seçilebilir olamaz — kimlikleri
 * veritabanında yok. Geriye yalnızca `gercekKartSecenekleri` kalıyor.
 */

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
  /*
   * 🔴 ÖRNEK HESAPLAR ARTIK SEÇENEK DEĞİL (20 Ağu 2026). Kayıt gerçekten
   * yazılmaya başlayınca sahte cüzdan ve kartlar seçilebilir olamaz:
   * kimlikleri (`h-vadesiz`, `h-kart` …) veritabanında yok, seçilseydi kayıt
   * "hesap bulunamadı" ile düşerdi. Listeler boş kalınca aşağıdaki
   * çıkmaz-sokak önleyicileri devreye giriyor ve kullanıcıyı ekleme akışına
   * götürüyor — doğru cevap zaten o.
   */
  const gercekHesaplar = useGercekHesaplar();
  const gorunenCuzdanlar = gercekHesaplar.filter((k) => k.grup === "cuzdan").map(kayittanHesap);
  const gercekKartlar = gercekHesaplar.filter((k) => k.tip === "kredi_karti").map(kayittanHesap);

  const cuzdanSecenekleri = cuzdanSecenekleriUret(gorunenCuzdanlar);
  const kartSecenekleri = gercekKartSecenekleri(gercekKartlar);

  /* Boş durum dallarının koşulu: gerçek ya da örnek, hiç kart var mı. */
  const kartSayisi = kartSecenekleri.length;

  const bildir = useBildirim();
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
  /* Not ARTIK STATE'TE: `Alan` bağlanmamıştı, yani yazılan açıklama hiçbir yere
     gitmiyordu. Kayıt gerçek olunca bu da kaydedilmeli. */
  const [not, setNot] = useState("");
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  /* Çift dokunuş kilidi REF'TE, state'te değil: mobilde iki hızlı dokunuş aynı
     render'ın içine düşebiliyor ve ikisi de `kaydediliyor === false` okuyor —
     `disabled` ancak İKİNCİ render'da devreye giriyor. Ref senkron; ilk dokunuş
     kilidi o anda kapatıyor, aynı gider iki kez yazılamıyor. */
  const kaydetKilidi = useRef(false);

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

  /*
   * 🔴 20 Ağu 2026'ya kadar bu buton `onClick={kapat}` idi — sheet kapanıyor,
   * hiçbir şey yazılmıyordu (`gelir-ekle-sheet.tsx` ile aynı hikâye).
   *
   * `odemeYontemi` gönderiliyor: nakit cüzdandan düşüyor, kart borcu artırıyor.
   * Bakiye hesabı sunucuda tek çıkarmayla çözülüyor — kartın bakiyesi zaten
   * negatif durduğu için aynı işlem borcu büyütüyor (`features/islemler`).
   */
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

    /* `finally` ŞART — gerekçe `gelir-ekle-sheet.tsx`teki ikizinde: ağ
       koptuğunda çağrı fırlatıyor ve kilit hiç çözülmüyordu. */
    let sonuc: Awaited<ReturnType<typeof islemKaydet>>;
    try {
      sonuc = await islemKaydet({
        tip: "gider",
        kategoriId,
        hesapId: kaynakId,
        kurusMetni: kurus.toString(),
        tarih,
        odemeYontemi: kaynakTipi,
        /* Anahtar kapalıysa gün HİÇ gönderilmiyor: şemada `tekrar_gunu` null
           "tekrarlamaz" demek, ikinci bir bayrak yok.

           🔴 `Number()` YOK — gerekçe `gelir-ekle-sheet.tsx`teki ikizinde:
           `"son"` sayıya çevrilince `NaN` oluyor ve doğrulamayı geçiyordu. */
        tekrarGunu: tekrarAcik ? tekrarGunu : undefined,
        not: not.trim() === "" ? undefined : not,
      });
    } catch {
      sonuc = { hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." };
    } finally {
      kaydetKilidi.current = false;
      setKaydediliyor(false);
    }

    /* Hata sheet'in İÇİNDE kalıyor — düzeltme burada yapılacak. */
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
              {/* Etikette "(₺)" YOK — işaret artık alanın kendi sağında.
                  Tutar düzeltilince eski "Tutar geçerli değil." mesajı da
                  gidiyor — bayat hata, düzeltilmiş alanın yanında duruyordu. */}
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
