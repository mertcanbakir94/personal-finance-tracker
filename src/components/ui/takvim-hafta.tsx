import { TakvimGun } from "@/components/ui/takvim-gun";
import { isoYap } from "@/lib/takvim";

interface TakvimHaftaProps {
  /** Seven cells: one row of `ayIzgarasi()`. */
  hafta: readonly (number | null)[];
  yil: number;
  /** 1-12 */
  ay: number;
  seciliIso: string | null;
  bugunIso: string;
  odakIso: string;
  enGec?: string;
  sec: (iso: string) => void;
}

export function TakvimHafta({
  hafta,
  yil,
  ay,
  seciliIso,
  bugunIso,
  odakIso,
  enGec,
  sec,
}: TakvimHaftaProps) {
  return (
    <tr>
      {hafta.map((gun, sutun) => {
        const iso = gun === null ? null : isoYap(yil, ay, gun);
        return (
          <TakvimGun
            key={iso ?? `bos-${sutun}`}
            gun={gun}
            iso={iso}
            secili={iso !== null && iso === seciliIso}
            bugun={iso === bugunIso}
            odakli={iso === odakIso}
            devreDisi={iso !== null && enGec !== undefined && iso > enGec}
            sec={sec}
          />
        );
      })}
    </tr>
  );
}
