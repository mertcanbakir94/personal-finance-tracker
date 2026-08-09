"use server";

import { revalidatePath } from "next/cache";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/** Görünen adın üst sınırı. Sidebar ve profil kartı bunu kırpmadan taşıyor. */
const EN_FAZLA_KARAKTER = 60;

export interface EylemSonucu {
  hata?: string;
}

/**
 * Görünen adı günceller.
 *
 * 🔴 İlk satır oturum kontrolü. RLS son savunma hattı, TEK hat değil
 * (AGENTS): politika bir gün gevşetilirse burada da bir kapı olmalı.
 *
 * 🔴 `where id = profil.id` — istemciden gelen bir kimlik YOK. Fonksiyon
 * yalnızca bir metin alıyor, kimi güncelleyeceğini oturumdan öğreniyor; yani
 * "başkasının adını değiştir" diye bir çağrı şekli hiç kurulamıyor.
 *
 * `kullanici_adi`, `rol` ve `aktif_mi` zaten `kendi_adini_gunceller`
 * politikasının `with check`'inde sabitli; bu eylem yalnızca `ad` yazıyor.
 */
export async function adiGuncelle(ad: string): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: "Oturumun düşmüş görünüyor. Yeniden giriş yap." };

  const temiz = ad.trim();
  if (temiz.length === 0) return { hata: "Ad boş olamaz." };
  if (temiz.length > EN_FAZLA_KARAKTER) {
    return { hata: `Ad en fazla ${EN_FAZLA_KARAKTER} karakter olabilir.` };
  }

  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("profiller").update({ ad: temiz }).eq("id", profil.id);

  if (error) {
    /*
     * Veritabanı mesajı kullanıcıya GİTMİYOR: şema adları ve kısıt isimleri
     * ona bir şey anlatmaz, üstelik altyapıyı sızdırır.
     */
    return { hata: "Ad kaydedilemedi. Tekrar dene." };
  }

  /*
   * Ad sunucuda çiziliyor (layout → Kabuk bağlamı → sidebar, profil kartı,
   * mobil avatar). Yeniden doğrulanmazsa kullanıcı kaydettiği adı ancak sert
   * bir yenilemeden sonra görürdü. `"layout"` kapsamı şart: ad kabukta yaşıyor,
   * tek bir sayfada değil.
   */
  revalidatePath("/", "layout");
  return {};
}
