import type { Kurus } from "@/lib/para";
import {
  type Lot,
  lotTutari,
  type Pozisyon,
  SINIF_SIRASI,
  type SinifOzeti,
  VARLIK_SINIFI_ADI,
} from "@/lib/portfoy-veri";

/** Values derived from positions and lots. */

export interface PortfoyTuretilmis {
  fiyatliPozisyonlar: readonly Pozisyon[];
  fiyatsizPozisyonlar: readonly Pozisyon[];
  portfoyPiyasaDegeri: Kurus;
  portfoyMaliyeti: Kurus;
  portfoyKz: Kurus;
  portfoyKzOran: number;
  toplamTemettu: Kurus;
  sinifOzetleri: readonly SinifOzeti[];
  kzKatkisi: readonly { etiket: string; kazanc: number; kayip: number }[];
  yillikHareket: readonly { etiket: string; alis: number; satis: number; temettu: number }[];
  yatirimDagilimi: readonly { ad: string; deger: number }[];
  toplamYatirimDegeri: Kurus;
}

/** Profit and loss contribution as two series, so gains and losses have different colours. */
function kzKatkisiKur(fiyatli: readonly Pozisyon[]) {
  return [...fiyatli]
    .sort((a, b) => Number((b.kz ?? 0n) - (a.kz ?? 0n)))
    .map((p) => ({
      etiket: p.sembol,
      kazanc: Number(p.kz ?? 0n) > 0 ? Number(p.kz) : 0,
      kayip: Number(p.kz ?? 0n) < 0 ? Number(p.kz) : 0,
    }));
}

/** Buys, sells and dividends per year. Sells are negative. */
function yillikHareketKur(lotlar: readonly Lot[]) {
  const yillar = new Map<
    string,
    { etiket: string; alis: number; satis: number; temettu: number }
  >();

  for (const lot of [...lotlar].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    const yil = lot.tarih.slice(0, 4);
    const satir = yillar.get(yil) ?? { etiket: yil, alis: 0, satis: 0, temettu: 0 };

    const tutar = Number(lotTutari(lot));
    if (lot.islem === "temettu") satir.temettu += tutar;
    else if (lot.islem === "alis") satir.alis += tutar;
    else satir.satis -= tutar;

    yillar.set(yil, satir);
  }

  return [...yillar.values()];
}

function sinifOzetleriKur(pozisyonlar: readonly Pozisyon[]): SinifOzeti[] {
  return SINIF_SIRASI.map((sinif) => {
    const grup = pozisyonlar.filter((p) => p.sinif === sinif);
    const fiyatli = grup.filter((p) => p.deger !== null);
    return {
      sinif,
      pozisyonlar: grup,
      deger: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.deger ?? 0n), 0n),
      kz: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.kz ?? 0n), 0n),
    };
  }).filter((o) => o.pozisyonlar.length > 0);
}

export function portfoyTuret(
  pozisyonlar: readonly Pozisyon[],
  lotlar: readonly Lot[],
): PortfoyTuretilmis {
  const fiyatliPozisyonlar = pozisyonlar.filter((p) => p.deger !== null);

  const fiyatsizPozisyonlar = pozisyonlar.filter((p) => p.deger === null);

  const portfoyPiyasaDegeri = fiyatliPozisyonlar.reduce((t, p) => t + (p.deger ?? 0n), 0n);
  const portfoyMaliyeti = fiyatliPozisyonlar.reduce((t, p) => t + p.maliyet, 0n);
  const portfoyKz = portfoyPiyasaDegeri - portfoyMaliyeti;

  const sinifOzetleri = sinifOzetleriKur(pozisyonlar);

  const yatirimDagilimi = sinifOzetleri
    .filter((o) => o.deger !== null)
    .map((o) => ({ ad: VARLIK_SINIFI_ADI[o.sinif], deger: Number(o.deger ?? 0n) }))
    .sort((a, b) => b.deger - a.deger);

  return {
    fiyatliPozisyonlar,
    fiyatsizPozisyonlar,
    portfoyPiyasaDegeri,
    portfoyMaliyeti,
    portfoyKz,
    portfoyKzOran: portfoyMaliyeti === 0n ? 0 : Number(portfoyKz) / Number(portfoyMaliyeti),
    toplamTemettu: pozisyonlar.reduce((t, p) => t + p.temettu, 0n),
    sinifOzetleri,
    kzKatkisi: kzKatkisiKur(fiyatliPozisyonlar),
    yillikHareket: yillikHareketKur(lotlar),
    yatirimDagilimi,
    toplamYatirimDegeri: portfoyPiyasaDegeri,
  };
}
