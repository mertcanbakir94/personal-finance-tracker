"use client";

import { useEffect, useId, useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Ikon } from "@/components/ikon";
import { useGercekHesaplar, useOrnekVeri } from "@/components/layout/kabuk";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { bakiyeGuncelle } from "@/features/hesaplar/actions";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";
import { paraKurusa } from "@/lib/para-girisi";

/**
 * Nakit ekle — **iki adım: hangi hesap → güncel tutar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.6.
 *
 * Kullanıcı kararı 11 Ağu 2026: *"Nakit ekle aksiyonunda bağlı hesap
 * seçilecek."* Nakit artık başlı başına bir hesap türü değil, bir hesabın o
 * anki hâli. Bu yüzden akış hesap AÇMIYOR, var olanın üstüne yazıyor.
 *
 * 🔴 GİRİLEN SAYI "EKLENEN" DEĞİL, "ŞU AN OLAN" (kullanıcı kararı: *güncel
 * tutar*). Delta sorulsaydı kullanıcı mevcut tutarı düzeltmek için kafadan
 * çıkarma yapardı; üstelik hesap ekleme akışındaki tutar alanı da aynı anlamı
 * taşıyor (*"anlık olarak o hesapta ne kadar nakitin olduğudur"*) ve aynı
 * soruyu iki farklı biçimde sormak modeli bölerdi.
 *
 * 🔴 BAKİYE EZİLMİYOR, SERİYE NOKTA EKLENİYOR. Kayıt `hesaplar` satırına değil
 * `bakiye_snapshotlari`na gidiyor — şemanın çekirdek kuralı ("Bakiyeyi EZME —
 * tarihli seri tut", `20260806090000_v0_sema.sql`). Geçmiş net servet eğrisi
 * bu sayede geriye doğru doğru kalıyor.
 *
 * 🔴 KAYIT YOLU ÇOĞALTILMADI. Yazma işini `bakiyeGuncelle()` yapıyor, yani
 * `bakiye-guncelle-sheet.tsx` ile AYNI Server Action. İki akış farklı çünkü
 * soruları farklı: orası tüm hesapları tek ekranda dolaştıran aylık bakım
 * (hedef 12 hesap < 10 dk, hesap seçimi yok), burası tek hesabı seçtiren bir
 * sihirbaz. Sunum ayrı, doğruluk kaynağı tek.
 *
 * ⚠️ Açıklama alanı YOK — diğer Ekle akışlarının aksine. `bakiye_snapshotlari`
 * tablosunda not kolonu yok; alanı gösterip yazılanı sessizce atmak kullanıcının
 * cümlesini çöpe atmak olurdu. Kolon eklenirse buraya bir `Alan` girer.
 */
