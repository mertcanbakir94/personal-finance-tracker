/**
 * İkon üreteci — Uicons setinden path verisi çıkarır.
 *
 * Akış:
 *   kullanilan.json  →  05-asset/.../svg/fi-sr-*.svg  →  kaynak/*.svg  →  yollar.ts
 *
 * Yeni ikon eklemek: `src/components/ikon/kullanilan.json` dosyasına bir satır
 * ekle, sonra `npm run ikon:uret`.
 *
 * ⚠️ Webfont BİLEREK kullanılmıyor. Setin woff2'si tek başına ~502 KB ve
 * 5059 ikonun tamamını yükler; projenin bundle bütçesi ~130 KB gzip. Burada
 * yalnızca manifeste yazılmış ikonların path verisi gömülür ve ağ üzerinden
 * ek istek gitmez.
 *
 * Varlık klasörü repo DIŞINDA (05-asset). Bulunamazsa üreteç, daha önce
 * kopyalanmış `kaynak/` dosyalarıyla çalışmayı sürdürür — böylece repoyu tek
 * başına klonlayan biri de ikonları yeniden üretebilir.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// fileURLToPath şart: `URL.pathname` boşlukları %20 olarak kodlar ve proje
// yolunda boşluk var ("My Projects/Personal Finance App").
const yol = (goreli) => fileURLToPath(new URL(goreli, import.meta.url));

const VARLIK = yol("../../05-asset/ikon/uicons-solid-rounded/svg/");
const KAYNAK = yol("../src/components/ikon/kaynak/");
const MANIFEST = yol("../src/components/ikon/kullanilan.json");
const HEDEF = yol("../src/components/ikon/yollar.ts");
/* Doküman kendi kopyasını taşır (bağımsız açılabilsin diye). Bu dosyayı da
   üreteç yazar — elle senkronlanan bir adım olarak bırakıldığında manifeste
   ikon eklenip doküman güncellenmiyor ve oradaki ikonlar sessizce boş çıkıyordu. */
const DOK_HEDEF = yol("../docs/ikonlar.js");

/*
 * Not — koordinatlara bakan bir "artık path" filtresi BİLEREK yok.
 *
 * Önceki sürüm, Figma'dan tek tek dışa aktarılan ikonlarda çerçeve/buton
 * artıklarını ayıklamak için path'in koordinat yayılımını ölçüyordu. Bu set
 * öyle değil: path'ler GÖRELİ komutlar kullanıyor (küçük harf m/h/v/c/a), yani
 * sayılar mutlak koordinat değil delta. Min-max'a bakmak burada geometrik
 * olarak anlamsız — `bank` ve `chart-line-up` bu yüzden yanlışlıkla "kanvas
 * dışı" damgası yiyor, `angle-right` ile `gem` ise tek path'lerini kaybediyordu.
 *
 * Setin kendisi zaten temiz: dosya başına tek ikon, arka plan dikdörtgeni yok.
 * Bu yüzden heuristik yerine aşağıda yapısal denetim var.
 */

/*
 * 🔴 Sette her ikon path'lerden İBARET DEĞİL — bazıları dairesel parçaları
 * `<circle>` olarak taşıyor (`user-add`ın kafası, `eye`in gözbebeği, `list`in
 * madde imleri). Üreteç yalnızca `<path>` topladığı için bu parçalar sessizce
 * düşüyordu: ekranda kafasız bir gövde, iris'siz bir göz çıkıyordu ve hiçbir
 * uyarı verilmiyordu.
 *
 * `Ikon` bileşeni yalnızca `<path>` çiziyor; bileşene ikinci bir şekil türü
 * eklemek yerine daire burada path'e çevriliyor — böylece "ikon = path listesi"
 * sözleşmesi tek parça kalıyor ve çalışma anına yeni bir dal girmiyor.
 *
 * İki yarım yay: yatay çapın iki ucu arasında `a` komutuyla gidip geliyor.
 * Tek yaylı gösterim (başlangıç = bitiş) yozlaşmış olur ve hiçbir şey çizmez.
 */
function daireYollari(icerik) {
  const dairoid = /<(circle|ellipse)\b([^>]*)\/?>/g;
  const oznitelik = (metin, ad) => {
    const m = new RegExp(`\\b${ad}="([-\\d.]+)"`).exec(metin);
    return m ? Number(m[1]) : null;
  };

  const cikti = [];
  for (const [, tur, govde] of icerik.matchAll(dairoid)) {
    const cx = oznitelik(govde, "cx") ?? 0;
    const cy = oznitelik(govde, "cy") ?? 0;
    const rx = tur === "circle" ? oznitelik(govde, "r") : oznitelik(govde, "rx");
    const ry = tur === "circle" ? rx : oznitelik(govde, "ry");
    if (rx === null || ry === null || rx <= 0 || ry <= 0) continue;
    cikti.push(
      `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${rx * 2},0a${rx},${ry} 0 1,0 ${-rx * 2},0Z`,
    );
  }
  return cikti;
}

const { ikonlar: istenen } = JSON.parse(readFileSync(MANIFEST, "utf8"));
const varlikVar = existsSync(VARLIK);
if (!varlikVar) {
  console.warn(`⚠ Varlık klasörü yok: ${VARLIK}`);
  console.warn("  Kopyalama atlanıyor, mevcut kaynak/ dosyalarıyla üretiliyor.\n");
}

