import type { ButtonHTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

type ButonGorunum = "dolgulu" | "renkli" | "duz" | "yikici";
type ButonBoy = "sm" | "md" | "lg";

interface ButonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  gorunum?: ButonGorunum;
  boy?: ButonBoy;
}

/*
 * Renkler aksiyon ailesinden: Apple'ın ham #0088FF'i beyaz metin altında
 * 3,52:1 verir ve AA'dan geçmez. Ölçümler docs/design-system.md §13.3.
 *
 * Hover'da SADECE dolgulu ve yıkıcı zemin değiştirir, o da yalnızca light
 * mode'da. Accent metinli varyantlarda (renkli/düz) zemin açılırsa metin
 * AA'nın altına düşüyor — oradaki geri bildirim hareketle veriliyor (§Hareket).
 */
const GORUNUM: Record<ButonGorunum, string> = {
  dolgulu: "bg-[var(--blue-aksiyon)] text-white hover:bg-[var(--blue-aksiyon-hover)]",
  renkli: "bg-[color-mix(in_srgb,var(--blue)_15%,transparent)] text-[var(--blue-metin)]",
  duz: "bg-transparent text-[var(--blue-metin)]",
  yikici: "bg-[var(--red-aksiyon)] text-white hover:bg-[var(--red-aksiyon-hover)]",
};

/*
 * Mobil: iOS boyları (HIG dokunma hedefi min 44 — sm yalnız ikincil,
 * yoğun bağlamlar için). Masaüstü: macOS yoğunluğu — Figma birinci el:
 * Global/Height 24 · Button/Padding-Horizontal 16 · Button/Radius 6.
 * sm ve md masaüstünde aynı yüksekliğe iner (macOS'ta tek regular boy var);
 * lg belirgin CTA olarak 32'ye iner.
 */
/*
 * Boy YALNIZCA mobilde ayrışır. macOS'ta Apple'ın tek bir push button
 * yüksekliği var: macOS 27 kitindeki Buttons bileşen setinde Size diye bir
 * özellik yok ve 72 varyantın hepsi 24pt (yatay dolgu 16, dikey dolgu 0,
 * radius 6, etiket 13/16). Bu yüzden üçü de masaüstünde 24'e iner —
 * masaüstünde üç ayrı buton yüksekliği uydurmak Apple'a aykırı olurdu.
 */
const BOY: Record<ButonBoy, string> = {
  sm: "h-8 rounded-ios-sm px-3 text-subhead md:h-mac-control md:rounded-mac md:px-4 md:text-mac-body",
  md: "h-11 rounded-ios-md px-4 text-body md:h-mac-control md:rounded-mac md:px-4 md:text-mac-body",
  lg: "h-[50px] rounded-ios-md px-5 text-body md:h-mac-control md:rounded-mac md:px-4 md:text-mac-body",
};

/*
 * İkon ölçüsü butonun sorumluluğu, çağıranın değil: 24'lük bir macOS
 * butonunda 18px ikon, etiketin 16px satır kutusundan bile büyük kalıp
 * kontrolü tıka basa doldurur. Mobilde buton 44 olduğu için 18 rahat durur.
 */
const IKON = "[&>svg]:size-[18px] md:[&>svg]:size-[14px]";

/** Apple buton — filled / tinted / plain / destructive. */
export function Buton({
  gorunum = "dolgulu",
  boy = "md",
  className,
  type = "button",
  ...rest
}: ButonProps) {
  return (
    <button
      type={type}
      className={sinif(
        "inline-flex shrink-0 select-none items-center justify-center gap-2 font-[590]",
        // transform + background: ikisi de compositor dostu; layout'a dokunmaz
        "transition-[background-color,transform,box-shadow] duration-[var(--sure-hizli)] ease-ios",
        "hover:-translate-y-px hover:shadow-[0_2px_8px_rgb(0_0_0/0.16)]",
        "active:translate-y-0 active:scale-[0.97] active:shadow-none active:opacity-80",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        "disabled:pointer-events-none disabled:opacity-40",
        GORUNUM[gorunum],
        BOY[boy],
        IKON,
        className,
      )}
      {...rest}
    />
  );
}
