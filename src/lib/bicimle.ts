/**
 * Biçimlendirme — tr-TR.
 *
 * ⚠️ Intl'in `tr-TR` locale'i para sembolünü BAŞA koyar: "₺1.234,56".
 * Türkiye'de yaygın kullanım sonda: "1.234,56 ₺".
 * Bu yüzden formatToParts() ile parçaları alıp kendimiz diziyoruz.
 *
 * ⚠️ Intl nesneleri pahalıdır — modül seviyesinde bir kez oluşturulur,
 * render içinde ASLA yaratılmaz.
 */

import { type Kurus, kurustanSayiya } from "./para";

const paraFmt = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const sayiFmt = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const kompaktFmt = new Intl.NumberFormat("tr-TR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const yuzdeFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/* Pay için ayrı: işaretsiz ve ondalık zorunlu değil — "%34" lejantta
   "%34,0"dan daha sakin, ama "%7,5" gerektiğinde ondalık korunur. */
const payFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  maximumFractionDigits: 1,
});

const tarihFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" });
const tarihUzunFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
const goreliFmt = new Intl.RelativeTimeFormat("tr-TR", { numeric: "auto" });

/** 123456n → "1.234,56 ₺" (sembol SONDA) */
export function tl(k: Kurus): string {
  const parcalar = paraFmt.formatToParts(kurustanSayiya(k));
  const sembol = parcalar.find((p) => p.type === "currency")?.value ?? "₺";
  const sayi = parcalar
    .filter((p) => p.type !== "currency" && !(p.type === "literal" && p.value.trim() === ""))
    .map((p) => p.value)
    .join("");
  return `${sayi} ${sembol}`;
}

/** İşaretli: "+1.234,56 ₺" / "−1.234,56 ₺" */
export function tlIsaretli(k: Kurus): string {
  if (k === 0n) return tl(0n);
  const mutlak = k < 0n ? -k : k;
  return `${k > 0n ? "+" : "−"}${tl(mutlak)}`;
}

/** 2847300 → "2,8 Mn"  ⚠️ tr-TR "M" değil "Mn"/"Mr" kullanır */
export const kompakt = (n: number): string => kompaktFmt.format(n);

/** 0.123 → "+%12,3"  ⚠️ tr-TR % işaretini BAŞA koyar */
export const yuzde = (oran: number): string => yuzdeFmt.format(oran);

/**
 * 0.342 → "%34,2" — dağılım payı.
 *
 * `yuzde()`den ayrı: o `signDisplay: "exceptZero"` taşır ve delta içindir.
 * Bir payın başına "+" koymak yanlış olur ("+%34,2" artış gibi okunur).
 */
export const pay = (oran: number): string => payFmt.format(oran);

/** Gram altın, adet vb. — para birimi değil */
export const miktar = (n: number, birim: string): string => `${sayiFmt.format(n)} ${birim}`;

export const tarih = (d: Date | string): string =>
  tarihFmt.format(typeof d === "string" ? new Date(d) : d);

export const tarihUzun = (d: Date | string): string =>
  tarihUzunFmt.format(typeof d === "string" ? new Date(d) : d);

/** "3 gün önce" — veri tazeliği göstergesi için */
export function gorelizaman(d: Date | string): string {
  const t = typeof d === "string" ? new Date(d) : d;
  const farkMs = t.getTime() - Date.now();
  const dk = Math.round(farkMs / 60_000);
  if (Math.abs(dk) < 60) return goreliFmt.format(dk, "minute");
  const saat = Math.round(dk / 60);
  if (Math.abs(saat) < 24) return goreliFmt.format(saat, "hour");
  return goreliFmt.format(Math.round(saat / 24), "day");
}

/**
 * Delta yönü — HIG: "Avoid relying solely on color to differentiate."
 * Renge ek olarak ok ve ekran okuyucu metni ŞART.
 */
export function delta(k: Kurus): { ok: "▲" | "▼" | "—"; yon: "up" | "down" | "flat"; sr: string } {
  if (k > 0n) return { ok: "▲", yon: "up", sr: "artış" };
  if (k < 0n) return { ok: "▼", yon: "down", sr: "azalış" };
  return { ok: "—", yon: "flat", sr: "değişim yok" };
}

/** Türkçe sıralama — I/İ/ı/i ve ç/Ç düz .sort() ile yanlış sıralanır */
export const trSirala = (a: string, b: string): number => a.localeCompare(b, "tr");
