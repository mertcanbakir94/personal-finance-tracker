import { TakvimGun } from "@/components/ui/takvim-gun";
import { isoYap } from "@/lib/takvim";

interface TakvimHaftaProps {
  /** Yedi hücre; `null` ay dışı. `ayIzgarasi()`'nın bir satırı. */
  hafta: readonly (number | null)[];
  yil: number;
  /** 1–12 */
  ay: number;
  seciliIso: string | null;
  bugunIso: string;
  /** Izgaranın tek sekme durağının ISO'su — gezici tabindex. */
  odakIso: string;
  /** Seçilebilecek en geç gün (dahil); verilmezse sınır yok. */
  enGec?: string;
  sec: (iso: string) => void;
}

/**
 * 🧬 MOLEKÜL — bir hafta satırı. Figma `_Week` (338×38) karşılığı.
 *
 * Tek işi var: gün numarasını ISO'ya çevirip yedi atomu dizmek. Atom hangi ayda
 * olduğunu bilmiyor (yalnızca kendi gününü ve ISO'sunu biliyor), organizma tek
 * tek hücreyle uğraşmıyor — ay bağlamı bu katmanda kapanıyor.
 *
 * `<tr>` dönüyor çünkü takvim gerçek bir `<table role="grid">`: hafta satırı
 * tablo satırının ta kendisi. `div`lerle kurulmuş bir ızgarada ekran okuyucu
 * "3. satır, 5. sütun, Cuma" bağlamını üretemiyor.
 */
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
            /* Boş hücrenin ISO'su yok; sütun indeksi satır içinde kararlı
               ve tek anahtar adayı. */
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
