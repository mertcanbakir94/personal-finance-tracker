import { type InputHTMLAttributes, useId } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/**
 * Arama alanı — tasarım sisteminin yeni primitifi.
 *
 * 🔴 NEDEN `girdi.tsx` DEĞİL
 *
 * Düz metin alanı "bir değer yaz" der; arama alanı "bir şey bul" der. İkisi
 * aynı görünürse kullanıcı sembol kutusuna serbest metin yazıp kaydedileceğini
 * sanır. Apple bu ayrımı **biçimle** yapıyor: metin alanı köşesi yumuşak
 * dikdörtgen, arama alanı kapsül; arama alanının başında büyüteç, sonunda
 * temizle düğmesi var. Ayrım süs değil, işlev bildirimi.
 *
 * ## Geometri
 * | Ölçü | Değer | Gerekçe |
 * |---|---|---|
 * | Yükseklik | 44px | HIG dokunma hedefi; `girdi.tsx` ile aynı |
 * | Yarıçap | tam (kapsül) | iOS 26+ arama alanı; metin alanının 12px'inden ayrışır |
 * | Yazı | 17px | 16px altında iOS Safari alana odaklanınca sayfayı yakınlaştırır |
 * | Öndeki boşluk | 14px | Büyütecin sol kenarı |
 * | Temizle hedefi | 44×44 | Görsel ikon 17px, dokunma alanı tam yükseklik |
 *
 * ## Durumlar
 * - **Duruş** — `--fill-3` dolgu, `--label-3` ikon ve yer tutucu
 * - **Üzerine gelme** — `--hover-guclu`
 * - **Odak** — 2px `--blue` çerçeve, sarmalayıcıda
 * - **Dolu** — temizle düğmesi belirir
 * - **Yükleniyor** — büyüteç nabız atar
 *
 * 🔴 YÜKLENİRKEN NEDEN DÖNEN İKON YOK: projede `refresh` ikonunu döndürme
 *    deseni var (`piyasa/piyasa-kart.tsx`), ama arama alanının başında dönen
 *    bir yenileme oku "yenile" düğmesi gibi okunur. Bu akışta yenileme diye
 *    bir eylem YOK (12 Ağu 2026 kullanıcı kararı: gün içi tazeleme yok).
 *    Büyüteç yerinde kalıp nabız atıyor — konum değişmiyor, anlam kaymıyor.
 *
 * ♿ Yükleniyor görsel tek sinyal değil: çağıran taraf `aria-live` bölgesiyle
 *    de duyuruyor (`form/sembol-arama.tsx`).
 */

interface AramaGirdiProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  etiket: string;
  /** Büyüteç nabız atar. Görsel tek sinyal değildir — §♿ */
  yukleniyor?: boolean;
  /** Temizle düğmesine basıldı. Düğme yalnızca `value` doluyken görünür. */
  temizle: () => void;
}

export function AramaGirdi({
  etiket,
  yukleniyor = false,
  temizle,
  id,
  className,
  value,
  ...rest
}: AramaGirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const dolu = typeof value === "string" && value !== "";

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>

      {/*
        Odak çerçevesi SARMALAYICIDA: görsel alan büyüteç + girdi + düğmeden
        oluşuyor, halka üçünü birden çevrelemeli. Yalnızca `<input>`te olsaydı
        ikonların dışarıda kaldığı kırık bir çerçeve çıkardı.
      */}
      <div
        className={sinif(
          "flex h-11 items-center gap-2 rounded-ios-md bg-[var(--fill-3)] pl-3.5",
          "transition-[background-color] duration-[var(--sure-hizli)]",
          "hover:bg-[var(--hover-guclu)]",
          "focus-within:outline-2 focus-within:outline-[var(--blue)]",
        )}
      >
        <Ikon
          ad="search"
          boy={17}
          className={sinif("shrink-0 text-[var(--label-3)]", yukleniyor && "animate-pulse")}
        />

        {/*
          `type="search"`: iOS klavyesinde "ara" tuşu ve doğru semantik gelir.
          Bedeli, WebKit'in KENDİ temizle düğmesini basması — bizimkiyle iki
          tane olurdu. `appearance-none` ile bastırılıyor.
        */}
        <input
          {...rest}
          id={girdiId}
          type="search"
          value={value}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={sinif(
            "min-w-0 flex-1 bg-transparent text-[17px] text-[var(--label)] outline-none",
            "placeholder:text-[var(--label-3)]",
            "[&::-webkit-search-cancel-button]:appearance-none",
          )}
        />

        {/*
          Görsel ikon 17px ama düğme 44×44: HIG dokunma hedefi. Kapsülün sağ
          kenarına dayanıyor, ikon merkezi sağdan 22px — büyütecin soldaki
          14px'iyle gözle dengeli duruyor.

          `onMouseDown` engelleniyor: tıklayınca girdi odağını KAYBETMESİN.
          Kullanıcı temizledikten sonra yazmaya devam etmek istiyor; odağın
          düşmesi mobilde klavyeyi kapatır ve akışı böler (Apple davranışı).
        */}
        {dolu && (
          <button
            type="button"
            onClick={temizle}
            onMouseDown={(o) => o.preventDefault()}
            aria-label="Aramayı temizle"
            className={sinif(
              "grid size-11 shrink-0 place-items-center rounded-full text-[var(--label-3)]",
              "transition-colors duration-[var(--sure-hizli)]",
              "hover:text-[var(--label-2)]",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
            )}
          >
            <Ikon ad="circle-xmark" boy={17} />
          </button>
        )}
      </div>
    </div>
  );
}
