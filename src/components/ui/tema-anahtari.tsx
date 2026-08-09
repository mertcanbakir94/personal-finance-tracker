"use client";

import { useEffect, useState } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";
import { kayitliTema, temayiUygula } from "@/lib/tema";

/**
 * Tema anahtarı — yalnızca ikon, etiketsiz.
 *
 * Geometri `Anahtar`ın iOS 27 kapsülünden oransal küçültme: track 64×28 →
 * 44×26, knob 38×24 → 26×22, yol 22 → 14. Küçültme keyfi değil, kısıt:
 * daraltılmış sidebar rayının iç genişliği 48px ve 64px'lik anahtar sığmıyor.
 *
 * Track her iki durumda da nötr. Yeşil olabilirdi ama yeşil bu sistemde
 * "açık / etkin" demek; tema seçiminin böyle bir doğrusu yok. Durumu knob'un
 * yeri ve içindeki ikon zaten söylüyor.
 *
 * ⚠️ Knob'un yeri ve ikon görünürlüğü CSS'ten gelir (globals.css), React
 * durumundan değil: sunucu kullanıcının temasını bilemediği için state'e
 * bağlamak hidrasyondan sonra güneş→ay zıplaması üretiyordu. React yalnızca
 * `aria-checked` için durum tutuyor.
 */
interface TemaAnahtariProps {
  /**
   * Track'i Liquid Glass materyaline çevirir. Kontrol bir görselin ya da duvar
   * kağıdının üstünde duruyorsa gerekli: düz `--anahtar-kapali` dolgu fotoğraf
   * üstünde 1,03:1'de kalıyor, yani yuva okunmuyor. Cam materyalin kendi rim
   * ışığı ve bulanıklığı yuvayı geri getiriyor.
   *
   * Varsayılan kapalı, çünkü sidebar zaten `glass` bir panelin üstünde: orada
   * cam track ikinci bir `backdrop-filter` katmanı olurdu.
   */
  cam?: boolean;
  /**
   * Native `title`'ı bastırır. Anahtar bir `KenarIpucu` içine sarıldığında
   * şart: ikisi birlikte açılırsa tarayıcının sarı kutusu bizim balonun
   * üstüne biner.
   */
  ipucusuz?: boolean;
  className?: string;
}

export function TemaAnahtari({ cam, ipucusuz, className }: TemaAnahtariProps) {
  // Sunucuda bilinemez; mount'ta çözülür. Görsel bundan etkilenmiyor.
  const [koyu, setKoyu] = useState(false);

  useEffect(() => {
    const kayitli = kayitliTema();
    setKoyu(
      kayitli !== null
        ? kayitli === "koyu"
        : window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={koyu}
      aria-label="Koyu tema"
      title={ipucusuz ? undefined : "Koyu tema"}
      onClick={() => {
        temayiUygula(koyu ? "acik" : "koyu");
        setKoyu(!koyu);
      }}
      className={sinif(
        "relative h-[26px] w-11 shrink-0 rounded-full",
        cam ? "glass" : "bg-[var(--anahtar-kapali)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        className,
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "tema-knob absolute top-0.5 left-0.5 grid h-[22px] w-[26px] place-items-center",
          "rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.2)]",
          "transition-transform duration-[var(--sure-hizli)] ease-ios motion-reduce:transition-none",
          // Knob her iki temada da beyaz → ikon `--label` OLAMAZ, dark'ta
          // beyaz üstüne beyaz düşerdi. Sabit koyu değer: beyazda 15,9:1.
          "text-[#1c1c1e]",
        )}
      >
        <span className="tema-acik-goster">
          <Ikon ad="sun" boy={13} />
        </span>
        <span className="tema-koyu-goster">
          <Ikon ad="moon" boy={13} />
        </span>
      </span>
    </button>
  );
}
