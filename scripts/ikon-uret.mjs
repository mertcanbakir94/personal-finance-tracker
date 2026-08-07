/**
 * İkon üreteci — kaynak SVG'leri path verisine çevirir.
 *
 * Kaynaklar `src/components/ikon/kaynak/` içindedir ve Figma'dan
 * `download_assets` ile çekilir; elle çizilmez.
 *
 * İki kanvas boyutu birlikte yaşar:
 *   24×24 — Uicons by Flaticon (Solid), genel arayüz
 *   28×28 — `nav-*` öneki, projenin kendi Figma dosyasındaki tab bar ikonları
 *
 * Çalıştırma: node scripts/ikon-uret.mjs
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// fileURLToPath şart: `URL.pathname` boşlukları %20 olarak kodlar ve proje
// yolunda boşluk var ("My Projects/Personal Finance App").
const KAYNAK = fileURLToPath(new URL("../src/components/ikon/kaynak/", import.meta.url));
const HEDEF = fileURLToPath(new URL("../src/components/ikon/yollar.ts", import.meta.url));

/**
 * Kanvas uyumlama.
 *
 * `nav-*` ikonlarının çoğu tab bar çerçevesinden çekildiği için 28 kanvasta ve
 * mürekkebi kanvasın ~%66'sını kaplıyor. İkon kütüphanesinden tek başına
 * çekilenler ise 24 kanvasta ve ~%83 kaplıyor — aynı pikselde belirgin biçimde
 * daha iri görünürler. Buradaki dönüşüm onları 28 kanvasa ve aynı optik ölçeğe
 * oturtur.
 *
 * Türetme: mürekkep 20×20 ve (12,12) merkezli → hedef 18,5 kenar, (14,14)
 * merkez ⇒ ölçek 18,5/20 = 0,925 · öteleme 14 − 0,925·12 = 2,9.
 */
const UYUMLAMA = {
  "nav-wallet": { kutu: 28, donusum: "translate(2.9 2.9) scale(0.925)" },
};

const ikonlar = {};

for (const dosya of readdirSync(KAYNAK)
  .filter((f) => f.endsWith(".svg"))
  .sort()) {
  const ad = dosya.replace(".svg", "");
  const icerik = readFileSync(KAYNAK + dosya, "utf8");

  // Kanvas boyutu viewBox'tan okunur — 24 ve 28 karışık olabilir
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(icerik);
  if (!vb) {
    console.error(`✗ ${ad}: viewBox okunamadı`);
    continue;
  }
  if (vb[1] !== vb[2]) console.warn(`⚠ ${ad}: kare olmayan kanvas ${vb[1]}×${vb[2]}`);
  const kutu = Number(vb[1]);

  const hamYollar = [...icerik.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);

  /*
   * Kanvas dışı path'leri ele. Figma bir ikonu kütüphane sayfasından dışa
   * aktarırken bazen onu SARAN ÇERÇEVENİN zeminini ve konturunu da path
   * olarak yazıyor; bunların koordinatları kanvasın çok dışında kalıyor
   * (ör. nav-wallet'ta −213…405, kanvas 24). Elenmezlerse ikon 20 kat büyük
   * bir dikdörtgene dönüşüyor. Arka plan <rect>'leri zaten yakalanmıyor.
   */
  /*
   * Eşik yayılıma bakar, koordinat sınırına değil: bezier kontrol noktaları
   * kanvası meşru biçimde taşabildiği için mutlak sınır meşru path'leri de
   * eliyordu. Mevcut sette ölçülen ayrışma nettir —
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

  const uyum = UYUMLAMA[ad];
  ikonlar[ad] = uyum
    ? { kutu: uyum.kutu, donusum: uyum.donusum, yollar: benzersiz }
    : { kutu, yollar: benzersiz };
  console.log(
    `  ${ad.padEnd(18)} ${kutu}×${kutu}${uyum ? ` → ${uyum.kutu} (uyumlandı)` : ""}  ` +
      `${yollar.length} path → ${benzersiz.length}`,
  );
}

const govde = Object.entries(ikonlar)
  .map(([ad, { kutu, donusum, yollar }]) => {
    const satirlar = [`    kutu: ${kutu},`];
    if (donusum) satirlar.push(`    donusum: "${donusum}",`);
    satirlar.push(`    yollar: [\n${yollar.map((y) => `      "${y}",`).join("\n")}\n    ],`);
    return `  "${ad}": {\n${satirlar.join("\n")}\n  },`;
  })
  .join("\n");

writeFileSync(
  HEDEF,
  `/**
 * ⚠️ ELLE DÜZENLENMEZ — scripts/ikon-uret.mjs tarafından üretilir.
 *    Kaynak SVG'ler: kaynak/ (Figma'dan download_assets ile çekildi)
 *
 * \`kutu\` = viewBox kenar uzunluğu. İki set bir arada:
 *   24 — Uicons by Flaticon (Solid) · ücretsiz kullanım ATIF ZORUNLU
 *        https://www.flaticon.com/uicons
 *   28 — \`nav-*\`: projenin kendi Figma dosyasındaki tab bar ikonları
 *        (Font Awesome 7 Pro Regular outline, lisans kullanıcıya ait)
 */

export const IKON_YOLLARI = {
${govde}
} as const;

export type IkonAdi = keyof typeof IKON_YOLLARI;
`,
);

console.log(`\n${Object.keys(ikonlar).length} ikon → src/components/ikon/yollar.ts`);
