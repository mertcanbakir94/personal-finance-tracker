import { supabaseSunucu } from "@/lib/supabase/server";
import type { SifirlamaOzeti } from "./tipler";

/**
 * Sıfırlamada silinecek satırların SAYIMI — yalnızca Server Component'lerden.
 *
 * 🔴 `"use server"` YOK ve olmamalı — `features/hesaplar/sorgular.ts`teki aynı
 * kural. Bu dosya Server Action modülü değil; okuma sunucuda kalıyor, istemciye
 * yalnızca `SifirlamaOzeti` prop olarak iniyor (AGENTS §5).
 *
 * 🔴 `user_id` FİLTRESİ YOK — kapsamı RLS çiziyor (`sahibi_hepsi`,
 * `20260806090100_rls.sql`). Aynı kuralı bir de elle yazmak ikinci bir doğruluk
 * kaynağı olurdu. Sıfırlama eyleminin kendisi de aynı politikaya yaslanıyor,
 * yani sayım ile silme BİREBİR aynı satır kümesini görüyor — sayımın "3 hesap"
 * deyip silmenin başka bir kümeye dokunması mümkün değil.
 */

/** Sayılabilen tablolar — üçü de `id` taşıyor ve `actions.ts` üçünü siliyor. */
type SayilanTablo = "hesaplar" | "bakiye_snapshotlari" | "yatirim_islemleri";

/**
 * Üç tablonun satır sayısı.
 *
 * 🔴 Hata hâlinde FIRLATMIYOR, sıfır dönüyor. Bu sayım Ayarlar › Veri sayfasını
 * çiziyor; geçici bir okuma hatası export ve tazelik bölümlerini de birlikte
 * düşürürdü. Sıfır dönmesi güvenli taraf: onay kutusu "silinecek veri yok"
 * diyor ve buton kapalı kalıyor, yani yanlış sayıya dayanarak silme yapılmıyor.
 *
 * `head: true` + `count: "exact"`: satır gövdesi taşınmıyor, yalnızca sayı
 * (`features/hesaplar/sorgular.ts › hesapVarMi`).
 */
export async function sifirlanacakOzet(): Promise<SifirlamaOzeti> {
  const supabase = await supabaseSunucu();

  const say = async (tablo: SayilanTablo): Promise<number> => {
    const { count, error } = await supabase
      .from(tablo)
      .select("id", { count: "exact", head: true });
    return error ? 0 : (count ?? 0);
  };

  /*
   * Üç sayım birbirinden bağımsız — sıralı beklemenin sebebi yok.
   *
   * Demet olarak yazılıyor, `TABLOLAR.map()` olarak değil: dizi üzerinden
   * dönen sonucu yapıbozuma uğratmak `noUncheckedIndexedAccess` altında üç
   * alanı da `number | undefined` yapıyordu.
   */
  const [hesap, bakiyeKaydi, yatirimIslemi] = await Promise.all([
    say("hesaplar"),
    say("bakiye_snapshotlari"),
    say("yatirim_islemleri"),
  ]);

  return { hesap, bakiyeKaydi, yatirimIslemi };
}
