"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { SIRA_COOKIE } from "@/config/ozet-widgetlari";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { SifirlamaSonucu } from "./tipler";

/**
 * Tüm veriyi sıfırla — hesap "yeni açılmış" hâline döner.
 *
 * 🔴 YALNIZCA ÇAĞIRANIN KENDİ VERİSİ. Admin bu düğmeye bastığında alt
 * kullanıcıların finansal verisine dokunulmuyor (kullanıcı kararı, 20 Ağu
 * 2026). Yönetici kapısı yetki genişletmek için değil, yıkıcı eylemi alt
 * kullanıcıdan uzak tutmak için var.
 *
 * 🔴 SERVICE-ROLE YOK. Silme kullanıcının KENDİ oturumuyla yapılıyor; `hesaplar`,
 * `islemler`, `bakiye_snapshotlari` ve `yatirim_islemleri` üzerindeki `sahibi_hepsi`
 * politikası (`for all`, `auth.uid() = user_id`) DELETE'i zaten açıyor. RLS'i
 * bypass eden anahtar en az yetki ilkesine aykırı olurdu (AGENTS §9-10) — ve
 * asıl kazanç şu: o anahtarla yazılsaydı bir kod hatası BÜTÜN kullanıcıların
 * satırlarını süpürebilirdi. Oturum anahtarıyla bu fiziksel olarak mümkün değil.
 *
 * 🔴 REFERANS VERİSİ DURUYOR: `enstrumanlar`, `enstruman_katalogu`, `kurumlar`,
 * `fiyatlar`, `kurlar`, `enflasyon_endeksi`, `piyasa_tatilleri`. Bunlar
 * kullanıcının girdiği veri değil, piyasanın kendisi — hiçbiri `user_id`
 * taşımıyor ve hepsi diğer kullanıcılarla ORTAK. `enstrumanlar`ın zaten DELETE
 * politikası da yok (`20260812140000_enstruman_ekleme_politikasi.sql`).
 *
 * ⚠️ ATOMİK DEĞİL. Supabase istemcisi çok ifadeli işlem açamıyor; tek atomik yol
 * bir Postgres fonksiyonu olurdu ama bu projede migration'lar SQL Editor'den
 * ELLE uygulanıyor (`KURULUM.md §3`) — arayüz fonksiyondan önce yayına çıkarsa
 * düğme bozuk olurdu. Bunun yerine silme İDEMPOTENT tutuldu: yarıda kalırsa
 * tekrar basmak kalanı siler, ara durum geçerli bir durumdur (eksik veriyle
 * çalışan bir hesap) ve hata mesajı kullanıcıya bunu açıkça söylüyor.
 */

/* Eylemi KİMİN yapabileceğini söylüyor. "Bu işlem yalnızca yöneticiye açık"
   edilgen ve kurumsaldı; okuyan kişi kendi durumunu cümleden çıkarmak zorunda
   kalıyordu. */
const YETKISIZ = "Bunu yalnızca yönetici yapabilir.";

/**
 * Yarıda kalan silmenin mesajı.
 *
 * 🔴 "Hiçbir şey silinmedi" YAZILAMAZ — bir kısmı silinmiş olabilir ve
 * kullanıcıya olmayan bir kesinlik satmak, bayat fiyatı taze göstermekle aynı
 * hata olurdu.
 *
 * Son cümle yalnızca "tekrar dene" demiyor, tekrar denemenin NE yapacağını da
 * söylüyor: silme idempotent, ikinci deneme kalanı götürüyor. Yoksa kullanıcı
 * "yarım kalmış bir işi tekrar tetiklersem daha mı bozulur?" diye tereddüt
 * eder ve ekranı yarı silinmiş hâlde bırakır.
 */
const YARIM =
  "Sıfırlama yarıda kaldı. Verinin bir kısmı silinmiş olabilir; tekrar denersen kalanı da gider.";

/**
 * Silme SIRASI: çocuklar önce, `hesaplar` en sonda.
 *
 * `islemler`, `bakiye_snapshotlari` ve `yatirim_islemleri` zaten `hesap_id …
 * on delete cascade` taşıyor, yani `hesaplar` tek başına da yeterdi. Yine de
 * tek tek siliniyor: sayım (`sorgular.ts`) ile silme aynı dört tabloya baksın
 * ve yarıda kalan bir çalışmanın ne bıraktığı sıradan okunabilsin.
 * `kredi_karti_detay`ın satırı `hesaplar` cascade'iyle gidiyor.
 *
 * ⚠️ `islemler` 29 Eyl 2026'ya kadar listede yoktu; cascade yüzünden yine
 * siliniyordu ama sayılmıyordu — onay kutusu işlemleri hiç anmıyordu.
 */
const SILME_SIRASI = ["islemler", "yatirim_islemleri", "bakiye_snapshotlari", "hesaplar"] as const;

export async function tumVeriyiSifirla(): Promise<SifirlamaSonucu> {
  const profil = await oturumProfili();
  /* Rol kontrolü SUNUCUDA. Arayüzdeki gizleme sunum, yetki değil: Server Action
     istemciden doğrudan da çağrılabilir (AGENTS §9). */
  if (profil?.rol !== "admin") return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  for (const tablo of SILME_SIRASI) {
    /* `user_id` filtresi RLS'in üstüne AYRICA yazılıyor — okumadaki kuralın
       tersi. PostgREST filtresiz DELETE'i zaten reddediyor ve burada ağı çift
       örmenin bedeli yok: RLS bir gün gevşetilse bile bu satır kapsamı
       kullanıcının kendi verisinde tutar. */
    const { error } = await supabase.from(tablo).delete().eq("user_id", profil.id);
    if (error) return { hata: YARIM };
  }

  /*
   * Özet düzeni de sıfırlanıyor: widget sırası kullanıcının GİRDİĞİ bir tercih
   * ve "yeni açılmış hesap" onu da hatırlamamalı. Çerez siliniyor, varsayılan
   * çereze YAZILMIYOR — yazmak onu açık tercih hâline getirirdi
   * (`ayarlar/ozet/eylemler.ts › varsayilanaDon`).
   */
  const kavanoz = await cookies();
  kavanoz.delete(SIRA_COOKIE);

  /*
   * TÜM ağaç tazeleniyor: silme Özet'in kartlarını, Portföy'ü, Cüzdan'ı ve
   * kabuktaki örnek veri kapısını (`hesapVarMi()` layout'ta okunuyor) aynı anda
   * hâl değiştiriyor. Dar bir `revalidatePath("/ayarlar/veri")` ekranların geri
   * kalanını eski veriyle bırakırdı (`features/hesaplar/actions.ts › tazele`).
   */
  revalidatePath("/", "layout");
  return {};
}
