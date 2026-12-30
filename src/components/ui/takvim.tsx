"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { TakvimHafta } from "@/components/ui/takvim-hafta";
import { bugunIso } from "@/lib/bicimle";
import {
  type AyYil,
  ayEkle,
  ayGunSayisi,
  ayIzgarasi,
  ayYilEtiketi,
  gunEkle,
  HAFTA_GUNLERI,
  IZGARA_HAFTA,
  isoAyristir,
  isoYap,
} from "@/lib/takvim";

/** Cell height, equal to the touch target of `TakvimGun`. */
const HUCRE = 44;

const OK_SINIF = [
  "grid size-11 place-items-center rounded-full text-[var(--blue-metin)]",
  "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
].join(" ");

const ayinAyniGunu = ({ yil, ay }: AyYil, gun: number): string =>
  isoYap(yil, ay, Math.min(gun, ayGunSayisi(yil, ay)));

const OK_ADIMI: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

interface TakvimProps {
  deger: string | null;
  degistir: (iso: string) => void;
  etiketId: string;
  enGec?: string;
}

export function Takvim({ deger, degistir, etiketId, enGec }: TakvimProps) {
  const bugun = bugunIso();

  const sinira = (iso: string) => (enGec !== undefined && iso > enGec ? enGec : iso);

  const [gorunen, setGorunen] = useState<AyYil>(() => {
    const p = isoAyristir(sinira(deger ?? bugun));
    return {
      yil: p?.yil ?? new Date().getFullYear(),
      ay: p?.ay ?? new Date().getMonth() + 1,
    };
  });

  const [odakIso, setOdakIso] = useState(() => sinira(deger ?? bugun));
  const klavyeIle = useRef(false);

  useEffect(() => {
    if (!klavyeIle.current) return;
    klavyeIle.current = false;
    document
      .querySelector<HTMLButtonElement>(`[data-takvim-gun="${CSS.escape(odakIso)}"]`)
      ?.focus();
  }, [odakIso]);

  const odagaGit = (hedef: string) => {
    const iso = sinira(hedef);
    const p = isoAyristir(iso);
    if (!p) return;
    klavyeIle.current = true;
    setOdakIso(iso);
    if (p.yil !== gorunen.yil || p.ay !== gorunen.ay) setGorunen({ yil: p.yil, ay: p.ay });
  };

  const ayaGit = (fark: number) => {
    const yeni = ayEkle(gorunen, fark);
    setGorunen(yeni);
    const p = isoAyristir(odakIso);
    setOdakIso(sinira(ayinAyniGunu(yeni, p?.gun ?? 1)));
  };

  const tusaBas = (o: KeyboardEvent<HTMLTableElement>) => {
    const adim = OK_ADIMI[o.key];
    if (adim !== undefined) {
      o.preventDefault();
      odagaGit(gunEkle(odakIso, adim));
      return;
    }

    const p = isoAyristir(odakIso);
    if (!p) return;

    if (o.key === "PageUp" || o.key === "PageDown") {
      o.preventDefault();
      odagaGit(ayinAyniGunu(ayEkle(p, o.key === "PageUp" ? -1 : 1), p.gun));
      return;
    }

    if (o.key === "Home" || o.key === "End") {
      o.preventDefault();
      const haftaIci = (new Date(p.yil, p.ay - 1, p.gun).getDay() + 6) % 7;
      odagaGit(gunEkle(odakIso, o.key === "Home" ? -haftaIci : 6 - haftaIci));
    }
  };

  const izgara = ayIzgarasi(gorunen.yil, gorunen.ay);
  const onceki = ayEkle(gorunen, -1);
  const sonraki = ayEkle(gorunen, 1);
  const sonrakiKapali = enGec !== undefined && isoYap(sonraki.yil, sonraki.ay, 1) > enGec;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span aria-live="polite" className="pl-2 text-subhead font-[590] sm:text-body">
          {ayYilEtiketi(gorunen.yil, gorunen.ay)}
        </span>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => ayaGit(-1)}
            aria-label={`Önceki ay, ${ayYilEtiketi(onceki.yil, onceki.ay)}`}
            className={OK_SINIF}
          >
            <Ikon ad="angle-left" boy={17} />
          </button>
          <button
            type="button"
            onClick={() => ayaGit(1)}
            disabled={sonrakiKapali}
            aria-label={`Sonraki ay, ${ayYilEtiketi(sonraki.yil, sonraki.ay)}`}
            className={`${OK_SINIF} disabled:text-[var(--label-3)] disabled:hover:bg-transparent`}
          >
            <Ikon ad="angle-right" boy={17} />
          </button>
        </div>
      </div>

      <div style={{ minHeight: `${IZGARA_HAFTA * HUCRE}px` }}>
        <table
          aria-labelledby={etiketId}
          onKeyDown={tusaBas}
          className="w-full table-fixed border-collapse"
        >
          <thead>
            <tr>
              {HAFTA_GUNLERI.map((g) => (
                <th
                  key={g.tam}
                  scope="col"
                  abbr={g.tam}
                  className="h-5 text-[11px] font-[590] text-[var(--label-3)] sm:text-[13px]"
                >
                  {g.kisa}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {izgara.map((hafta, i) => (
              <TakvimHafta
                key={`${gorunen.yil}-${gorunen.ay}-${hafta.find((g) => g !== null) ?? i}`}
                hafta={hafta}
                yil={gorunen.yil}
                ay={gorunen.ay}
                seciliIso={deger}
                bugunIso={bugun}
                odakIso={odakIso}
                enGec={enGec}
                sec={degistir}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
