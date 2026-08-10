"use client";

import { type KeyboardEvent, useCallback, useId, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { AcilirKatman } from "@/components/ui/acilir-katman";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { sinif } from "@/lib/sinif";

export interface SecmeSecenegi {
  deger: string;
  etiket: string;
}

interface SecmeProps {
  etiket: string;
  secenekler: readonly SecmeSecenegi[];
  /** Seçili seçeneğin `deger`i. */
  deger: string;
  degistir: (deger: string) => void;
  ipucu?: string;
  className?: string;
  id?: string;
}

/**
 * Açılışta odak sırası: seçili satır, yoksa ilk satır.
 *
 * ⚠️ MODÜL SEVİYESİNDE, satır içi dizi DEĞİL: `AcilirKatman` bunu efekt
 * bağımlılığı olarak kullanıyor ve her render'da yeni bir dizi kimliği efekti
 * yeniden çalıştırıp paneli tekrar gösterip odağı geri alırdı.
 */
const ODAK_SECICILER = ["[data-secme-satir][aria-checked='true']", "[data-secme-satir]"] as const;

/** Menü satırının ortak sınıfı — 44px dokunma hedefi (HIG alt sınırı). */
const SATIR_SINIF = [
  "flex min-h-11 w-full items-center gap-3 px-4 text-left text-[17px]",
  "border-b-[0.5px] border-[var(--separator-v)] last:border-b-0",
  "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--blue)]",
].join(" ");

/**
 * **Pop-up button** — birbirini dışlayan seçenekler için Apple'ın resmî deseni.
 *
 * HIG (developer.apple.com/design/human-interface-guidelines/pop-up-buttons):
 * *"A pop-up button displays a menu of mutually exclusive options. After people
 * choose an item from a pop-up button's menu, the menu closes, and the button can
 * update its content to indicate the current selection."* Pull-down button DEĞİL —
 * o eylem listeleri, çoklu seçim ve alt menüler için.
 *
 * 🔴 NATIVE `<select>` KALDIRILDI. Tarayıcının kendi listesi işletim sisteminin
 * penceresi: sheet'in içinden taşıyor, temayı tanımıyor, tetikleyiciye
 * çıpalanmıyor ve 32 seçenekli bir listede ekranın tamamını kaplayıp arkasındaki
 * formu okunamaz hâle getiriyor (kullanıcı ekran görüntüsüyle bildirdi).
 * Konumlandırılabilir bir menü tek çözüm.
 *
 * 🔴 UZUN LİSTE + SCROLL HIG'de AÇIKÇA ONAYLI. *"People expect such a menu to
 * accommodate all the items they add to it, so a long menu is fine, and scrolling
 * is acceptable."* Bu yüzden 32 gün alt menüye bölünmüyor: bölmek "ayın 17'si"ni
 * iki adım öteye atardı.
 *
 * 🔴 SEÇİLİ SATIRDA TİK, arka plan dolgusu değil. Apple'ın menüsünde seçim
 * `checkmark` ile işaretleniyor; dolgu kullanılsaydı "seçili" ile "imleç
 * üzerinde" (hover) aynı görsel dile düşerdi.
 *
 * Yön, boşluk doldurma ve içeriden kaydırma `AcilirKatman`'da — `TarihGirdi` ile
 * paylaşılıyor. Menü **en az tetikleyici kadar geniş** (`tetikGenisliginde`):
 * daha darı, açılan katmanın hangi alana ait olduğunu belirsiz bırakıyor.
 *
 * ⚠️ Etiket satırı `<span>`, `<label>` değil: tetikleyici bir `<button>` ve
 * `htmlFor` ile ilişkilendirilemez. Bağ `aria-labelledby` ile kuruluyor.
 */
export function Secme({ etiket, secenekler, deger, degistir, ipucu, className, id }: SecmeProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const etiketId = `${alanId}-etiket`;
  const panelId = `${alanId}-panel`;
  const ipucuId = `${alanId}-ipucu`;

  const [acik, setAcik] = useState(false);
  const tetikRef = useRef<HTMLButtonElement>(null);

  const secili = secenekler.find((s) => s.deger === deger);
  const kapat = useCallback(() => setAcik(false), []);

  const sec = (yeni: string) => {
    degistir(yeni);
    setAcik(false);
    /* Odak tetikleyiciye dönüyor: seçilen satır top-layer'dan kalkınca odak
       `<body>`ye düşer ve Tab kullanıcıyı formun başına atar. */
    tetikRef.current?.focus();
  };

  /**
   * Menü içi klavye gezinmesi — satırlar arasında odak taşıyor.
   *
   * Satırlar `<button>` olduğu için Enter/Space'i tarayıcı zaten çalıştırıyor;
   * burada yalnızca oklar, Home ve End ele alınıyor. Escape `popover`ın işi.
   *
   * ⚠️ Sarma YOK (son satırdan ilkine atlamıyor): 32 satırlık bir listede sarma,
   * kullanıcının nerede olduğunu kaybetmesine sebep oluyor.
   */
  const tusaBas = (o: KeyboardEvent<HTMLDivElement>) => {
    const adim = o.key === "ArrowDown" ? 1 : o.key === "ArrowUp" ? -1 : 0;
    const satirlar = [...o.currentTarget.querySelectorAll<HTMLButtonElement>("[data-secme-satir]")];
    if (satirlar.length === 0) return;

    if (adim !== 0) {
      o.preventDefault();
      /* Odak menüde değilse `simdi` −1 kalıyor ve ilk ok tuşu ilk satıra
         götürüyor — `AcilirKatman` açılışta odağı taşısa da bu dal savunma. */
      const aktif = document.activeElement;
      const simdi = aktif instanceof HTMLButtonElement ? satirlar.indexOf(aktif) : -1;
      const hedef = Math.min(satirlar.length - 1, Math.max(0, simdi + adim));
      satirlar[hedef]?.focus();
      return;
    }

    if (o.key === "Home" || o.key === "End") {
      o.preventDefault();
      (o.key === "Home" ? satirlar[0] : satirlar.at(-1))?.focus();
    }
  };

  return (
    <div className={className}>
      <span id={etiketId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </span>

      <button
        ref={tetikRef}
        type="button"
        id={alanId}
        onClick={() => setAcik((a) => !a)}
        aria-labelledby={etiketId}
        aria-haspopup="menu"
        aria-expanded={acik}
        aria-controls={panelId}
        aria-describedby={ipucu ? ipucuId : undefined}
        className={sinif(GIRDI_SINIF, "flex items-center justify-between gap-2 text-left")}
      >
        {/* Seçili yoksa placeholder rengi: HIG "provide a useful default
            selection" diyor, ama liste boşsa alan yine okunur kalmalı. */}
        <span className={secili ? "truncate" : "truncate text-[var(--label-3)]"}>
          {secili?.etiket ?? "Seç"}
        </span>
        {/* Ok `angle-right`in döndürülmüşü: sette ayrı bir `angle-down` yok ve
            bundle'a ikinci bir ikon eklemek için sebep de yok. Açıkken yukarı
            dönüyor — durumun ikinci bir göstergesi. */}
        <Ikon
          ad="angle-right"
          boy={12}
          className={sinif(
            "shrink-0 transition-transform duration-[var(--sure-hizli)]",
            acik ? "-rotate-90 text-[var(--blue-metin)]" : "rotate-90 text-[var(--label-3)]",
          )}
        />
      </button>

      <AcilirKatman
        acik={acik}
        kapat={kapat}
        tetikRef={tetikRef}
        id={panelId}
        tetikGenisliginde
        odakSecici={ODAK_SECICILER}
        className="max-w-[min(320px,calc(100vw-48px))] overflow-y-auto overflow-x-hidden rounded-ios-md bg-[var(--bg-card)] shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)]"
      >
        {/* `role="menu"` + `menuitemradio`: birbirini dışlayan seçenekler.
            `listbox` de olabilirdi ama pop-up button'ın yerel karşılığı menü. */}
        <div role="menu" aria-labelledby={etiketId} onKeyDown={tusaBas}>
          {secenekler.map((s) => {
            const isaretli = s.deger === deger;
            return (
              <button
                key={s.deger}
                type="button"
                role="menuitemradio"
                aria-checked={isaretli}
                data-secme-satir
                onClick={() => sec(s.deger)}
                className={sinif(SATIR_SINIF, isaretli && "font-[590]")}
              >
                {/* 🔴 TİK SOLDA (kullanıcı kararı 10 Ağu 2026, Apple'ın kendi
                    menüsünden). Oluk HER satırda ayrılıyor — ayrılmasa seçili
                    satırın etiketi tik kadar sağa kayar ve liste taranırken
                    etiketler bir aşağı bir yukarı zıplar. Apple'ın menüsünde de
                    `✓ Never` ile `Every Day` aynı x'te başlıyor. */}
                <span aria-hidden className="grid w-[18px] shrink-0 place-items-center">
                  {isaretli && <Ikon ad="check" boy={14} className="text-[var(--blue-metin)]" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{s.etiket}</span>
              </button>
            );
          })}
        </div>
      </AcilirKatman>

      {ipucu && (
        <p id={ipucuId} className="mt-1.5 text-footnote text-[var(--label-2)]">
          {ipucu}
        </p>
      )}
    </div>
  );
}
