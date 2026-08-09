"use client";

import { useState } from "react";
import { AlanGrafik } from "@/components/grafik/alan-grafik";
import { Ikon } from "@/components/ikon";
import { Kart } from "@/components/ui/kart";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import { netServetPeriyotlari, PERIYOTLAR, type Periyot } from "@/lib/net-servet-serisi";
import { netServet, tazelik } from "@/lib/ornek-veri";
import { sinif } from "@/lib/sinif";

/**
 * Net servet hero'su — "Zenginleşiyor muyum?" (feature-listesi §6, widget 1).
 *
 * 🔴 **Delta segmentle birlikte değişir.** Sabit bir 30 günlük fark yazmak,
 * kullanıcı Yıllık'a geçtiğinde hero'yu yalancı yapardı: yıllık eğrinin
 * üstünde 30 günlük bir delta durur. Fark da açıklama metni de seçili
 * pencereden türetiliyor (`net-servet-serisi.ts`).
 *
 * 🔴 **Dört seri tek günlük seriden özetleniyor**, dört ayrı elle yazılmış dizi
 * değil. Segment değiştirmek aynı gerçeğin başka çözünürlüğünü gösteriyor;
 * ayrı diziler olsaydı aynı ayın iki farklı değeri görünebilirdi.
 *
 * ⚠️ A3 (günlük kontrol, 30 sn) bu kartın üst bölgesinde yaşıyor: rakam, delta
 * ve veri tazeliği kaydırmasız görünmek zorunda. Segmentli kontrol bu üçünün
 * ALTINDA — üstüne konsaydı tek soruyla gelen kullanıcı önce bir seçim
 * ekranıyla karşılaşırdı.
 */
export function NetServetKart({ className }: { className?: string }) {
  /*
   * Varsayılan "Aylık": A3'ün sorusu "zenginleşiyor muyum", bunun cevabı aylık
   * eğride okunur. Günlük görünüm gürültülü, yıllık ise günlük kontrol için
   * fazla geniş.
   */
  const [periyot, setPeriyot] = useState<Periyot>("aylik");
  const veri = netServetPeriyotlari[periyot];

  const eksikVeri = tazelik.filter((t) => t.durum !== "taze");

  return (
    // flex kolon: ızgara kartı komşusu kadar uzattığında fazlalık grafiğe gider
    <Kart className={sinif("flex flex-col", className)}>
      <Metrik etiket="Net servet" deger={netServet} fark={veri.fark} farkOran={veri.farkOrani} />

      {/* Tazelik özeti hero'nun içinde: A3'te kaydırmadan görünmesi şart */}
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
        <Ikon ad="clock" boy={12} />
        {veri.aciklama} · 1 Ağu itibarıyla
        {eksikVeri.length > 0 && (
          <Rozet ton="uyari">
            {eksikVeri.length} veri kaynağı{" "}
            {eksikVeri.some((t) => t.durum === "eksik") ? "eksik" : "bayat"}
          </Rozet>
        )}
      </p>

      {/*
        `max-w-sm`: kart genişliğine yayılan dört segment masaüstünde ~500px'e
        uzuyor ve bir seçiciden çok araç çubuğu gibi duruyordu — Piyasa
        kartındaki aynı düzeltme.
      */}
      <SegmentliKontrol
        etiket="Zaman aralığı"
        secenekler={PERIYOTLAR}
        deger={periyot}
        degistir={setPeriyot}
        className="mt-4 max-w-sm"
      />

      {/*
        Sarmalayıcı da `flex-1`: grafiğin esnek kabı ancak böyle büyüyebiliyor.
        `AlanGrafik`'e doğrudan margin verilemiyor (kendi kök `div`'ini
        yazıyor), o yüzden boşluk buraya.
      */}
      <div className="mt-4 flex flex-1 flex-col">
        {/*
          `etiketUzunlugu`: grafik kaç etiketin sığacağını kendi genişliğini
          ölçüp buradan kestiriyor. "Pzt" (3) ile "5 Tem" (5) aynı yeri
          kaplamadığı için sabit bir sayı birinde seyrek, diğerinde üst üste
          binmiş bir eksen üretirdi.
        */}
        <AlanGrafik veri={veri.seri} esnek etiketUzunlugu={veri.etiketUzunlugu} />
      </div>
    </Kart>
  );
}
