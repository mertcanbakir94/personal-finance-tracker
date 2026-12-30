"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { Buton } from "@/components/ui/buton";
import { ListeGrup } from "@/components/ui/liste";
import { Uyari } from "@/components/ui/uyari";
import { tumVeriyiSifirla } from "@/features/veri/actions";
import { type SifirlamaOzeti, sifirlanacakSatir } from "@/features/veri/tipler";

/** Resets all data after a confirmation alert. */

/** Count and noun, skipping zero counts. */
function kalem(sayi: number, ad: string): string | null {
  return sayi === 0 ? null : `${sayi.toLocaleString("tr-TR")} ${ad}`;
}

/** Turkish list format: "A", "A ve B", "A, B ve C". */
function veyleBirlestir(parcalar: readonly string[]): string {
  if (parcalar.length <= 1) return parcalar.join("");
  return `${parcalar.slice(0, -1).join(", ")} ve ${parcalar[parcalar.length - 1]}`;
}

export function SifirlaKarti({ ozet }: { ozet: SifirlamaOzeti }) {
  const bildir = useBildirim();
  const [acik, setAcik] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const bosHesap = sifirlanacakSatir(ozet) === 0;

  const dokum = veyleBirlestir(
    [
      kalem(ozet.hesap, "hesap"),
      kalem(ozet.islem, "işlem"),
      kalem(ozet.bakiyeKaydi, "bakiye kaydı"),
      kalem(ozet.yatirimIslemi, "yatırım işlemi"),
    ].filter((s): s is string => s !== null),
  );

  const kapat = () => {
    setHata(null);
    setAcik(false);
  };

  const sifirla = async () => {
    setCalisiyor(true);
    setHata(null);
    const sonuc = await tumVeriyiSifirla();
    setCalisiyor(false);

    /* Errors stay inside the alert so the user can retry. */
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }

    kapat();
    bildir({
      ton: "uyari",
      baslik: "Tüm veri sıfırlandı",
      aciklama: "Hesabın artık boş. Yeni hesap ekleyerek başlayabilirsin.",
    });
  };

  return (
    <>
      <ListeGrup
        baslik="Sıfırla"
        dipnot="Yalnızca senin verin gider. Alt kullanıcıların hesapları yerinde kalır; enstrüman listesi ile fiyat geçmişi de piyasa verisi olduğu için durur."
      >
        <div className="flex flex-col gap-3 px-5 py-4">
          <p className="text-footnote text-[var(--label-2)]">
            {bosHesap
              ? "Silinecek bir şey yok. Hesabın zaten boş."
              : "Hesapların, işlemlerin, bakiye geçmişin ve yatırım defterin silinir. Geri alamazsın; istersen önce yukarıdan dışa aktar."}
          </p>
          <Buton
            gorunum="yikici"
            className="self-start"
            disabled={bosHesap}
            onClick={() => setAcik(true)}
          >
            <Ikon ad="trash" />
            Tüm veriyi sıfırla
          </Buton>
        </div>
      </ListeGrup>

      {/* The alert is not rendered when there is nothing to delete. */}
      {!bosHesap && (
        <Uyari
          acik={acik}
          kapat={kapat}
          yikici
          baslik={`${dokum} silinsin mi?`}
          mesaj="Hesabında hiçbir kayıt kalmaz. Geri alamazsın."
          onayEtiketi="Sıfırla"
          calisiyorEtiketi="Siliniyor…"
          calisiyor={calisiyor}
          hata={hata}
          onayla={sifirla}
        />
      )}
    </>
  );
}
