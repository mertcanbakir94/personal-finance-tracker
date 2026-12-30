/** Account balance series derived from the snapshots. */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Hesap } from "./ornek-veri";
import type { Kurus } from "./para";
import { ayFmt } from "./zaman-serisi";

export interface Snapshot {
  tarih: string;
  deger: Kurus;
  fark: Kurus | null;
}

/** Moves an ISO date back by `ay` months in UTC. */
function ayGeri(iso: string, ay: number): string {
  const [y = 0, a = 1, g = 1] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, a - 1 - ay, g));
  const ayMetni = `${t.getUTCMonth() + 1}`.padStart(2, "0");
  const gunMetni = `${t.getUTCDate()}`.padStart(2, "0");
  return `${t.getUTCFullYear()}-${ayMetni}-${gunMetni}`;
}

function degerler(hesap: Hesap): number[] {
  const n = hesap.seri.length;
  const son = Number(hesap.bakiye);
  if (n < 2) return [son];

  const oncekiAy = Number(hesap.bakiye - hesap.fark);
  const hamOnceki = (hesap.seri[n - 2] ?? 0) * 100;
  const olcek = hamOnceki === 0 ? 1 : oncekiAy / hamOnceki;

  return hesap.seri.map((tlDegeri, i) => {
    if (i === n - 1) return son;
    if (i === n - 2) return oncekiAy;
    return Math.round(tlDegeri * 100 * olcek);
  });
}

export function hesapSnapshotlari(hesap: Hesap): Snapshot[] {
  const kurus = degerler(hesap);
  const n = kurus.length;

  return kurus.map((deger, i) => {
    const onceki = i === 0 ? null : (kurus[i - 1] ?? 0);
    return {
      tarih: ayGeri(hesap.sonSnapshot, n - 1 - i),
      deger: BigInt(Math.round(deger)),
      fark: onceki === null ? null : BigInt(Math.round(deger - onceki)),
    };
  });
}

/** Chart series in kuruş. */
export function hesapSerisi(hesap: Hesap): AlanNoktasi[] {
  return hesapSnapshotlari(hesap).map((s) => ({
    etiket: ayFmt.format(new Date(s.tarih)),
    deger: Number(s.deger),
  }));
}
