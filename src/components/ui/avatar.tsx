import { basHarfler } from "@/components/layout/sidebar";
import { sinif } from "@/lib/sinif";

/**
 * Profil avatarı — memoji varsa o, yoksa baş harfler.
 *
 * 🔴 **Görsel React'ten GELMİYOR.** Zemin, `<html>` üstündeki
 * `--avatar-gorsel` değişkeninden okunuyor ve o değişkeni ilk boyamadan önce
 * çalışan bir betik yazıyor (`lib/avatar.ts`). Seçim React state'inde tutulsa
 * her açılışta önce baş harfler, sonra memoji çizilir ve avatar gözle görülür
 * biçimde takla atardı. Tema anahtarında da aynı karar verilmişti.
 *
 * Baş harfler `avatar-bas-harf` sınıfıyla işaretli: `globals.css` avatar
 * seçiliyken onları gizliyor. DOM her iki durumda da aynı — sunucu ile
 * istemci arasında uyuşmazlık üretecek bir dallanma yok.
 */
export function Avatar({
  ad,
  boy,
  className,
}: {
  /** Görünen ad — baş harfler bundan türetilir */
  ad: string;
  /** Tailwind boyut sınıfı, ör. `size-10` */
  boy: string;
  className?: string;
}) {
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