export function NakitEkleSheet({
  acik,
  kapat,
  hesapEkle,
}: {
  acik: boolean;
  kapat: () => void;
  /** Hiç hesap yokken kullanıcıyı hesap ekleme akışına götürür */
  hesapEkle: () => void;
}) {
  /*
   * 🔴 ÖNCE GERÇEK HESAPLAR. Bunlar olmadan hesabını yeni eklemiş kullanıcı
   * burada "hesap tanımlı değil" görürdü: örnek veri kapısı tam da hesabı
   * olduğu için kapanıyor (`lib/ornek-veri-kapisi.ts`).
   *
   * Yalnızca `cuzdan` grubu: nakit bir banka hesabında durur, hisse
   * portföyünde ya da kredi kartında değil.
   */
  const ornekVeri = useOrnekVeri();
  const gercekHesaplar = useGercekHesaplar()
    .filter((k) => k.grup === "cuzdan")
    .map(kayittanHesap);
  const gorunenHesaplar =
    gercekHesaplar.length > 0
      ? gercekHesaplar
      : ornekVeri
        ? hesaplar.filter((h) => h.grup === "cuzdan")
        : [];

  /* Tek hesap varsa 1. adımın soracak bir şeyi yok — seçili gelip çöküyor.
     Sheet kapanınca unmount olduğu için (`layout/aksiyon-sheet.tsx`) bu
     başlangıç değeri her açılışta yeniden hesaplanıyor. */
  const tekHesap = gorunenHesaplar.length === 1 ? gorunenHesaplar[0] : undefined;

  const [hesapId, setHesapId] = useState<string | null>(tekHesap?.id ?? null);
  const [aktif, setAktif] = useState(tekHesap ? 2 : 1);
  const [tutar, setTutar] = useState("");

  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /*
   * 🔴 TEK HESAP DALINDA ODAK ELLE ALINIYOR — `autoFocus` orada çalışmıyor.
   *
   * Kural pazarlık dışı (`ekle-akislari.md` §2): *"Son adımın ilk alanı otomatik
   * odaklanır."* Diğer akışlarda `ParaGirdi autoFocus` yetiyor çünkü son adım
   * kullanıcının dokunuşuyla, dialog çoktan açıkken mount oluyor.
   *
   * Burada tek hesap varsa adım 2 dialog ile AYNI ANDA mount oluyor ve
   * `Sheet`in `showModal()` çağrısı odağı sonradan geri alıyor — tarayıcıda
   * ölçüldü: `document.activeElement === input` **false**. `requestAnimationFrame`
   * odağı `showModal()`den sonraki kareye erteliyor.
   *
   * Bağımlılık `tekHesapVar` (boole), `tekHesap` (nesne) DEĞİL: nesnenin kimliği
   * her render'da değişir ve effect sürekli yeniden çalışıp kullanıcı başka bir
   * alana geçtiğinde odağı geri çalardı.
   */
  const tutarId = useId();
  const tekHesapVar = tekHesap !== undefined;
  useEffect(() => {
    if (!acik || !tekHesapVar) return;
    const kare = requestAnimationFrame(() => document.getElementById(tutarId)?.focus());
    return () => cancelAnimationFrame(kare);
  }, [acik, tekHesapVar, tutarId]);

  const hesap = gorunenHesaplar.find((h) => h.id === hesapId);

  const hesapSecenekleri: readonly SecimSecenegi<string>[] = gorunenHesaplar.map((h) => ({
    deger: h.id,
    etiket: h.ad,
    aciklama: h.kurum,
    ikon: HESAP_TIPI_IKONU[h.tip],
    /* Kayıtlı tutar seçim anında görünüyor: "hangisini güncelleyecektim"
       sorusu listeye bakarken çözülüyor. */
    sagMetin: tl(h.bakiye),
  }));

  const hazir = hesapId !== null && tutar.trim() !== "";

  /**
   * Kaydeder ve ancak başarılı olursa kapatır.
   *
   * 🔴 Örnek veri gösterilirken kaydedilecek gerçek bir şey yok: id'ler
   * sentetik (`"h-vadesiz"`) ve sunucu onları zaten reddederdi. O durumda sheet
   * bir tasarım önizlemesi — sessizce kapanıyor.
   */
  const kaydet = async () => {
    if (!hazir || hesapId === null) return;

    if (!gercekHesaplar.some((h) => h.id === hesapId)) {
      kapat();
      return;
    }

    setKaydediliyor(true);
    setHata(null);

    /* Ağ koptuğunda Server Action fırlatıyor; yakalanmazsa buton
       "Kaydediliyor…"da kalıyordu (`gelir-ekle-sheet.tsx`teki aynı düzeltme). */
    const sonuc = await bakiyeGuncelle([
      { hesapId, kurusMetni: (paraKurusa(tutar) ?? 0n).toString() },
    ]).catch(() => ({ hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." }));

    setKaydediliyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapat();
  };

  if (gorunenHesaplar.length === 0) {
    return (
      <Sheet acik={acik} kapat={kapat} baslik="Nakit ekle" boy="yarim">
        {/* 🔴 Metin tek başına ÇIKMAZ SOKAK olurdu: eksik olanı söyleyip
            düzeltme yolunu vermemek kullanıcıyı sheet'i kapatmaya zorlar.
            Gelir ve gider akışlarındaki desenin aynısı. */}
        <BosDurum
          ikon={<Ikon ad="bank" boy={40} />}
          baslik="Önce bir hesap gerekiyor"
          aciklama="Nakit bir hesabın içinde durur. Banka hesabını ekle, tutarını hemen ardından gir."
          eylem={
            <Buton onClick={hesapEkle}>
              <Ikon ad="plus" />
              Hesap ekle
            </Buton>
          }
        />
      </Sheet>
    );
  }

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Nakit ekle">
      <Sihirbaz>
        <Adim
          no={1}
          baslik="Hangi hesap"
          ozet={hesap?.ad}
          acik={aktif === 1}
          ac={() => setAktif(1)}
          not="Nakit bir hesabın içinde durur. Cüzdan'daki toplam bu hesapların nakdinden çıkar."
        >
          <SecimListesi
            secenekler={hesapSecenekleri}
            deger={hesapId}
            degistir={(id) => {
              setHesapId(id);
              setAktif(2);
            }}
            etiket="Hesap"
          />
        </Adim>

        {hesapId && (
          <Adim
            no={2}
            baslik="Güncel tutar"
            ozet={tutar.trim() === "" ? null : `${tutar} ₺`}
            acik={aktif === 2}
            ac={() => setAktif(2)}
          >
            <div className="flex flex-col gap-3">
              {/* Adım açılınca klavye hazır gelsin — kademeli yapının eklediği
                  dokunuş burada geri kazanılıyor. */}
              <ParaGirdi
                id={tutarId}
                etiket="Hesaptaki nakit"
                deger={tutar}
                degistir={setTutar}
                autoFocus
              />

              {hesap && (
                /* Son snapshot: "bunu güncellemiş miydim?" sorusunu tam da yeni
                   sayıyı yazarken öldürüyor. */
                <p className="num text-footnote text-[var(--label-2)]">
                  Şu an kayıtlı: {tl(hesap.bakiye)} · {tarih(hesap.sonSnapshot)}
                </p>
              )}

              <p className="text-footnote text-[var(--label-2)]">
                Eklediğin tutarı değil, hesapta şu anda duran toplamı yaz. Bugüne kaydedilir; geçmiş
                günlere dokunulmaz.
              </p>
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
          {kaydediliyor ? "Kaydediliyor…" : "Nakdi kaydet"}
        </Buton>
      </div>
    </Sheet>
  );
}
