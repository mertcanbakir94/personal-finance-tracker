/**
 * App icon generator: builds the apple-touch-icon, the PWA icons and the favicon from one SVG
 * source.
 *
 * npm run uygulama-ikonu:uret
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const yol = (goreli) => fileURLToPath(new URL(goreli, import.meta.url));

/** The ₺ sign, drawn as a path because sharp cannot rely on installed fonts. */
const UC_YARICAP = 18;

/** Rounds a corner by `r` with a quadratic curve. */
function yuvarlakKose([ax, ay], [px, py], [bx, by], r = UC_YARICAP) {
  const birim = (x, y) => {
    const n = Math.hypot(x, y);
    return [x / n, y / n];
  };
  const [ux, uy] = birim(ax - px, ay - py);
  const [vx, vy] = birim(bx - px, by - py);
  const f = (n) => n.toFixed(1);
  return `L${f(px + ux * r)} ${f(py + uy * r)} Q${px} ${py} ${f(px + vx * r)} ${f(py + vy * r)}`;
}

/** Slanted bar with four outer corners. */
function cubuk(sol, sag, kalinlik = 55) {
  const k = [sol, sag, [sag[0], sag[1] + kalinlik], [sol[0], sol[1] + kalinlik]];
  const kose = (i) => yuvarlakKose(k[(i + 3) % 4], k[i], k[(i + 1) % 4]);
  const bas = k[3];
  const ilk = [(bas[0] + k[0][0]) / 2, (bas[1] + k[0][1]) / 2];
  return `<path d="M${ilk[0]} ${ilk[1]} ${kose(0)} ${kose(1)} ${kose(2)} ${kose(3)} Z"/>`;
}

const R = UC_YARICAP;
const LIRA = `
    <path d="M354 ${160 + R} Q354 160 ${354 + R} 160 L${474 - R} 160 Q474 160 474 ${160 + R} L474 716 C600 716 676 640 676 ${517 + R} Q676 517 ${676 + R} 517 L${791 - R} 517 Q791 517 791 ${517 + R} C791 720 650 834 474 834 L354 834 Z"/>
    ${cubuk([242, 389], [641, 226])}
    ${cubuk([242, 532], [641, 369])}`;

/** The glyph box is centred on the canvas at this scale. */
const OLCEK = 0.7;
const MERKEZ = [516.5, 497];

/** Places the ₺ sign; `dy` shifts it down for the depth layers. */
const lira = (renk, dy = 0) =>
  `<g transform="translate(${512 - MERKEZ[0] * OLCEK} ${520 - MERKEZ[1] * OLCEK + dy}) scale(${OLCEK})" fill="${renk}">${LIRA}
  </g>`;

/** Icon on a 1024 canvas. `olcek` scales the sign from the centre for maskable icons. */
function svg(olcek = 1) {
  const donustur =
    olcek === 1 ? "" : ` transform="translate(512 512) scale(${olcek}) translate(-512 -512)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" role="img" aria-label="Finans">
  <title>Finans</title>
  <defs>
    <linearGradient id="zemin" x1="0.15" y1="0" x2="0.75" y2="1">
      <stop offset="0" stop-color="#2A93FF"/>
      <stop offset="0.6" stop-color="#0A5BF0"/>
      <stop offset="1" stop-color="#0636B8"/>
    </linearGradient>
    <radialGradient id="tepe-isigi" cx="0.5" cy="0" r="0.75">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <filter id="bulanik" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
    <filter id="golge" x="-30%" y="-30%" width="160%" height="170%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="30" result="b"/>
      <feOffset in="b" dy="42" result="o"/>
      <feFlood flood-color="#001A66" flood-opacity="0.5"/>
      <feComposite in2="o" operator="in"/>
    </filter>
    <!-- Camın pahı: bulanık alfa üstüne sol üstten gelen ışık -->
    <filter id="pah" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="18" result="b"/>
      <feSpecularLighting in="b" surfaceScale="5" specularConstant="1.05" specularExponent="30" lighting-color="#FFFFFF" result="s">
        <feDistantLight azimuth="235" elevation="46"/>
      </feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in"/>
    </filter>
    <!-- Cam gövde: üstte daha beyaz, altta zemini daha çok gösteren -->
    <linearGradient id="cam" x1="0.3" y1="0.25" x2="0.6" y2="0.85">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.66"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.26"/>
    </linearGradient>
    <!-- Kenar çizgisi: ışık alan sol üst parlak, sağ alt sönük -->
    <linearGradient id="kenar" x1="0.25" y1="0.2" x2="0.75" y2="0.85">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="1"/>
      <stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.25"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.6"/>
    </linearGradient>
    <mask id="govde"><rect width="1024" height="1024"/>${lira("#FFFFFF")}</mask>
    <!-- İnce kenar halkası: şekil eksi 7 px aşındırılmış hâli -->
    <!-- Birleşik şekli içten 7 px aşındırmak için; parça parça çizgi çekmek
         çubukların gövdeyi kestiği yerde içeride kenar bırakıyordu. -->
    <filter id="asindir" x="-5%" y="-5%" width="110%" height="110%"><feMorphology operator="erode" radius="7"/></filter>
    <mask id="halka"><rect width="1024" height="1024"/>${lira("#FFFFFF")}<g filter="url(#asindir)">${lira("#000000")}</g></mask>
  </defs>

  <rect width="1024" height="1024" fill="url(#zemin)"/>
  <rect width="1024" height="1024" fill="url(#tepe-isigi)"/>

  <g${donustur}>
    <!-- Gölge -->
    <g filter="url(#golge)">${lira("#000000")}</g>

    <!-- Kalınlık: camın alt yüzü, gövdenin biraz altında daha koyu -->
    ${lira("#6FA2FF", 14)}
    ${lira("#9CC0FF", 7)}

    <!-- Gövde: arkadaki renkli ışık kayarak kırılıyor, üstüne cam dolgu -->
    <g mask="url(#govde)">
      <rect width="1024" height="1024" fill="#4A8DFF"/>
      <g filter="url(#bulanik)">
        <circle cx="360" cy="330" r="200" fill="#B5F1FF"/>
        <circle cx="700" cy="720" r="230" fill="#B79CFF"/>
      </g>
      <rect width="1024" height="1024" fill="url(#cam)"/>
      <g filter="url(#pah)">${lira("#FFFFFF")}</g>
    </g>

    <!-- Işık vuran ince kenar -->
    <rect width="1024" height="1024" fill="url(#kenar)" mask="url(#halka)"/>
  </g>
</svg>`;
}

const png = (kaynak, boyut, hedef) =>
  sharp(Buffer.from(kaynak)).resize(boyut, boyut).png({ compressionLevel: 9 }).toFile(hedef);

mkdirSync(yol("../public/icons/"), { recursive: true });
writeFileSync(yol("../src/app/icon.svg"), svg());
await Promise.all([
  png(svg(), 180, yol("../src/app/apple-icon.png")),
  png(svg(), 192, yol("../public/icons/icon-192.png")),
  png(svg(), 512, yol("../public/icons/icon-512.png")),
  png(svg(0.8), 512, yol("../public/icons/icon-maskable-512.png")),
]);
console.log("✓ uygulama ikonları üretildi");
