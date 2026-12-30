/**
 * Formatting for tr-TR. `Intl` puts the currency sign first, while "1.234,56 ₺" is the common
 * form in Turkey.
 */

import { type BirimFiyat, FIYAT_OLCEK, type Kurus, kurustanSayiya } from "./para";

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

const payFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  maximumFractionDigits: 1,
});

const tarihFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" });
const tarihUzunFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
const goreliFmt = new Intl.RelativeTimeFormat("tr-TR", { numeric: "auto" });

/** 123456n → "1.234,56 ₺" */
export function tl(k: Kurus): string {
  const parcalar = paraFmt.formatToParts(kurustanSayiya(k));
  const sembol = parcalar.find((p) => p.type === "currency")?.value ?? "₺";
  const sayi = parcalar
    .filter((p) => p.type !== "currency" && !(p.type === "literal" && p.value.trim() === ""))
    .map((p) => p.value)
    .join("");
  return `${sayi} ${sembol}`;
}

const fiyatHavuz = new Map<number, Intl.NumberFormat>();

const fiyatBicimi = (ondalik: number): Intl.NumberFormat => {
  let fmt = fiyatHavuz.get(ondalik);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      minimumFractionDigits: 2,
      maximumFractionDigits: ondalik,
    });
    fiyatHavuz.set(ondalik, fmt);
  }
  return fmt;
};

/** Micro-lira → "3,871234 ₺", "301,00 ₺" */
export function tlFiyat(f: BirimFiyat, enCokOndalik = 6): string {
  const parcalar = fiyatBicimi(Math.min(6, Math.max(2, enCokOndalik))).formatToParts(
    Number(f) / 1e6,
  );
  const sembol = parcalar.find((p) => p.type === "currency")?.value ?? "₺";
  const sayi = parcalar
    .filter((p) => p.type !== "currency" && !(p.type === "literal" && p.value.trim() === ""))
    .map((p) => p.value)
    .join("");
  return `${sayi} ${sembol}`;
}

/** Short unit price for narrow rows: "301,00 ₺", "0,004512 ₺". */
export const tlFiyatKisa = (f: BirimFiyat): string =>
  tlFiyat(f, f >= FIYAT_OLCEK || f <= -FIYAT_OLCEK ? 2 : 6);

export function tlIsaretli(k: Kurus): string {
  if (k === 0n) return tl(0n);
  const mutlak = k < 0n ? -k : k;
  return `${k > 0n ? "+" : "−"}${tl(mutlak)}`;
}

const kompaktHavuz = new Map<number, Intl.NumberFormat>([[1, kompaktFmt]]);

const EN_COK_KOMPAKT_BASAMAK = 6;

/** 2847300 → "2,8 Mn" */
export function kompakt(n: number, basamak = 1): string {
  const b = Math.min(EN_COK_KOMPAKT_BASAMAK, Math.max(0, Math.round(basamak)));
  let fmt = kompaktHavuz.get(b);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: b });
    kompaktHavuz.set(b, fmt);
  }
  return fmt.format(n);
}

const eksenHavuz = new Map<number, Intl.NumberFormat>();

/** Plain number for chart axes, without a currency sign. */
export function eksenSayisi(n: number, basamak: number): string {
  const b = Math.min(6, Math.max(0, Math.round(basamak)));
  let fmt = eksenHavuz.get(b);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: b,
      maximumFractionDigits: b,
    });
    eksenHavuz.set(b, fmt);
  }
  return fmt.format(n);
}

const yuzdeIkiFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

/** 0.123 → "+%12,3". In tr-TR the percent sign comes first. */
export const yuzde = (oran: number, basamak: 1 | 2 = 1): string =>
  (basamak === 2 ? yuzdeIkiFmt : yuzdeFmt).format(oran);

/** 0.342 → "%34,2", for shares without a sign. */
export const pay = (oran: number): string => payFmt.format(oran);

export const miktar = (n: number, birim: string): string => `${sayiFmt.format(n)} ${birim}`;

/** Market quote: `50,88 ₺`, `2.660,20 $`, `11.482,37`. */
export function kotasyon(deger: number, sembol?: "₺" | "$"): string {
  const sayi = sayiFmt.format(deger);
  return sembol ? `${sayi} ${sembol}` : sayi;
}

export const tarih = (d: Date | string): string =>
  tarihFmt.format(typeof d === "string" ? new Date(d) : d);

export const tarihUzun = (d: Date | string): string =>
  tarihUzunFmt.format(typeof d === "string" ? new Date(d) : d);

/** Today's ISO date, `YYYY-MM-DD`. */
const istanbulGunFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function bugunIso(): string {
  const parcalar = istanbulGunFmt.formatToParts(new Date());
  const parca = (tip: Intl.DateTimeFormatPartTypes) =>
    parcalar.find((p) => p.type === tip)?.value ?? "";
  return `${parca("year")}-${parca("month")}-${parca("day")}`;
}

const YALNIZ_GUN = /^\d{4}-\d{2}-\d{2}$/;
const GUN_MS = 86_400_000;

/** "3 gün önce". Dates without a time are compared by calendar day. */
export function gorelizaman(d: Date | string): string {
  if (typeof d === "string" && YALNIZ_GUN.test(d)) {
    return goreliFmt.format(Math.round((Date.parse(d) - Date.parse(bugunIso())) / GUN_MS), "day");
  }
  const t = typeof d === "string" ? new Date(d) : d;
  const farkMs = t.getTime() - Date.now();
  const dk = Math.round(farkMs / 60_000);
  if (Math.abs(dk) < 60) return goreliFmt.format(dk, "minute");
  const saat = Math.round(dk / 60);
  if (Math.abs(saat) < 24) return goreliFmt.format(saat, "hour");
  return goreliFmt.format(Math.round(saat / 24), "day");
}

/** Short relative time for narrow layouts: "1 dk", "3 sa", "2 gn". */
export function gorelizamanKisa(d: Date | string): string {
  const t = typeof d === "string" ? new Date(d) : d;
  const dk = Math.max(0, Math.round((Date.now() - t.getTime()) / 60_000));

  if (dk < 1) return "şimdi";
  if (dk < 60) return `${dk} dk`;

  const saat = Math.round(dk / 60);
  if (saat < 24) return `${saat} sa`;

  return `${Math.round(saat / 24)} gn`;
}

/**
 * Direction of a change. Colour alone is not enough, so an arrow and screen reader text are
 * included.
 */
export function delta(k: Kurus): { ok: "▲" | "▼" | "—"; yon: "up" | "down" | "flat"; sr: string } {
  if (k > 0n) return { ok: "▲", yon: "up", sr: "artış" };
  if (k < 0n) return { ok: "▼", yon: "down", sr: "azalış" };
  return { ok: "—", yon: "flat", sr: "değişim yok" };
}

export const trSirala = (a: string, b: string): number => a.localeCompare(b, "tr");
