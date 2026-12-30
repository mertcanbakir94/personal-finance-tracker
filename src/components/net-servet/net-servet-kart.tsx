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

/** Net worth hero. The change follows the selected period. */
export function NetServetKart({ className }: { className?: string }) {
  const [periyot, setPeriyot] = useState<Periyot>("aylik");
  const veri = netServetPeriyotlari[periyot];

  const eksikVeri = tazelik.filter((t) => t.durum !== "taze");

  return (
    <Kart className={sinif("flex flex-col", className)}>
      <Metrik etiket="Net servet" deger={netServet} fark={veri.fark} farkOran={veri.farkOrani} />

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

      <SegmentliKontrol
        etiket="Zaman aralığı"
        secenekler={PERIYOTLAR}
        deger={periyot}
        degistir={setPeriyot}
        className="mt-4 max-w-sm"
      />

      <div className="mt-4 flex flex-1 flex-col">
        <AlanGrafik veri={veri.seri} esnek etiketUzunlugu={veri.etiketUzunlugu} />
      </div>
    </Kart>
  );
}
