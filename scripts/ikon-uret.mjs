/**
 * İkon üreteci — kaynak SVG'leri path verisine çevirir.
 *
 * Kaynaklar `src/components/ikon/kaynak/` içindedir ve Figma'dan
 * `download_assets` ile çekilir; elle çizilmez.
 *
 * Set: Uicons by Flaticon (Solid), 24×24. Kanvas boyutu yine de her dosyanın
 * kendi viewBox'ından okunur — karışık boyutlu bir kaynak eklenirse bozulmaz.
 *
 * Çalıştırma: node scripts/ikon-uret.mjs
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// fileURLToPath şart: `URL.pathname` boşlukları %20 olarak kodlar ve proje
// yolunda boşluk var ("My Projects/Personal Finance App").
const KAYNAK = fileURLToPath(new URL("../src/components/ikon/kaynak/", import.meta.url));
const HEDEF = fileURLToPath(new URL("../src/components/ikon/yollar.ts", import.meta.url));

const ikonlar = {};

for (const dosya of readdirSync(KAYNAK)
  .filter((f) => f.endsWith(".svg"))
  .sort()) {
  const ad = dosya.replace(".svg", "");
  const icerik = readFileSync(KAYNAK + dosya, "utf8");

  // Kanvas boyutu viewBox'tan okunur; kaynaklar karışık boyutta olabilir
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(icerik);
  if (!vb) {
    console.error(`✗ ${ad}: viewBox okunamadı`);
    continue;
  }
  if (vb[1] !== vb[2]) console.warn(`⚠ ${ad}: kare olmayan kanvas ${vb[1]}×${vb[2]}`);
  const kutu = Number(vb[1]);

  const hamYollar = [...icerik.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);

  /*
   * Kanvas dışı path'leri ele. Figma bir ikonu dışa aktarırken bazen onu
   * SARAN ÇERÇEVENİN zeminini/konturunu, tab bar içindeki bir ikonu da
   * aksiyon butonunun DAİRESİNİ fazladan <path> olarak yazıyor. Elenmezlerse
   * ikon dev bir dikdörtgene dönüşüyor. Arka plan <rect>'leri zaten
   * yakalanmıyor.
   *
   * Eşik yayılıma bakar, koordinat sınırına değil: bezier kontrol noktaları
   * kanvası meşru biçimde taşabildiği için mutlak sınır meşru path'leri de
   * eliyordu. Ölçülen ayrışma net —
   *   meşru en büyük: 1,41× (bank)   ·   artıklar: 2,21× ve 25,7×
   * 1,8 ikisinin arasında geniş bir boşlukta duruyor.
   */
  const YAYILIM_ESIGI = 1.8;
  const icerideMi = (d) => {
    const n = d.match(/-?\d+\.?\d*/g)?.map(Number) ?? [];
    if (n.length === 0) return false;
    return (Math.max(...n) - Math.min(...n)) / kutu <= YAYILIM_ESIGI;
  };
  const yollar = hamYollar.filter(icerideMi);
  const elenen = hamYollar.length - yollar.length;
  if (elenen > 0) console.warn(`  ⚠ ${ad}: kanvas dışı ${elenen} path elendi (çerçeve artığı)`);

  const benzersiz = [...new Set(yollar)];
  if (benzersiz.length === 0) {
    console.error(`✗ ${ad}: kanvas içinde path bulunamadı`);
    continue;
  }

  /*
   * Doluluk denetimi — eleme filtresinden kaçan bir artığa karşı son ağ.
   *
   * Ölçü ham koordinat yayılımıdır, gerçek mürekkep kutusu değil: bezier
   * kontrol noktaları glifin dışına taştığı için sağlıklı ikonlar bile
   * %140'a kadar çıkabiliyor (bank %141, home %133). Bant bu yüzden geniş;
   * amacı ince ayar değil, dev bir dikdörtgeni ya da noktaya çökmüş bir
   * dışa aktarımı yakalamak.
   */
  const sayilar = benzersiz.flatMap((d) => (d.match(/-?\d+\.?\d*/g) ?? []).map(Number));
  const doluluk = Math.round(((Math.max(...sayilar) - Math.min(...sayilar)) / kutu) * 100);
  if (doluluk < 40 || doluluk > 150) {
    console.warn(`  ⚠ ${ad}: yayılım %${doluluk} — beklenen %40–150, kaynağı gözden geçir`);
  }

  ikonlar[ad] = { kutu, yollar: benzersiz };
  console.log(`  ${ad.padEnd(18)} ${kutu}×${kutu}  ${yollar.length} path → ${benzersiz.length}`);
}

const govde = Object.entries(ikonlar)
  .map(
    ([ad, { kutu, yollar }]) =>
      `  "${ad}": {\n    kutu: ${kutu},\n    yollar: [\n${yollar
        .map((y) => `      "${y}",`)
        .join("\n")}\n    ],\n  },`,
  )
  .join("\n");

writeFileSync(
  HEDEF,
  `/**
 * ⚠️ ELLE DÜZENLENMEZ — scripts/ikon-uret.mjs tarafından üretilir.
 *    Kaynak SVG'ler: kaynak/ (Figma'dan download_assets ile çekildi)
 *
 * \`kutu\` = viewBox kenar uzunluğu (bu sette 24).
 *
 * Uicons by Flaticon (Solid) · ücretsiz kullanım ATIF ZORUNLU
 * https://www.flaticon.com/uicons
 */

export const IKON_YOLLARI = {
${govde}
} as const;

export type IkonAdi = keyof typeof IKON_YOLLARI;
`,
);

console.log(`\n${Object.keys(ikonlar).length} ikon → src/components/ikon/yollar.ts`);
