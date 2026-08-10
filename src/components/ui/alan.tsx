import { type TextareaHTMLAttributes, useId } from "react";
import { sinif } from "@/lib/sinif";

interface AlanProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiket: string;
  /** Alanın altındaki tek satır — ne yazılacağını söyler */
  ipucu?: string;
  hata?: string;
}

/**
 * Çok satırlı metin alanı — her "Ekle" akışının açıklama/not alanı.
 *
 * 🔴 Neden `Girdi` değil: not bir kelime değil bir **cümle**.
 * *"Ağustos kirası, Eylül'de %25 zam gelecek"* tek satırlık bir input'ta
 * soldan kayarak kayboluyordu; kullanıcı yazdığının tamamını göremeyince
 * kısaltıyor, kısalttığı için de üç ay sonra ne demek istediğini anlamıyordu
 * (kullanıcı kararı 2026-08-10, `03-urun/akislar/ekle-akislari.md` teşhis #7).
 *
 * Varsayılan 3 satır. `resize-y`: kullanıcı isterse uzatabilir ama yatay
 * büyütemez — yatay büyüme sheet'in kenarını taşırıyor.
 *
 * Yükseklik `Girdi`nin `h-11`ini paylaşmıyor: sabit yükseklik yazılsaydı alan
 * 44px'e kilitlenir, tek satırlık input'a geri dönerdi. Bu yüzden `min-h`.
 */
export function Alan({ etiket, ipucu, hata, id, className, rows = 3, ...rest }: AlanProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const hataId = `${alanId}-hata`;
  const ipucuId = `${alanId}-ipucu`;

  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");

  return (
    <div className={className}>
      <label htmlFor={alanId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>
      <textarea
        id={alanId}
        rows={rows}
        aria-invalid={hata ? true : undefined}
        aria-describedby={aciklayan === "" ? undefined : aciklayan}
        className={sinif(
          "block w-full resize-y text-[var(--label)] placeholder:text-[var(--label-3)]",
          // 17px: 16'nın altında iOS Safari odakta sayfayı yakınlaştırır
          "min-h-[92px] rounded-ios-md bg-[var(--fill-3)] px-4 py-2.5 text-[17px] leading-[1.35]",
          "transition-[background-color] duration-[var(--sure-hizli)]",
          "hover:bg-[var(--hover-guclu)]",
          "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
          hata !== undefined && "outline-2 outline-[var(--red)]",
        )}
        {...rest}
      />
      {ipucu && (
        <p id={ipucuId} className="mt-1.5 text-footnote text-[var(--label-2)]">
          {ipucu}
        </p>
      )}
      {hata && (
        <p id={hataId} className="mt-1.5 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </div>
  );
}
