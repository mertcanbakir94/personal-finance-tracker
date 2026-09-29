import { sinif } from "@/lib/sinif";
import { gunTamEtiketi } from "@/lib/takvim";

interface TakvimGunProps {
  /** Ayın günü. `null` → ay dışı, boş hücre (Figma `_Day › Null`). */
  gun: number | null;
  /** Hücrenin ISO tarihi (`"2026-04-01"`), boş hücrede `null`. */
  iso: string | null;
  secili: boolean;
  bugun: boolean;
  /** Izgaranın tek sekme durağı bu hücrede mi (gezici tabindex). */
  odakli: boolean;
  /** Seçilemeyen gün — ör. gelir/giderde bugünden sonrası. */
  devreDisi?: boolean;
  sec: (iso: string) => void;
}

/**
 * ⚛️ ATOM — takvimin bir günü. Figma `_Day` (38×38, beş durum) karşılığı.
 *
 * Durum eşlemesi (Figma → burada):
 *
 *   Null                 → düğme YOK, boş `<td>`
 *   Default              → `--label`, 20px regular
 *   Current              → %12 mavi tint daire + mavi yazı
 *   Selected             → `--label` dolgu + zemin rengi yazı, 590
 *   Current and Selected → mavi dolgu + beyaz yazı, 590
 *
 * 🔴 SEÇİLİ SİYAH, BUGÜN MAVİ — Apple'ın eşlemesi bilerek korundu. İkisi de
 * mavi olsaydı "bugünü mü seçtim, yoksa bugün öyle mi duruyor?" sorusu ekranda
 * cevaplanamazdı; iki farklı bilgi iki farklı görsel dil istiyor. Bu yüzden
 * uygulamanın her yerdeki mavi seçim rengi burada seçime DEĞİL bugüne veriliyor.
 *
 * 🔴 38px GÖRSEL, 44px DOKUNMA. Figma dairesi 38, HIG'in alt sınırı 44 (AGENTS
 * §2). İkisi çelişmiyor: düğme 44×44 dokunma alanı, içindeki daire 38×38 görsel.
 * Daireyi 44'e büyütmek ızgarayı birbirine değen dairelerden oluşan bir şeride
 * çeviriyor; düğmeyi 38'e küçültmek dokunma hedefini standardın altına indiriyor.
 *
 * 🔴 %12 MAVİ TINT `--tab-secim`den geliyor, Figma'nın Ellipse varlığından DEĞİL.
 * O varlık `<circle opacity="0.12" fill="#0088FF"/>` — yani ikon değil, dolgu.
 * Token zaten birebir aynı değeri taşıyor (`color-mix(in srgb, var(--blue) 12%,
 * transparent)`). SVG olarak gömülse koyu temada sabit kalırdı; token temayla
 * birlikte dönüyor.
 *
 * ⚠️ Mavi metin `--blue-metin`, Figma'nın ham `#08f`i değil: 20px regular AA
 * için 4,5:1 istiyor, ham mavi beyaz üstünde 3,0:1'de kalıyor (tokens.css §85).
 * Aynı gerekçeyle dolgu `--blue-aksiyon`.
 *
 * `num` (tabular-nums) pazarlık dışı: orantılı rakamda 1 ile 8 farklı genişlikte
 * ve ızgara sütunları optik olarak kayıyor.
 */
export function TakvimGun({
  gun,
  iso,
  secili,
  bugun,
  odakli,
  devreDisi = false,
  sec,
}: TakvimGunProps) {
  /* Boş hücre yine de `<td>` — tabloda sütun sayısı satırlar arasında sabit
     kalmak zorunda, yoksa ekran okuyucu sütun başlığını yanlış eşler. */
  if (gun === null || iso === null) return <td className="p-0" />;

  return (
    <td className="p-0">
      <button
        type="button"
        onClick={() => sec(iso)}
        /* Devre dışı gün tıklanamıyor ve odak alamıyor; gezici tabindex onu
           hiçbir zaman durak yapmıyor (`takvim.tsx › sinira`). Görünmeye devam
           ediyor: ayın yarısını boş bırakmak ızgarayı okunmaz yapardı. */
        disabled={devreDisi}
        tabIndex={odakli ? 0 : -1}
        data-takvim-gun={iso}
        aria-label={gunTamEtiketi(iso)}
        /* Seçim `aria-pressed` ile duyuruluyor, `aria-selected` ile DEĞİL:
           `aria-selected`i yalnızca `gridcell`/`option`/`row`/`tab`/`treeitem`
           rolleri taşıyabiliyor, `button` taşımıyor — orada yazılsa ekran
           okuyucu sessizce yok sayardı. Izgaranın `role="grid"` taşımama
           gerekçesi `takvim.tsx`te. */
        aria-pressed={secili}
        /* `aria-current="date"` bugünü seçili olmaktan bağımsız duyuruyor —
           görsel ayrımın ekran okuyucudaki karşılığı. */
        aria-current={bugun ? "date" : undefined}
        /* `h-11 w-full`, `size-11` DEĞİL. Izgara `table-fixed`: hücre genişliği
           kapsayıcıya göre hesaplanıyor ve dar ekranda 44px'in altına düşüyor.
           Düğme sabit 44px kalsaydı hücresinden taşar ve komşu dokunma
           hedefleriyle ÜST ÜSTE binerdi — yanlış güne dokunmak, dar bir hücreden
           daha kötü. Yükseklik 44 sabit; genişlik hücrenin tamamı, yani
           kapsayıcı ne veriyorsa. */
        className="grid h-11 w-full place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--blue)]"
      >
        <span
          aria-hidden
          className={sinif(
            /* 38px/20px Figma'nın masaüstü ölçüsü; MOBİLDE 34px/17px (kullanıcı
               kararı 10 Ağu 2026: "date in font size biraz büyük kalmış").
               Küçülen yalnızca GÖRSEL — düğmenin 44px yüksekliği duruyor, yani
               dokunma hedefi standardın altına inmiyor.
               `max-w-full`: hücre daireden darsa daire taşmak yerine küçülüyor. */
            "num grid size-[34px] max-w-full place-items-center rounded-full sm:size-[38px]",
            "text-[17px] leading-[22px] sm:text-[20px] sm:leading-[24px]",
            "transition-colors duration-[var(--sure-hizli)]",
            secili && bugun && "bg-[var(--blue-aksiyon)] font-[590] text-white",
            secili && !bugun && "bg-[var(--label)] font-[590] text-[var(--bg-card)]",
            !secili && bugun && "bg-[var(--tab-secim)] tracking-[-0.45px] text-[var(--blue-metin)]",
            !secili && !bugun && devreDisi && "tracking-[-0.45px] text-[var(--label-3)]",
            !secili &&
              !bugun &&
              !devreDisi &&
              "tracking-[-0.45px] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
          )}
        >
          {gun}
        </span>
      </button>
    </td>
  );
}
