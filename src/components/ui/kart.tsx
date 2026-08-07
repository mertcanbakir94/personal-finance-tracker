import type { HTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

/**
 * İçerik kartı — inset grouped yüzey. Radius 18 (iOS 26+), iç boşluk 20.
 * Grouped inversiyonu tokens.css'te: light'ta beyaz kart / gri zemin,
 * dark'ta #1C1C1E kart / siyah zemin.
 *
 * ⚠️ İçerik katmanı — Liquid Glass YOK (HIG: glass yalnız navigasyon/kontrol).
 * ⚠️ Kart içinde köşeli öğe varsa concentric radius: iç = 18 − padding.
 */
export function Kart({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={sinif("rounded-[18px] bg-[var(--bg-card)] p-5", className)} {...rest} />;
}
