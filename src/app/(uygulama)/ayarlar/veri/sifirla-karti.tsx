"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { Buton } from "@/components/ui/buton";
import { ListeGrup } from "@/components/ui/liste";
import { Uyari } from "@/components/ui/uyari";
import { tumVeriyiSifirla } from "@/features/veri/actions";
import { type SifirlamaOzeti, sifirlanacakSatir } from "@/features/veri/tipler";

/**
 * "Tüm veriyi sıfırla" — yıkıcı eylem + onay uyarısı.
 *
 * 🔴 EXPORT'UN ALTINDA duruyor, Ayarlar hub'ında değil (kullanıcı kararı,
 * 20 Ağu 2026). Apple'ın deseni: Genel › Aktar veya Sıfırla — silme, verini
 * dışa aktarabileceğin yerin hemen ardında. Hub listesine konsaydı yıkıcı bir
 * satır her Ayarlar açılışında parmağın altında olurdu.
 *
 * 🔴 BÖLÜM BAŞLIĞI "Sıfırla", BUTON "Tüm veriyi sıfırla". İkisi aynı cümle
 * olduğunda kullanıcı aynı şeyi iki kez okuyor ve ikincisi hiçbir şey
 * eklemiyor. Başlık KONUYU adlandırıyor, buton EYLEMİ — iOS'ta da bölüm
 * "Aktar veya Sıfırla", düğme "Tüm İçeriği ve Ayarları Sil".
 */

/** Sayı + ad: "3 hesap". Sıfır olan kalem hiç görünmüyor. */
function kalem(sayi: number, ad: string): string | null {
  return sayi === 0 ? null : `${sayi.toLocaleString("tr-TR")} ${ad}`;
}

/**
 * Türkçe liste: "A", "A ve B", "A, B ve C".
 *
 * `Intl.ListFormat` de bunu yapardı ama en fazla üç kalem için bir
 * uluslararasılaştırma API'si çağırmak, desteklemeyen bir motorda fırlatma
 * riskini bedavaya getirirdi. Kalem sayısı şemadan geliyor ve dört.
 */
function veyleBirlestir(parcalar: readonly string[]): string {
  if (parcalar.length <= 1) return parcalar.join("");
  return `${parcalar.slice(0, -1).join(", ")} ve ${parcalar[parcalar.length - 1]}`;
}

