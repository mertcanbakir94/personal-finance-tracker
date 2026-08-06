/**
 * Günlük fiyat çekme — GitHub Actions'ın çalıştırdığı ana script.
 *
 * Tasarım kuralları:
 *  1. IDEMPOTENT — iki kez çalışırsa bozulmaz (upsert)
 *  2. price_date kaynağın söylediği gündür, sistem tarihi DEĞİL
 *  3. TEFAS T−1'e yazar (fon NAV'ı ertesi iş günü yayınlanır)
 *  4. Bir kaynak düşerse diğerleri devam eder, hata bildirilir
 */

import { tcmbGunlukKurlar } from "./_lib/saglayici-tcmb";
import { supabaseAdmin } from "./_lib/supabase-admin";

const gorev = process.argv.find((a) => a.startsWith("--gorev="))?.split("=")[1] ?? "hepsi";

async function piyasa() {
  const db = supabaseAdmin();
  const kurlar = await tcmbGunlukKurlar();

  const { error } = await db.from("kurlar").upsert(kurlar, {
    onConflict: "kaynak_pb,hedef_pb,price_date,kaynak",
  });
  if (error) throw error;

  console.log(`✓ TCMB — ${kurlar.length} kur, price_date=${kurlar[0]?.price_date}`);

  // TODO: BIST kapanışı (isyatirimhisse) → fiyatlar
  // TODO: gram altın (GenelPara/Truncgil) → fiyatlar
}

async function tefas() {
  // TODO: tefas.gov.tr/api/funds/fonGnlBlgSiraliGetir
  // ⚠️ 6 istek/dk limiti — günde 1 TOPLU çağrı yap
  // ⚠️ Dönen fiyatı T−1 tarihine yaz, T'ye değil
  console.log("→ TEFAS henüz uygulanmadı");
}

async function haftasonu() {
  // TODO: altın/döviz snapshot, bayat_mi = true
  console.log("→ Hafta sonu snapshot henüz uygulanmadı");
}

async function main() {
  const hatalar: unknown[] = [];
  const calistir = async (ad: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.error(`✗ ${ad}:`, e);
      hatalar.push(e);
    }
  };

  if (gorev === "piyasa" || gorev === "hepsi") await calistir("piyasa", piyasa);
  if (gorev === "tefas" || gorev === "hepsi") await calistir("tefas", tefas);
  if (gorev === "haftasonu" || gorev === "hepsi") await calistir("haftasonu", haftasonu);

  if (hatalar.length > 0) {
    console.error(`${hatalar.length} kaynak başarısız`);
    process.exit(1);
  }
}

main();
