import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dizin = new URL("./ikon/", import.meta.url).pathname;
const ikonlar = {};
for (const dosya of readdirSync(dizin)
  .filter((f) => f.endsWith(".svg"))
  .sort()) {
  const ad = dosya.replace(".svg", "");
  const icerik = readFileSync(dizin + dosya, "utf8");
  // Yalnızca ön plan path'leri: arka plan bir <rect>, o zaten yakalanmıyor
  const yollar = [...icerik.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
  const benzersiz = [...new Set(yollar)];
  if (benzersiz.length === 0) {
    console.error(`✗ ${ad}: path yok`);
    continue;
  }
  ikonlar[ad] = benzersiz;
  console.log(`  ${ad.padEnd(14)} ${yollar.length} path → ${benzersiz.length} benzersiz`);
}
const satirlar = Object.entries(ikonlar)
  .map(([ad, yollar]) => `  "${ad}": [\n${yollar.map((y) => `    "${y}",`).join("\n")}\n  ],`)
  .join("\n");
writeFileSync(
  new URL("./yollar.ts", import.meta.url).pathname,
  `/**
 * Uicons by Flaticon — Solid (fi-sr-*) · 24×24 kanvas.
 * ⚠️ ELLE DÜZENLENMEZ. Figma'dan \`download_assets\` ile çekilip
 *    scripts/ikon-uret.mjs tarafından üretildi. Kaynak SVG'ler: kaynak/
 *
 * Lisans: Uicons by Flaticon — ücretsiz kullanım ATIF ZORUNLU.
 * Atıf uygulamada Ayarlar › Hakkında ekranında duruyor.
 * https://www.flaticon.com/uicons
 */

export const IKON_YOLLARI = {
${satirlar}
} as const;

export type IkonAdi = keyof typeof IKON_YOLLARI;
`,
);
console.log(`\n${Object.keys(ikonlar).length} ikon → yollar.ts`);
