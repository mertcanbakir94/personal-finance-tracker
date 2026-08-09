"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import {
  GRUP_ADI,
  GRUP_TIPLERI,
  HESAP_TIPI_ADI,
  HESAP_TIPI_IKONU,
  type HesapGrubu,
  type HesapTipi,
} from "@/config/taksonomi";
import { sinif } from "@/lib/sinif";

/**
 * 11 tipin hepsini tek düz liste yapmak kararsızlık üretiyordu
 * (kullanici-akislari.md §1). Artık kullanıcı önce grubu seçiyor ("Ekle"
 * modalında), forma yalnızca o grubun tipleri geliyor — cüzdanda 2, giderde 3,
 * yatırımda 6 seçenek. "Diğer" katmanına gerek kalmadı.
 */

const PARA_BIRIMLERI = ["TRY", "USD", "EUR", "XAU_GRAM"] as const;
const PARA_BIRIMI_ADI: Record<(typeof PARA_BIRIMLERI)[number], string> = {
  TRY: "₺ Türk lirası",
  USD: "$ Dolar",
  EUR: "€ Euro",
  XAU_GRAM: "Gram altın",
};

/** Bugünün ISO tarihi — `<input type="date">` yalnızca bu biçimi kabul eder. */
function bugun(): string {
  const d = new Date();
  const ay = `${d.getMonth() + 1}`.padStart(2, "0");
  const gun = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${ay}-${gun}`;
}

/**
 * A1 — kritik yolun 3. adımı. İlk hesap eklenmezse kullanıcı boş Özet'e bakıp
 * kapatır; hedef **ilk rakamı 5 dakikada** görmek.
 *
 * ⚠️ Açılış bakiyesinin tarihi zorunlu ama **varsayılanı bugün** — en sık durum
 * sıfır tıklamalı olmalı, kullanıcıya tarih seçtirme.
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de `hesaplar` satırı ve ilk `bakiye_snapshotlari`
 * kaydı tek Server Action'da yazılacak; geçmiş tarihli açılış kendi tarihine
 * yazılır, arada kalan günler carry-forward ile dolar.
 */
export function HesapEkleSheet({
  acik,
  grup,
  kapat,
}: {
  acik: boolean;
  grup: HesapGrubu;
  kapat: () => void;
}) {
  const tipler = GRUP_TIPLERI[grup];
  // biome-ignore lint/style/noNonNullAssertion: her grubun en az bir tipi var
  const [tip, setTip] = useState<HesapTipi>(tipler[0]!);
  const [paraBirimi, setParaBirimi] = useState<string>("TRY");
  const [ad, setAd] = useState("");

  /*
   * Grup değişince seçili tip o gruba ait olmayabilir — sheet aynı bileşen
   * örneğini paylaştığı için durum taşınıyor. Render sırasında düzeltmek,
   * kullanıcıya bir kare yanlış seçim göstermekten iyi.
   */
  const gecerliTip = tipler.includes(tip) ? tip : tipler[0];

  const cip = (t: HesapTipi) => (
    <button
      key={t}
      type="button"
      onClick={() => setTip(t)}
      aria-pressed={gecerliTip === t}
      className={sinif(
        "flex min-h-11 items-center gap-2 rounded-ios-md px-3 text-subhead font-[590]",
        "transition-colors duration-[var(--sure-hizli)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        gecerliTip === t
          ? "bg-[var(--blue-aksiyon)] text-white"
          : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
      )}
    >
      <Ikon ad={HESAP_TIPI_IKONU[t]} boy={16} />
      {HESAP_TIPI_ADI[t]}
    </button>
  );

  return (
    <Sheet acik={acik} kapat={kapat} baslik={`${GRUP_ADI[grup]} ekle`}>
      <div className="flex flex-col gap-5">
        <Girdi
          etiket="Hesap adı"
          placeholder="Garanti vadesiz"
          value={ad}
          onChange={(o) => setAd(o.target.value)}
          autoComplete="off"
        />

        <fieldset>
          <legend className="mb-2 text-subhead font-[590]">Tip</legend>
          {/* Yalnızca seçilen grubun tipleri — "Diğer" katmanına gerek yok */}
          <div className="flex flex-wrap gap-2">{tipler.map(cip)}</div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-subhead font-[590]">Para birimi / enstrüman</legend>
          <div className="flex flex-wrap gap-2">
            {PARA_BIRIMLERI.map((pb) => (
              <button
                key={pb}
                type="button"
                onClick={() => setParaBirimi(pb)}
                aria-pressed={paraBirimi === pb}
                className={sinif(
                  "min-h-11 rounded-ios-md px-3 text-subhead font-[590]",
                  "transition-colors duration-[var(--sure-hizli)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  paraBirimi === pb
                    ? "bg-[var(--blue-aksiyon)] text-white"
                    : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
                )}
              >
                {PARA_BIRIMI_ADI[pb]}
              </button>
            ))}
          </div>
        </fieldset>

        <Girdi etiket="Kurum" placeholder="Garanti BBVA" autoComplete="off" />

        <div className="flex gap-3">
          <Girdi
            etiket="Açılış bakiyesi"
            inputMode="decimal"
            placeholder="0,00"
            className="flex-1"
            autoComplete="off"
          />
          {/* Varsayılan bugün: en sık durum sıfır tıklamalı olsun */}
          <Girdi etiket="Tarihi" type="date" defaultValue={bugun()} className="flex-1" />
        </div>

        <p className="text-footnote text-[var(--label-2)]">
          Geçmiş bir tarih girersen net servet grafiği o güne kadar geriye çizilir. O aralıkta eksik
          fiyat varsa Ayarlar → Fiyatlar'da listelenir.
        </p>

        {/* Yapışkan değil: cam zeminin üstüne opak bant materyali bölüyordu */}
        <div className="pt-1">
          <Buton boy="lg" className="w-full" disabled={ad.trim() === ""} onClick={kapat}>
            Hesabı ekle
          </Buton>
        </div>
      </div>
    </Sheet>
  );
}
