import { basHarfler } from "@/components/layout/sidebar";
import { sinif } from "@/lib/sinif";

/**
 * Profile avatar: image or initials. The image comes from the `--avatar-gorsel` CSS variable, so
 * it is correct on the first paint.
 */
export function Avatar({ ad, boy, className }: { ad: string; boy: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={sinif(
        "avatar-gorsel grid shrink-0 place-items-center overflow-hidden rounded-full",
        "bg-[var(--fill-2)] font-[590] text-[var(--label)]",
        boy,
        className,
      )}
    >
      <span className="avatar-bas-harf">{basHarfler(ad)}</span>
    </span>
  );
}
