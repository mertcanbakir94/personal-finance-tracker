"use client";

import { useEffect } from "react";

interface TemaRengiProps {
  acik: string;
  koyu: string;
}

/**
 * `theme-color`'ı EFEKTİF temayla eşitler — status bar rengi için.
 *
 * SORUN: statik `theme-color` meta'ları `prefers-color-scheme` medya sorgusuna
 * bağlı, yani SİSTEM temasını okuyorlar. Oysa bu uygulamada tema `data-tema`
 * ile zorlanabiliyor. Ölçüldü: sistem koyuyken kullanıcı açık temayı seçince
 * sayfa açık oluyor ama status bar `#1f1f31` (koyu) kalıyordu.
 *
 * ÇÖZÜM: medyasız bir meta'yı `<head>`'in EN BAŞINA koymak. Tarayıcı belgedeki
 * ilk eşleşen `theme-color`'ı kullanır; medyasız meta her koşulda eşleştiği
 * için o kazanır ve burada efektif temaya göre güncellenir.
 *
 * JS çalışmazsa statik medyalı ikili devrede kalır ve sistem temasına göre
 * doğru davranır — kademeli geliştirme.
 *
 * Destek notu: Android Chrome ve iOS Safari `theme-color`'ı kullanır. Masaüstü
 * Chrome kullanmaz (pencere çerçevesi işletim sisteminin); orada bu bileşen
 * zararsız biçimde etkisiz kalır.
 */
export function TemaRengi({ acik, koyu }: TemaRengiProps) {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    // En başa: ilk eşleşen kazanır
    document.head.prepend(meta);

    const sistemKoyu = window.matchMedia("(prefers-color-scheme: dark)");

    const guncelle = () => {
      const secim = document.documentElement.dataset.tema;
      const koyuMu = secim ? secim === "koyu" : sistemKoyu.matches;
      meta.content = koyuMu ? koyu : acik;
    };

    guncelle();

    // Kullanıcı anahtara dokununca `data-tema` değişir
    const gozlemci = new MutationObserver(guncelle);
    gozlemci.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-tema"],
    });
    // Seçim yokken sistem teması değişebilir
    sistemKoyu.addEventListener("change", guncelle);

    return () => {
      gozlemci.disconnect();
      sistemKoyu.removeEventListener("change", guncelle);
      meta.remove();
    };
  }, [acik, koyu]);

  return null;
}