export function SifirlaKarti({ ozet }: { ozet: SifirlamaOzeti }) {
  const bildir = useBildirim();
  const [acik, setAcik] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const bosHesap = sifirlanacakSatir(ozet) === 0;

  /*
   * 🔴 SAYILAR BAŞLIĞIN İÇİNDE: "3 hesap ve 4 bakiye kaydı silinsin mi?".
   *
   * Önceki hâl başlığı "Tüm veriyi sıfırla" yapıp gövdeye "Emin misin? Şunlar
   * kalıcı olarak silinecek:" yazıyor, dökümü ayrı bir satırda bırakıyordu.
   * Üç sorun birden: "Emin misin?" ne olacağını söylemiyor (kullanıcıya
   * düşünecek bir şey vermeyen onay refleks üretir), döküm sorudan kopup bir
   * etikete dönüşüyor ve başlık soru sormak yerine düğmeyi tekrar ediyordu.
   *
   * Soru artık kendi cevabını taşıyor — kullanıcı yalnızca başlığı okusa bile
   * neyi kaybedeceğini biliyor.
   */
  const dokum = veyleBirlestir(
    [
      kalem(ozet.hesap, "hesap"),
      kalem(ozet.islem, "işlem"),
      kalem(ozet.bakiyeKaydi, "bakiye kaydı"),
      kalem(ozet.yatirimIslemi, "yatırım işlemi"),
    ].filter((s): s is string => s !== null),
  );

  const kapat = () => {
    setHata(null);
    setAcik(false);
  };

  const sifirla = async () => {
    setCalisiyor(true);
    setHata(null);
    const sonuc = await tumVeriyiSifirla();
    setCalisiyor(false);

    /* 🔴 HATA UYARININ İÇİNDE KALIYOR, bildirime çıkmıyor — HIG: hata mesajı
       kullanıcının karar verdiği yerde durur. Uyarı da açık kalıyor ki tekrar
       denemek için eylemi baştan bulmak gerekmesin. */
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }

    kapat();
    /* Ton "uyarı", "başarı" değil: iş istendiği gibi bitti ama haber kutlanacak
       bir şey değil — tamamlanmış bir kayıp. Silme bildirimlerinin tonu projede
       hep bu, süresi de daha uzun (`layout/bildirimler.tsx › SURE`). */
    bildir({
      ton: "uyari",
      baslik: "Tüm veri sıfırlandı",
      /* Bildirimin işi iki soruyu cevaplamak: ne oldu, şimdi ne yapayım.
         İkinci cümle o yüzden sonraki adımı gösteriyor. Kısaldı ama sarma yine
         de açık (`ui/bildirim.tsx`) — uzunluk hesap adına ve ileride çeviriye
         göre değişiyor, tek satıra güvenilemez. */
      aciklama: "Hesabın artık boş. Yeni hesap ekleyerek başlayabilirsin.",
    });
  };

  return (
    <>
      <ListeGrup
        baslik="Sıfırla"
        dipnot="Yalnızca senin verin gider. Alt kullanıcıların hesapları yerinde kalır; enstrüman listesi ile fiyat geçmişi de piyasa verisi olduğu için durur."
      >
        <div className="flex flex-col gap-3 px-5 py-4">
          <p className="text-footnote text-[var(--label-2)]">
            {bosHesap
              ? "Silinecek bir şey yok. Hesabın zaten boş."
              : "Hesapların, işlemlerin, bakiye geçmişin ve yatırım defterin silinir. Geri alamazsın; istersen önce yukarıdan dışa aktar."}
          </p>
          <Buton
            gorunum="yikici"
            className="self-start"
            disabled={bosHesap}
            onClick={() => setAcik(true)}
          >
            <Ikon ad="trash" />
            Tüm veriyi sıfırla
          </Buton>
        </div>
      </ListeGrup>

      {/*
        🔴 ONAY BİR ALERT, SHEET DEĞİL (gerekçe `ui/uyari.tsx` başlığında).
        Sheet bir görevi barındırır; burada görev yok, cevaplanacak tek bir
        soru var.

        Etiket "Evet, sıfırla" değil "Sıfırla": "Evet" ancak "Emin misin?"in
        cevabı olarak anlam taşıyordu ve o soru artık sorulmuyor. Buton kendi
        başına okunduğunda ne yapacağını söylemek zorunda.
      */}
      {/*
        🔴 SİLİNECEK BİR ŞEY YOKKEN UYARI HİÇ RENDER EDİLMİYOR. Başlık dökümden
        kuruluyor; döküm boşken cümle " silinsin mi?" hâline geliyordu. Buton
        zaten pasif olduğu için kullanıcı bunu göremiyordu ama anlamsız bir
        cümlenin DOM'da durması, sayımın bir gün hatalı sıfır dönmesi hâlinde
        (`features/veri/sorgular.ts` hata durumunda 0 döndürüyor) doğrudan
        ekrana çıkacağı anlamına geliyordu.
      */}
      {!bosHesap && (
        <Uyari
          acik={acik}
          kapat={kapat}
          yikici
          baslik={`${dokum} silinsin mi?`}
          /* "Bu işlem geri alınamaz" → "Geri alamazsın": edilgen ve resmî olan
             cümle kimin ne yapamayacağını söylemiyordu. Aynı kalıp projedeki üç
             yıkıcı onayda da birebir aynı — mikro-copy'de tutarlılık ritim
             çeşitliliğinden önce gelir; kullanıcı aynı sonucu her yerde aynı
             cümleden tanımalı. */
          mesaj="Hesabında hiçbir kayıt kalmaz. Geri alamazsın."
          onayEtiketi="Sıfırla"
          calisiyorEtiketi="Siliniyor…"
          calisiyor={calisiyor}
          hata={hata}
          onayla={sifirla}
        />
      )}
    </>
  );
}
