import { sinif } from "@/lib/sinif";

/*
 * Sparkline — hesap listesi satırlarındaki mini trend (feature-listesi §6,
 * widget 4: "Nerede ne kadar var?").
 *
 * Eksen, ızgara, tooltip yok; tek işi yön duygusu vermek. Bu yüzden saf SVG.
 *
 * Erişilebilirlik kararı ÇAĞIRANA ait, çünkü bağlama göre değişiyor: satırda
 * zaten delta metni varsa sparkline dekoratiftir (`aria-hidden`); tek başına
 * duruyorsa trendin şekli başka yerde olmayan bir bilgidir ve `etiket` ile
 * özetlenmelidir ("son 30 günde %4,2 yükseldi"). Varsayılan dekoratif.
 *
 * ⚠️ Çizgi grafik 0'dan BAŞLAMAZ (AGENTS "Sık yapılan hatalar"): ölçek verinin
 * kendi min/max'ına oturur, yoksa gerçek dalgalanma düz çizgiye ezilir.
 */

const GENISLIK = 64;
const YUKSEKLIK = 20;
/** Çizgi kalınlığının yarısı — uçlar viewBox'tan taşmasın */
const PAY = 1.5;

interface SparklineProps {
  /** Kronolojik sırada değerler; en az 2 nokta gerekir */
  noktalar: readonly number[];
  /**
   * Çizgi rengi. Varsayılan ilk-son karşılaştırmasından türetilir; renk tek
   * sinyal değildir, satırdaki delta metni asıl taşıyıcıdır (WCAG 1.4.1).
   */
  renk?: string;
  /**
   * Verilirse grafik ekran okuyucuya `role="img"` olarak tanıtılır ve bu metin
   * okunur. Verilmezse dekoratif sayılır — bilgi komşu metinde olmalıdır.
   */
  etiket?: string;
  className?: string;
}

export function Sparkline({ noktalar, renk, etiket, className }: SparklineProps) {
  if (noktalar.length < 2) return null;

  const enAz = Math.min(...noktalar);
  const enCok = Math.max(...noktalar);
  const aralik = enCok - enAz;

  const x = (i: number) => (i / (noktalar.length - 1)) * GENISLIK;
  // Düz seri (aralık 0): ortadan geçir — 0'a bölme
  const y = (v: number) =>
    aralik === 0 ? YUKSEKLIK / 2 : PAY + (1 - (v - enAz) / aralik) * (YUKSEKLIK - PAY * 2);

  const d = noktalar
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");

  // biome-ignore lint/style/noNonNullAssertion: uzunluk ≥2 yukarıda garantilendi
  const yukseliyor = noktalar[noktalar.length - 1]! >= noktalar[0]!;
  const cizgi = renk ?? (yukseliyor ? "var(--seri-green)" : "var(--seri-orange)");

  /* Kural, koşullu yayılan (spread) nitelikleri statik olarak göremiyor:
     etiket varsa role="img" + aria-label veriliyor, yoksa grafik BİLEREK
     dekoratif oluyor (aria-hidden) ve bilgi komşu metinde duruyor. */
  return (
    // biome-ignore lint/a11y/noSvgWithoutTitle: gerekçe hemen yukarıda
    <svg
      {...(etiket ? { role: "img", "aria-label": etiket } : { "aria-hidden": true })}
      width={GENISLIK}
      height={YUKSEKLIK}
      viewBox={`0 0 ${GENISLIK} ${YUKSEKLIK}`}
      className={sinif("shrink-0 overflow-visible", className)}
    >
      <path
        d={d}
        fill="none"
        stroke={cizgi}
        strokeWidth={PAY * 2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
