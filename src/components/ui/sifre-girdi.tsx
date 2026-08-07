"use client";

import { type InputHTMLAttributes, useId, useState } from "react";
import { Ikon } from "@/components/ikon";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { sinif } from "@/lib/sinif";

interface SifreGirdiProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  etiket: string;
  hata?: string;
}

/**
 * Şifre girdisi — göster/gizle ikonlu.
 *
 * `autocomplete` tüketiciden gelir (giriş formunda `current-password`);
 * şifre yöneticileri bunu bekler.
 */
export function SifreGirdi({ etiket, hata, id, className, ...rest }: SifreGirdiProps) {
  const [gorunur, setGorunur] = useState(false);
  const otoId = useId();
  const girdiId = id ?? otoId;
  const hataId = `${girdiId}-hata`;

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590] md:text-mac-body">
        {etiket}
      </label>

      <div className="relative">
        <input
          id={girdiId}
          type={gorunur ? "text" : "password"}
          aria-invalid={hata ? true : undefined}
          aria-describedby={hata ? hataId : undefined}
          className={sinif(
            GIRDI_SINIF,
            "pr-12 md:pr-8",
            hata !== undefined && "outline-2 outline-[var(--red)]",
          )}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setGorunur((g) => !g)}
          aria-label={gorunur ? "Şifreyi gizle" : "Şifreyi göster"}
          aria-pressed={gorunur}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-ios-md text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] hover:text-[var(--label)] md:w-8"
        >
          <Ikon ad={gorunur ? "eye-crossed" : "eye"} boy={18} />
        </button>
      </div>

      {hata && (
        <p id={hataId} className="mt-1.5 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </div>
  );
}
