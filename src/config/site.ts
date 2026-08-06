export const site = {
  ad: "Finans",
  aciklama: "Kişisel finans ve portföy takibi",
  url: "https://finance.mertcanbakir.com",
} as const;

/** Tab bar sekmeleri — HIG: 5 veya daha az, etiket zorunlu, tek kelime */
export const sekmeler = [
  { href: "/", etiket: "Özet", ikon: "House" },
  { href: "/portfoy", etiket: "Portföy", ikon: "ChartPieSlice" },
  { href: "/butce", etiket: "Bütçe", ikon: "Wallet" },
  { href: "/ayarlar", etiket: "Ayarlar", ikon: "Gear" },
] as const;
