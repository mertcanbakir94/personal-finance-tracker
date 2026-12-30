"use client";

import { useMemo, useState } from "react";
import { Ikon } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import type { IslemTipi } from "@/config/taksonomi";
import { trSirala } from "@/lib/bicimle";
import { type Kategori, kategoriler } from "@/lib/ornek-veri";

const TIP_SECENEKLERI = [
  { deger: "gider" as const, etiket: "Gider" },
  { deger: "gelir" as const, etiket: "Gelir" },
];

/** Groups by parent group in Turkish alphabetical order; items are ordered by last use. */
function ustGruplara(liste: readonly Kategori[]): ReadonlyArray<[string, Kategori[]]> {
  const harita = new Map<string, Kategori[]>();
  for (const k of liste) {
    const mevcut = harita.get(k.ustGrup);
    if (mevcut) mevcut.push(k);
    else harita.set(k.ustGrup, [k]);
  }

  return [...harita.entries()]
    .sort(([a], [b]) => trSirala(a, b))
    .map(([ust, altlar]) => [
      ust,
      /* Unused categories go last. */
      [...altlar].sort(
        (a, b) =>
          (a.sonKullanilan ?? Number.MAX_SAFE_INTEGER) -
          (b.sonKullanilan ?? Number.MAX_SAFE_INTEGER),
      ),
    ]);
}

/** Category management with two levels. Income and expense are separate trees. */
export default function KategoriAyarlariSayfasi() {
  const [tip, setTip] = useState<IslemTipi>("gider");

  const gruplar = useMemo(() => ustGruplara(kategoriler.filter((k) => k.tip === tip)), [tip]);

  return (
    <Sayfa
      baslik="Kategoriler"
      geri={{ href: "/ayarlar", etiket: "Ayarlar" }}
      ekleButonu={false}
      aksiyon={
        <Buton boy="sm">
          <Ikon ad="plus" />
          Ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-6">
        <SegmentliKontrol
          etiket="Kategori tipi"
          secenekler={TIP_SECENEKLERI}
          deger={tip}
          degistir={setTip}
          className="max-w-xs"
        />

        {gruplar.map(([ustGrup, altlar]) => (
          <ListeGrup key={`${tip}-${ustGrup}`} baslik={ustGrup}>
            {altlar.map((kategori) => (
              <ListeSatir
                key={kategori.id}
                tiklanabilir
                chevronlu
                sag={kategori.sonKullanilan === null ? <Rozet>Kullanılmadı</Rozet> : undefined}
              >
                <span className="block text-body">{kategori.ad}</span>
              </ListeSatir>
            ))}
          </ListeGrup>
        ))}

        <p className="pb-2 text-footnote text-[var(--label-2)]">
          Kullanılmış bir kategori silinemez, gizlenir: silinseydi ona bağlı geçmiş işlemler
          kategorisiz kalır ve geçmiş raporların sessizce değişirdi.
        </p>
      </div>
    </Sayfa>
  );
}
