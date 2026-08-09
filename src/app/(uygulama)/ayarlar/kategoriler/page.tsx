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

/** Üst gruba göre kümele; grup sırası Türkçe alfabetik, içerik son kullanıma göre. */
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
      /*
       * Hiç kullanılmamışlar sona. `sonKullanilan` küçükse yakın zamanda
       * kullanılmış demek; null'u MAX_SAFE_INTEGER saymak ikisini tek
       * karşılaştırmada topluyor.
       */
      [...altlar].sort(
        (a, b) =>
          (a.sonKullanilan ?? Number.MAX_SAFE_INTEGER) -
          (b.sonKullanilan ?? Number.MAX_SAFE_INTEGER),
      ),
    ]);
}

/**
 * Kategori yönetimi — iki seviye: üst grup → kategori.
 *
 * 🔴 Gelir ve gider AYRI ağaçlar, tek liste değil. "Maaş" ile "Market" aynı
 * seçicide görünseydi işlem girerken yanlış tarafı seçmek bir dokunuş
 * uzaklıkta olurdu; A7'nin <5 saniye hedefi de zaten yanlış seçimi düzeltmeye
 * giderdi.
 *
 * 🔴 Silme yerine **gizleme** (Faz 2): silinen kategoriye bağlı geçmiş
 * işlemler kategorisiz kalır ve geçmiş raporlar sessizce değişir. Hiç
 * kullanılmamış bir kategori ise güvenle silinebilir — rozet tam da bu ikisini
 * ayırt etmek için var.
 */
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
        {/*
          Segment kartların DIŞINDA: bir kartın içine girseydi kendisi de bir
          ayar satırı gibi okunurdu, oysa aşağıdaki bütün kartların neyi
          gösterdiğini o belirliyor.
        */}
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
