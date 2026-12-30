"use client";

import { useEffect, useRef, useState } from "react";
import { SecimListesi } from "@/components/form/secim";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { yatirimHesabiOlustur, yatirimHesaplariniGetir } from "@/features/yatirimlar/actions";
import {
  VARSAYILAN_HESAP_ADI,
  type YatirimHesabi,
  type YatirimSinifi,
} from "@/features/yatirimlar/tipler";

/** Account selector for investments. */

interface YatirimHesapSeciciProps {
  sinif: YatirimSinifi;
  deger: string | null;
  degistir: (hesapId: string) => void;
}

export function YatirimHesapSecici({ sinif, deger, degistir }: YatirimHesapSeciciProps) {
  const [hesaplar, setHesaplar] = useState<YatirimHesabi[] | null>(null);
  const [yeniAd, setYeniAd] = useState(VARSAYILAN_HESAP_ADI[sinif]);
  const [olusturuluyor, setOlusturuluyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const degistirRef = useRef(degistir);
  degistirRef.current = degistir;

  useEffect(() => {
    let gecerli = true;
    yatirimHesaplariniGetir().then((liste) => {
      if (!gecerli) return;
      setHesaplar(liste);
      const tek = liste.length === 1 ? liste[0] : undefined;
      if (tek) degistirRef.current(tek.id);
    });
    return () => {
      gecerli = false;
    };
  }, []);

  const olustur = async () => {
    setOlusturuluyor(true);
    setHata(null);
    const sonuc = await yatirimHesabiOlustur(yeniAd, sinif);
    setOlusturuluyor(false);

    if (sonuc.hata !== undefined || sonuc.id === undefined) {
      setHata(sonuc.hata ?? "Hesap oluşturulamadı.");
      return;
    }
    setHesaplar([{ id: sonuc.id, ad: yeniAd.trim(), tip: sinif }]);
    degistir(sonuc.id);
  };

  if (hesaplar === null) {
    return <p className="text-footnote text-[var(--label-2)]">Hesaplar yükleniyor…</p>;
  }

  if (hesaplar.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-footnote text-[var(--label-2)]">
          Yatırım hesabın yok. Pozisyonlar bir hesaba bağlı tutuluyor — şimdi açabilirsin.
        </p>
        <Girdi
          etiket="Hesap adı"
          value={yeniAd}
          onChange={(o) => setYeniAd(o.target.value)}
          autoComplete="off"
        />
        {hata !== null && <p className="text-footnote text-[var(--red-metin)]">{hata}</p>}
        <Buton gorunum="renkli" boy="sm" onClick={olustur} disabled={olusturuluyor}>
          {olusturuluyor ? "Açılıyor…" : "Hesabı aç"}
        </Buton>
      </div>
    );
  }

  return (
    <SecimListesi
      secenekler={hesaplar.map((h) => ({ deger: h.id, etiket: h.ad }))}
      deger={deger}
      degistir={degistir}
      etiket="Hesap"
    />
  );
}