const ikonlar = {};
const sorunlar = [];

for (const [ad, uiconsAdi] of Object.entries(istenen).sort(([a], [b]) => a.localeCompare(b))) {
  const kaynakDosya = `${KAYNAK}${ad}.svg`;

  // Varlık klasöründen tazele; yoksa daha önce kopyalanmışa düş
  if (varlikVar) {
    const varlikDosya = `${VARLIK}${uiconsAdi}.svg`;
    if (!existsSync(varlikDosya)) {
      sorunlar.push(`${ad}: sette bulunamadı (${uiconsAdi}.svg)`);
      continue;
    }
    // Düz kopya değil: <title> eklenir. Hem erişilebilirlik denetimini geçer
    // hem de dosyayı tek başına açan biri hangi ikon olduğunu görür.
    const ham = readFileSync(varlikDosya, "utf8");
    writeFileSync(
      kaynakDosya,
      ham.includes("<title>") ? ham : ham.replace(/(<svg[^>]*>)/, `$1<title>${ad}</title>`),
    );
  } else if (!existsSync(kaynakDosya)) {
    sorunlar.push(`${ad}: ne varlık klasöründe ne kaynak/ içinde var`);
    continue;
  }

  const icerik = readFileSync(kaynakDosya, "utf8");

  // Kanvas — ondalık olabilir (sette 23 ikon 511.991 gibi değerler taşıyor)
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(icerik);
  if (!vb) {
    sorunlar.push(`${ad}: viewBox okunamadı`);
    continue;
  }
  if (vb[1] !== vb[2]) sorunlar.push(`${ad}: kare olmayan kanvas ${vb[1]}×${vb[2]}`);
  const kutu = Number(vb[1]);

  // Yapısal denetim: <rect>/<image>/<mask> görülürse dosya bir ikon değil,
  // kompozisyon ya da çerçevelenmiş dışa aktarımdır — bildir.
  for (const etiket of ["rect", "image", "mask", "clipPath"]) {
    if (icerik.includes(`<${etiket}`)) sorunlar.push(`${ad}: beklenmedik <${etiket}> içeriyor`);
  }

  const yollar = [
    ...new Set([
      ...[...icerik.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]),
      ...daireYollari(icerik),
    ]),
  ];
  if (yollar.length === 0) {
    sorunlar.push(`${ad}: çizilebilir şekil yok`);
    continue;
  }

  ikonlar[ad] = { kutu, yollar };
}

// Manifestte olmayan artık kaynak dosyalarını bildir — sessizce birikmesinler
if (existsSync(KAYNAK)) {
  const fazlalik = readdirSync(KAYNAK)
    .filter((f) => f.endsWith(".svg"))
    .map((f) => f.replace(".svg", ""))
    .filter((ad) => !(ad in istenen));
  if (fazlalik.length) sorunlar.push(`kaynak/ içinde manifestte olmayan: ${fazlalik.join(", ")}`);
}

const govde = Object.entries(ikonlar)
  .map(
    ([ad, { kutu, yollar }]) =>
      `  "${ad}": {\n    kutu: ${kutu},\n    yollar: [\n${yollar.map((y) => `      "${y}",`).join("\n")}\n    ],\n  },`,
  )
  .join("\n");

writeFileSync(
  HEDEF,
  `/**
 * ⚠️ ELLE DÜZENLENMEZ — scripts/ikon-uret.mjs tarafından üretilir.
 *    Hangi ikonların girdiği: kullanilan.json · kaynak SVG'ler: kaynak/
 *
 * Uicons by Flaticon — Solid Rounded (fi-sr-*).
 * ⚠️ Ücretsiz kullanımda ATIF ZORUNLU: "Uicons by Flaticon"
 *    https://www.flaticon.com/uicons
 *
 * \`kutu\` = viewBox kenar uzunluğu; sette çoğu 24, bir kısmı 512 tabanlı.
 */

export const IKON_YOLLARI = {
${govde}
} as const;

export type IkonAdi = keyof typeof IKON_YOLLARI;
`,
);

writeFileSync(
  DOK_HEDEF,
  `/* ÜRETİLDİ — src/components/ikon/yollar.ts kopyası. Elle düzenleme.
   Uicons by Flaticon — Solid Rounded · ücretsiz kullanımda ATIF ZORUNLU
   https://www.flaticon.com/uicons

   Klasik script (ES modül DEĞİL): file:// üzerinden modül importları
   CORS ile bloklanır, dosya çift tıklamayla açılabilsin diye. */
globalThis.IKONLAR = {
${govde}
};
`,
);

const kutular = [...new Set(Object.values(ikonlar).map((i) => i.kutu))].sort((a, b) => a - b);
console.log(
  `${Object.keys(ikonlar).length} ikon → src/components/ikon/yollar.ts  (kanvas: ${kutular.join(", ")})`,
);
if (sorunlar.length) {
  console.warn(`\n⚠ ${sorunlar.length} sorun:`);
  for (const s of sorunlar) console.warn(`  · ${s}`);
  process.exitCode = 1;
}
