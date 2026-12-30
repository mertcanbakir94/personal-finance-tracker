"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { type OturumProfili, oturumProfili, sentetikEposta } from "@/lib/kimlik";
import { zorunluOrtam } from "@/lib/ortam";
import { supabaseSunucu } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import {
  EN_AZ_SIFRE,
  type EylemSonucu,
  KULLANICI_ADI_DESENI,
  type SifreSonucu,
  type YonetilenKullanici,
} from "./tipler";

/**
 * User management. The only place in the app that reads `SUPABASE_SERVICE_ROLE_KEY`, which
 * bypasses RLS.
 */

const SIFRE_UZUNLUGU = 20;

const ALFABE = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Generates the password on the server. */
function sifreUret(): string {
  const bayt = new Uint32Array(SIFRE_UZUNLUGU);
  crypto.getRandomValues(bayt);
  return Array.from(bayt, (b) => ALFABE[b % ALFABE.length]).join("");
}

const YETKISIZ = "Bu işlem için yönetici olman gerekiyor.";

/** The signed-in admin, or `null`. Every export starts with this check. */
async function yonetici(): Promise<OturumProfili | null> {
  const profil = await oturumProfili();
  return profil?.rol === "admin" ? profil : null;
}

const ANAHTAR_YOK =
  "Sunucuda SUPABASE_SERVICE_ROLE_KEY tanımlı değil. Kullanıcı açma, şifre atama ve silme bu anahtar olmadan çalışmaz.";

/** Service role client, or `null` without a key, so the page can still show the list. */
function yoneticiIstemcisi() {
  const anahtar = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!anahtar) return null;

  return createClient<Database>(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    anahtar,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

const tazele = () => revalidatePath("/ayarlar/kullanicilar");

/** User id format. The admin API throws on an invalid id instead of returning an error. */
const KIMLIK_DESENI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KULLANICI_YOK = "Kullanıcı bulunamadı.";

/** Ban duration of an inactive account: 100 years, meaning permanent. */
const KALICI_YASAK = "876000h";
const YASAK_YOK = "none";

function kullaniciAdiniDenetle(ham: string): { ad: string } | { hata: string } {
  const ad = ham.trim().toLowerCase();
  if (ad === "") return { hata: "Kullanıcı adını gir" };
  if (!KULLANICI_ADI_DESENI.test(ad)) {
    return { hata: "Kullanıcı adı 3-32 karakter olmalı; yalnızca küçük harf, rakam ve _" };
  }
  return { ad };
}

/** User list for the admin. Profiles are read with the admin's own session. */
export async function kullanicilariListele(): Promise<{
  kullanicilar: YonetilenKullanici[];
  hata?: string;
  uyari?: string;
}> {
  const ben = await yonetici();
  if (!ben) return { kullanicilar: [], hata: YETKISIZ };

  const oturum = await supabaseSunucu();
  const { data: profiller, error } = await oturum
    .from("profiller")
    .select("id, kullanici_adi, ad, rol, aktif_mi, olusturuldu")
    .order("olusturuldu", { ascending: true });

  if (error) return { kullanicilar: [], hata: "Kullanıcılar okunamadı." };

  const yonetim = yoneticiIstemcisi();
  const sonGirisler = new Map<string, string | null>();
  if (yonetim) {
    const { data: auth } = await yonetim.auth.admin.listUsers({ page: 1, perPage: 200 });
    for (const u of auth?.users ?? []) sonGirisler.set(u.id, u.last_sign_in_at ?? null);
  }

  return {
    uyari: yonetim ? undefined : ANAHTAR_YOK,
    kullanicilar: (profiller ?? []).map((p) => ({
      id: p.id,
      kullaniciAdi: p.kullanici_adi,
      ad: p.ad,
      rol: p.rol,
      aktif: p.aktif_mi,
      sonGiris: sonGirisler.get(p.id) ?? null,
      benMiyim: p.id === ben.id,
    })),
  };
}

/** Creates a user. The role is always `kullanici`. */
export async function kullaniciOlustur(girdi: {
  kullaniciAdi: string;
  ad: string;
}): Promise<SifreSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };

  const denetim = kullaniciAdiniDenetle(girdi.kullaniciAdi);
  if ("hata" in denetim) return { hata: denetim.hata };
  const kullaniciAdi = denetim.ad;

  const supabase = yoneticiIstemcisi();
  if (!supabase) return { hata: ANAHTAR_YOK };

  const { data: mevcut } = await supabase
    .from("profiller")
    .select("id")
    .eq("kullanici_adi", kullaniciAdi)
    .maybeSingle();
  if (mevcut) return { hata: `${kullaniciAdi} kullanılıyor. Başka bir ad seç.` };

  const sifre = sifreUret();

  const { data: yeni, error: authHatasi } = await supabase.auth.admin.createUser({
    email: sentetikEposta(kullaniciAdi),
    password: sifre,
    email_confirm: true,
  });

  if (authHatasi || !yeni?.user) {
    return { hata: `${kullaniciAdi} kullanılıyor. Başka bir ad seç.` };
  }

  const { error: profilHatasi } = await supabase.from("profiller").insert({
    id: yeni.user.id,
    kullanici_adi: kullaniciAdi,
    ad: girdi.ad.trim() === "" ? null : girdi.ad.trim(),
    rol: "kullanici",
    aktif_mi: true,
    olusturan: ben.id,
  });

  if (profilHatasi) {
    await supabase.auth.admin.deleteUser(yeni.user.id);
    return { hata: "Kullanıcı oluşturulamadı. Tekrar dene." };
  }

  tazele();
  return { sifre };
}

