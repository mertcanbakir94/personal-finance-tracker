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

/**
 * Yatırımın yazılacağı hesap.
 *
 * 🔴 NEDEN SERBEST METİN DEĞİL. Buradaki alan eskiden "Aracı kurum" adlı bir
 *    metin kutusuydu ve yazılan hiçbir yere gitmiyordu. Oysa şema
 *    `yatirim_islemleri.hesap_id`i `not null` istiyor: her işlem bir hesaba
 *    bağlı. Gerçek bir seçici olmadan kayıt MÜMKÜN DEĞİL.
 *
 * 🔴 HİÇ HESAP YOKSA AKIŞ KESİLMİYOR. İlk yatırımını ekleyen birini "önce
 *    Ayarlar'dan hesap aç" diye geri göndermek, yapmaya geldiği işi yarıda
 *    bıraktırır. Aynı yerde, tek alanla açılıyor; ad önerisi dolu geliyor.
 */

interface YatirimHesapSeciciProps {
  sinif: YatirimSinifi;
  /** Seçili hesap id'si — hiçbiri seçilmemişse `null`. */
  deger: string | null;
  degistir: (hesapId: string) => void;
}

export function YatirimHesapSecici({ sinif, deger, degistir }: YatirimHesapSeciciProps) {
  const [hesaplar, setHesaplar] = useState<YatirimHesabi[] | null>(null);
  const [yeniAd, setYeniAd] = useState(VARSAYILAN_HESAP_ADI[sinif]);
  const [olusturuluyor, setOlusturuluyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /*
   * `degistir` her render'da yeni kimlik alıyor. Doğrudan bağımlılığa
   * konsaydı etki her render'da yeniden çalışır ve hesap listesi sonsuz
   * çekilirdi; bastırma yorumu yazmak yerine referans sabitleniyor — böylece
   * etkinin gerçekten sıfır bağımlılığı oluyor ve kural dürüstçe sağlanıyor.
   */
  const degistirRef = useRef(degistir);
  degistirRef.current = degistir;

  useEffect(() => {
    let gecerli = true;
    yatirimHesaplariniGetir().then((liste) => {
      if (!gecerli) return;
      setHesaplar(liste);
      /* Tek hesap varsa seçtirmenin anlamı yok — kullanıcı adına seçiliyor. */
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
