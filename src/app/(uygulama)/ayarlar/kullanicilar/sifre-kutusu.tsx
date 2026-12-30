"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";

/** One-time password box. The password is shown once and never stored. */
export function SifreKutusu({ sifre, bitir }: { sifre: string; bitir: () => void }) {
  const [kopyalandi, setKopyalandi] = useState(false);

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(sifre);
      setKopyalandi(true);
    } catch {
      /* Without clipboard permission the button does not report success; the password can still
         be selected. */
      setKopyalandi(false);
    }
  };

  return (
    <div className="rounded-ios-md bg-[color-mix(in_srgb,var(--orange)_15%,transparent)] p-4">
      <p className="mb-1 flex items-center gap-2 text-subhead font-[590] text-[var(--orange-metin)]">
        <Ikon ad="triangle-warning" boy={16} />
        Bu şifre bir daha gösterilmeyecek
      </p>
      <p className="mb-3 text-footnote text-[var(--label-2)]">
        Şimdi kopyala ve elden ilet. Kaybolursa yenisini atamaktan başka yol yok.
      </p>
      <code className="num block select-all break-all rounded-ios-sm bg-[var(--bg-card)] px-3 py-2 text-body">
        {sifre}
      </code>
      <div className="mt-3 flex gap-2">
        <Buton boy="sm" gorunum="renkli" onClick={kopyala}>
          <Ikon ad={kopyalandi ? "check" : "copy"} />
          {kopyalandi ? "Kopyalandı" : "Kopyala"}
        </Buton>
        <Buton boy="sm" onClick={bitir}>
          Bitti
        </Buton>
      </div>
    </div>
  );
}