export async function sifreAta(id: string): Promise<SifreSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };
  if (!KIMLIK_DESENI.test(id)) return { hata: KULLANICI_YOK };

  const sifre = sifreUret();
  if (sifre.length < EN_AZ_SIFRE) return { hata: "Şifre en az 12 karakter olmalı" };

  const supabase = yoneticiIstemcisi();
  if (!supabase) return { hata: ANAHTAR_YOK };

  const { error } = await supabase.auth.admin.updateUserById(id, { password: sifre });
  if (error) return { hata: "Şifre atanamadı. Tekrar dene." };

  return { sifre };
}

/** Changes the display name. The username and the role cannot be changed. */
export async function adiDegistir(id: string, ad: string): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };
  if (!KIMLIK_DESENI.test(id)) return { hata: KULLANICI_YOK };

  const temiz = ad.trim();
  if (temiz.length > 60) return { hata: "Ad en fazla 60 karakter olabilir." };

  const supabase = await supabaseSunucu();
  const { error } = await supabase
    .from("profiller")
    .update({ ad: temiz === "" ? null : temiz })
    .eq("id", id);

  if (error) return { hata: "Ad kaydedilemedi. Tekrar dene." };

  tazele();
  return {};
}

/** Deactivates or reactivates a user. Admins cannot deactivate themselves. */
export async function aktifligiDegistir(id: string, aktif: boolean): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };
  if (!KIMLIK_DESENI.test(id)) return { hata: KULLANICI_YOK };

  if (id === ben.id && !aktif) {
    return { hata: "Kendi hesabını kapatamazsın — sonra geri giremezsin." };
  }

  const yonetim = yoneticiIstemcisi();

  if (aktif && yonetim) {
    const { error } = await yonetim.auth.admin.updateUserById(id, { ban_duration: YASAK_YOK });
    if (error) return { hata: "Hesap açılamadı. Tekrar dene." };
  }

  const supabase = await supabaseSunucu();
  const { data, error } = await supabase
    .from("profiller")
    .update({ aktif_mi: aktif })
    .eq("id", id)
    .select("id");
  if (error) return { hata: "Kaydedilemedi. Tekrar dene." };
  if (data.length === 0) return { hata: KULLANICI_YOK };

  tazele();

  if (!aktif && yonetim) {
    const { error: yasakHatasi } = await yonetim.auth.admin.updateUserById(id, {
      ban_duration: KALICI_YASAK,
    });
    if (yasakHatasi) {
      return {
        hata: "Hesap uygulamada kapatıldı ama yeniden girişi engellenemedi. Tekrar dene.",
      };
    }
  }

  return {};
}

/** Deletes a user and all their financial data through cascading deletes. */
export async function kullaniciSil(id: string): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };
  if (!KIMLIK_DESENI.test(id)) return { hata: KULLANICI_YOK };

  if (id === ben.id) return { hata: "Kendi hesabını silemezsin." };

  const supabase = yoneticiIstemcisi();
  if (!supabase) return { hata: ANAHTAR_YOK };

  const { error } = await supabase.auth.admin.deleteUser(id);
  if (error) return { hata: "Kullanıcı silinemedi. Tekrar dene." };

  tazele();
  return {};
}
