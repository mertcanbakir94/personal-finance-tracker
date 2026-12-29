import { appendFileSync } from "node:fs";

/**
 * Cron çıktısı — konsol + GitHub annotation + adım özeti.
 *
 * 🔴 NEDEN VAR: kısmi hatalar yalnızca `console.error` ile basılıyordu. Job
 *    yeşil bitiyor, "⚠ TEFAS EMK: fetch failed" satırı logun içinde
 *    kayboluyordu (28 Eyl 2026, run 36452956077 — üç fon tipi haftalardır
 *    çekilemiyordu, kimse görmedi). Annotation run sayfasının en üstünde
 *    görünür; özet (`$GITHUB_STEP_SUMMARY`) logu açmadan okunur.
 *
 * GitHub dışında (yerel çalıştırma) yalnızca konsola yazar.
 */

const GITHUB_MI = process.env.GITHUB_ACTIONS === "true";

/**
 * Kişisel ayrıntı (hesap adı, kategori, portföydeki sembol) — Actions'ta genel
 * metne iner. Repo public: run logları ve özetler herkese açık. Yerelde ayrıntı
 * aynen görünür.
 */
export function gizli(ayrinti: string, genel: string): string {
  return GITHUB_MI ? genel : ayrinti;
}

/** Workflow komutunun veri kısmı — `%`, CR ve LF kaçırılmazsa mesaj bölünür. */
function kacir(metin: string): string {
  return metin.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

function ozeteEkle(satir: string): void {
  const dosya = process.env.GITHUB_STEP_SUMMARY;
  if (!dosya) return;
  try {
    appendFileSync(dosya, `${satir}\n`);
  } catch (e) {
    // Özet süs; yazılamaması fiyat yazımını durdurmamalı
    console.error("Adım özeti yazılamadı:", e);
  }
}

export function ozetBasligi(baslik: string): void {
  ozeteEkle(`### ${baslik}\n`);
}

export function basariBildir(mesaj: string): void {
  console.log(`✓ ${mesaj}`);
  ozeteEkle(`- ✓ ${mesaj}`);
}

/** Kısmi hata — job yeşil kalır ama run sayfasında sarı uyarı çıkar. */
export function uyariBildir(mesaj: string): void {
  console.log(GITHUB_MI ? `::warning::${kacir(mesaj)}` : `⚠ ${mesaj}`);
  ozeteEkle(`- ⚠ ${mesaj}`);
}

/** Kaynak düştü — çağıran ayrıca non-zero exit ile bitirir. */
export function hataBildir(mesaj: string): void {
  console.log(GITHUB_MI ? `::error::${kacir(mesaj)}` : `✗ ${mesaj}`);
  ozeteEkle(`- ✗ **${mesaj}**`);
}
