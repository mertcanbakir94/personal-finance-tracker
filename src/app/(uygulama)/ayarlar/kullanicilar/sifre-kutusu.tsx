"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";

/**
 * Tek seferlik şifre kutusu.
 *
 * 🔴 Şifre **bir kez** gösterilir ve saklanmaz. Yeniden gösterilebilseydi
 * veritabanında düz metin ya da geri döndürülebilir biçimde durması gerekirdi;
 * kaybolduğunda tek yol yeni şifre atamak.
 *
 * Kutu uyarı tonunda ve seçilebilir bir `<code>`. Sıradan bir metin satırı
 * olsaydı "bu bir daha gösterilmeyecek" cümlesi göz tarafından atlanırdı —
 * bedeli de kullanıcının hesabına hiç girememesi olurdu.
 *
 * Şifre elden iletilir; uygulama mail atmıyor, atmayacak (akış dokümanı §11).
 */
export function SifreKutusu({ sifre, bitir }: { sifre: string; bitir: () => void }) {
  const [kopyalandi, setKopyalandi] = useState(false);

  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(sifre);
      setKopyalandi(true);
    } catch {
      /* Pano izni yoksa sessizce başarı gösterme: şifre zaten `select-all` bir
         <code> içinde, elle seçilip kopyalanabilir. Buton "Kopyalandı"ya
         dönmediği için yanlış bir başarı sinyali de verilmiyor. */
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
