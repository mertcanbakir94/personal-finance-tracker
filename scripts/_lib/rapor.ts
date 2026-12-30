import { appendFileSync } from "node:fs";

/** Cron output: console, GitHub annotations and the job summary. */

const GITHUB_MI = process.env.GITHUB_ACTIONS === "true";

/**
 * Replaces personal details (account name, category, held symbol) with a generic text on GitHub
 * Actions, where logs may be public.
 */
export function gizli(ayrinti: string, genel: string): string {
  return GITHUB_MI ? genel : ayrinti;
}

/** Escapes the data part of a workflow command. */
function kacir(metin: string): string {
  return metin.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

function ozeteEkle(satir: string): void {
  const dosya = process.env.GITHUB_STEP_SUMMARY;
  if (!dosya) return;
  try {
    appendFileSync(dosya, `${satir}\n`);
  } catch (e) {
    // A failed summary must not stop the price update.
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

/** Partial failure: the job stays green and shows a warning. */
export function uyariBildir(mesaj: string): void {
  console.log(GITHUB_MI ? `::warning::${kacir(mesaj)}` : `⚠ ${mesaj}`);
  ozeteEkle(`- ⚠ ${mesaj}`);
}

/** Source failure: the caller also exits with a non-zero code. */
export function hataBildir(mesaj: string): void {
  console.log(GITHUB_MI ? `::error::${kacir(mesaj)}` : `✗ ${mesaj}`);
  ozeteEkle(`- ✗ **${mesaj}**`);
}
