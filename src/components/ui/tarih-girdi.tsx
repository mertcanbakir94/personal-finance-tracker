"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { AcilirKatman } from "@/components/ui/acilir-katman";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { Takvim } from "@/components/ui/takvim";
import { bugunIso, tarihUzun } from "@/lib/bicimle";
import { sinif } from "@/lib/sinif";
import { isoAyristir } from "@/lib/takvim";

interface TarihGirdiProps {
  etiket: string;
  /** ISO `YYYY-MM-DD`. Seçim yoksa boş metin. */
  deger: string;
  degistir: (iso: string) => void;
  ipucu?: string;
  hata?: string;
  className?: string;
  id?: string;
  /**
   * Seçilebilecek en geç gün (dahil), ISO. Gelir/giderde `bugunIso()`:
   * ileri tarihli kayıt bakiye serisini bozuyordu (`features/islemler`).
   */
  enGec?: string;
}

/**
 * Tarih alanı — tetikleyici + altına açılan takvim.
 * Figma `Date and time - Collapsed` (204×34) + `Style=Compact` birleşimi.
 *
 * 🔴 `<input type="date">` YERİNE GEÇİYOR. Tarayıcının kendi denetimi her
 * platformda başka görünüyor (Chrome'da küçük bir ızgara, Safari'de step'li bir
 * alan, iOS'ta tam ekran çark) ve hiçbirinin rengi, yazı tipi ya da hafta
 * başlangıcı ayarlanamıyor. Uygulamanın geri kalanı Apple diliyle kurulmuşken
 * tarih alanının tarayıcıya bırakılması tutarsız bir yüzeydi.
 *
 * 🔴 KART GENİŞLEMİYOR, katman ÜSTTE açılıyor (kullanıcı kararı 10 Ağu 2026).
 * İlk sürüm Figma'nın `Inline` varyantıydı: takvim alanın altına giriyor ve formu
 * 264px aşağı itiyordu. Form artık hiç kaymadığı için takvim açıkken "Kaydet"
 * yerinde kalıyor ve panel kapanınca göz yeniden konum aramıyor.
 *
 * Konumlandırma, yön, boşluk doldurma ve state senkronu `AcilirKatman`'da —
 * `Secme` ile paylaşılıyor.
 *
 * ⚠️ TETİKLEYİCİ `GIRDI_SINIF` GEOMETRİSİNDE, Figma'nın kapsül pilinde değil.
 * Bu alan gelir/gider formlarında metin ve para alanlarının yanında duruyor;
 * tek kapsül, hizalanmış dikdörtgenlerin arasında bozuk bir öge gibi okunuyor.
 *
 * ⚠️ Seçim paneli KAPATIYOR — tarih tek dokunuşluk bir karar.
 */
export function TarihGirdi({
  etiket,
  deger,
  degistir,
  ipucu,
  hata,
  className,
  id,
  enGec,
}: TarihGirdiProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const etiketId = `${alanId}-etiket`;
  const panelId = `${alanId}-panel`;
  const hataId = `${alanId}-hata`;
  const ipucuId = `${alanId}-ipucu`;

  const [acik, setAcik] = useState(false);
  const tetikRef = useRef<HTMLButtonElement>(null);

  const gecerli = isoAyristir(deger) !== null;
  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");

  /* `AcilirKatman`ın `kapat`ı efekt bağımlılığı; kimliği kararlı olmalı. */
  const kapat = useCallback(() => setAcik(false), []);

  const sec = (iso: string) => {
    degistir(iso);
    setAcik(false);
    /* Odak tetikleyiciye dönüyor: panel top-layer'dan kalkınca odak `<body>`de
       kalırdı ve Tab kullanıcıyı formun başına atardı. */
    tetikRef.current?.focus();
  };

  return (
    <div className={className}>
      {/* `<label>` değil `<span>`: tetikleyici bir `<button>`, `htmlFor` ile
          ilişkilendirilemez. Bağ `aria-labelledby` ile kuruluyor. */}
      <span id={etiketId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </span>

      <button
        ref={tetikRef}
        type="button"
        id={alanId}
        onClick={() => setAcik((a) => !a)}
        aria-labelledby={etiketId}
        aria-expanded={acik}
        aria-controls={panelId}
        aria-invalid={hata ? true : undefined}
        aria-describedby={aciklayan === "" ? undefined : aciklayan}
        className={sinif(
          GIRDI_SINIF,
          "flex items-center justify-between gap-2 text-left",
          hata !== undefined && "outline-2 outline-[var(--red)]",
        )}
      >
        {/* Boş alan placeholder rengiyle: dolu bir alandan ayırt edilebilmesi
            için renk gerekiyor, metin tek başına yetmiyor. */}
        <span className={gecerli ? "num" : "text-[var(--label-3)]"}>
          {gecerli ? tarihUzun(deger) : "Tarih seç"}
        </span>
        <Ikon
          ad="calendar"
          boy={17}
          className={acik ? "text-[var(--blue-metin)]" : "text-[var(--label-3)]"}
        />
      </button>

      {/*
        🔴 GENİŞLİK ALANLA BİREBİR (`tetikGenisliginde`, kullanıcı kararı
        10 Ağu 2026). Önce sabit `min(370px, 100vw−48px)` vardı; masaüstünde
        532px'lik bir alanın altında 370px'lik bir panel açılıyor ve ikisi
        hizasız duruyordu. Genişliği artık `AcilirKatman` ölçüyor.
        Izgaranın kendisi `Takvim` içinde sınırlı ve ortalanmış — geniş bir alanda
        panel genişliyor ama günler birbirinden kopmuyor.
      */}
      <AcilirKatman
        acik={acik}
        kapat={kapat}
        tetikRef={tetikRef}
        id={panelId}
        tetikGenisliginde
        odakSecici='[data-takvim-gun][tabindex="0"]'
        className="overflow-y-auto rounded-ios-lg bg-[var(--bg-card)] p-2 shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)] sm:p-3"
      >
        {/* `max-w-[344px] mx-auto`: panel alan kadar genişliyor ama İÇERİK
            Figma'nın ızgara genişliğinde kalıp ortalanıyor. Sınır olmasa 532px'lik
            bir alanda hücreler 72px'e çıkıyor, 38px'lik daireler arasında 34px
            boşluk kalıyor ve ay tek bir blok gibi okunmuyor. Sınır burada,
            `Takvim`in içinde değil: "Bugün" satırının da aynı hizada bitmesi
            gerekiyor. */}
        <div className="mx-auto w-full max-w-[344px]">
          <Takvim deger={gecerli ? deger : null} degistir={sec} etiketId={etiketId} enGec={enGec} />

          {/* "Bugün" kısayolu: girilen kayıtların ezici çoğunluğu bugüne ait
              (A7 akışı, kullanici-akislari.md §7). Izgarada bugünü aramak
              yerine tek dokunuş. */}
          <div className="mt-1 flex justify-end border-t-[0.5px] border-[var(--separator-v)] pt-2">
            <button
              type="button"
              onClick={() => sec(bugunIso())}
              className="min-h-11 rounded-ios-md px-3 text-subhead font-[590] text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
            >
              Bugün
            </button>
          </div>
        </div>
      </AcilirKatman>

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
