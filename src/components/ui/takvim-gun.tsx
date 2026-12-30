import { sinif } from "@/lib/sinif";
import { gunTamEtiketi } from "@/lib/takvim";

interface TakvimGunProps {
  /** Day of the month; `null` for an empty cell. */
  gun: number | null;
  iso: string | null;
  secili: boolean;
  bugun: boolean;
  odakli: boolean;
  devreDisi?: boolean;
  sec: (iso: string) => void;
}

export function TakvimGun({
  gun,
  iso,
  secili,
  bugun,
  odakli,
  devreDisi = false,
  sec,
}: TakvimGunProps) {
  if (gun === null || iso === null) return <td className="p-0" />;

  return (
    <td className="p-0">
      <button
        type="button"
        onClick={() => sec(iso)}
        disabled={devreDisi}
        tabIndex={odakli ? 0 : -1}
        data-takvim-gun={iso}
        aria-label={gunTamEtiketi(iso)}
        aria-pressed={secili}
        aria-current={bugun ? "date" : undefined}
        className="grid h-11 w-full place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--blue)]"
      >
        <span
          aria-hidden
          className={sinif(
            "num grid size-[34px] max-w-full place-items-center rounded-full sm:size-[38px]",
            "text-[17px] leading-[22px] sm:text-[20px] sm:leading-[24px]",
            "transition-colors duration-[var(--sure-hizli)]",
            secili && bugun && "bg-[var(--blue-aksiyon)] font-[590] text-white",
            secili && !bugun && "bg-[var(--label)] font-[590] text-[var(--bg-card)]",
            !secili && bugun && "bg-[var(--tab-secim)] tracking-[-0.45px] text-[var(--blue-metin)]",
            !secili && !bugun && devreDisi && "tracking-[-0.45px] text-[var(--label-3)]",
            !secili &&
              !bugun &&
              !devreDisi &&
              "tracking-[-0.45px] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
          )}
        >
          {gun}
        </span>
      </button>
    </td>
  );
}
