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
 * Alt kullanıcı yönetimi — TEK service-role yüzeyi.
 *
 * 🔴 `SUPABASE_SERVICE_ROLE_KEY` yalnızca bu dosyada okunur (AGENTS §10).
 * Anahtar RLS'i tamamen bypass eder: onunla açılan istemci her satırı görür ve
 * yazar. Bu yüzden dosyada tek bir kural var — **her export'un ilk satırı
 * `yonetici()`**. Kontrolü atlayan bir export, kimliği doğrulanmış herhangi bir
 * kullanıcıya tüm veritabanını açar.
 *
 * 🔴 Rol `profiller` tablosundan okunuyor (`oturumProfili`), JWT claim'inden
 * DEĞİL: claim kullanıcının elindeki token'da taşınır ve yetki düşürüldükten
 * sonra token yenilenene kadar geçerli kalmaya devam eder.
 *
 * ⚠️ Bu dosya bir Client Component'ten import EDİLMEZ; istemci yalnızca
 * `./tipler`i alır.
 */

/** Üretilen şifrenin uzunluğu — yöneticinin elle yazacağı bir şey değil. */
const SIFRE_UZUNLUGU = 20;

/*
 * Karışma ihtimali olan karakterler alfabeden ÇIKARILDI: 0/O, 1/l/I. Bu şifre
 * çoğu zaman ekrandan okunup telefonda tekrarlanacak; "sıfır mı O mu" sorusu
 * bir destek turuna mal olur.
 */
const ALFABE = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Şifre üretimi SUNUCUDA.
 *
 * İstemcide üretilirken uzunluk ve alfabe kuralı, onu kullanan koddan ayrı bir
 * dosyada yaşıyordu; ikisi ayrı yerde durduğu sürece biri değişip diğeri
 * unutulabilirdi. Artık üreten de politikayı tutan da aynı modülde.
 *
 * `%` eşlemesi modulo yanlılığı taşır ama alfabe 56 harfli ve havuz 2³²:
 * yanlılık ~10⁻⁸ mertebesinde, 20 karakterlik şifrede ölçülebilir bir entropi
 * kaybı yok.
 */
function sifreUret(): string {
  const bayt = new Uint32Array(SIFRE_UZUNLUGU);
  crypto.getRandomValues(bayt);
  return Array.from(bayt, (b) => ALFABE[b % ALFABE.length]).join("");
}

const YETKISIZ = "Bu işlem için yönetici olman gerekiyor.";

/**
 * Oturumdaki yönetici; yoksa `null`.
 *
 * Her export bununla başlar. Ayrı bir `admin_mi()` RPC'si çağrılmıyor çünkü
 * `oturumProfili()` zaten `profiller`den okuyor ve pasif hesabı da eliyor —
 * ikinci bir gidiş-dönüş aynı gerçeği tekrar sorardı.
 */
async function yonetici(): Promise<OturumProfili | null> {
  const profil = await oturumProfili();
  return profil?.rol === "admin" ? profil : null;
}

const ANAHTAR_YOK =
  "Sunucuda SUPABASE_SERVICE_ROLE_KEY tanımlı değil. Kullanıcı açma, şifre atama ve silme bu anahtar olmadan çalışmaz.";

/**
 * Service-role istemcisi; anahtar yoksa `null`.
 *
 * 🔴 `zorunluOrtam` ile FIRLATMIYOR. Anahtar eksikken atılan hata bütün
 * `/ayarlar/kullanicilar` rotasını 500'e düşürüyordu — yönetici hiçbir şey
 * göremiyor, üstelik nedenini de yalnızca sunucu günlüğünde okuyabiliyordu.
 * Eksik yapılandırma, ekranın çökmesi değil ekranda YAZAN bir durum olmalı.
 *
 * `persistSession: false` ŞART: bu istemci bir kullanıcıyı temsil etmiyor.
 * Oturum saklamaya çalışırsa sunucuda paylaşılan bir depoya yazar ve bir
 * isteğin kimliği başka bir isteğe sızabilir.
 */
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

/** Kullanıcı adını normalize eder ve kurala uyup uymadığını söyler. */
function kullaniciAdiniDenetle(ham: string): { ad: string } | { hata: string } {
  const ad = ham.trim().toLowerCase();
  if (ad === "") return { hata: "Kullanıcı adını gir" };
  if (!KULLANICI_ADI_DESENI.test(ad)) {
    return { hata: "Kullanıcı adı 3-32 karakter olmalı; yalnızca küçük harf, rakam ve _" };
  }
  return { ad };
}

/**
 * Yönetim listesi.
 *
 * 🔴 Profiller yöneticinin KENDİ oturumuyla okunuyor, service-role ile değil.
 * `admin_hepsini_okur` politikası bu satırları zaten açıyor; RLS'i tamamen
 * bypass eden anahtarı, normal yetkinin yettiği bir okuma için kullanmak en az
 * yetki ilkesine aykırı olurdu (AGENTS §9).
 *
 * Anahtar yalnızca `last_sign_in_at` için gerekiyor — o alan `auth.users`ta ve
 * oraya admin API dışında erişilmiyor. Anahtar yoksa liste yine çalışıyor,
 * "son giriş" bilinmiyor olarak dönüyor: yapılandırma eksiği bütün ekranı
 * götürmemeli.
 *
 * ⚠️ Sayfalama yok: kullanıcı kitlesi yöneticinin yakın çevresi (akış dokümanı
 * §11). `perPage` yine de açıkça veriliyor — varsayılan 50'de sessizce kesilen
 * bir liste "kullanıcı kayboldu" diye okunurdu.
 */
export async function kullanicilariListele(): Promise<{
  kullanicilar: YonetilenKullanici[];
  hata?: string;
  /** Liste geldi ama yazma eylemleri kapalı — yapılandırma eksiği. */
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

/**
 * Yeni alt kullanıcı.
 *
 * Rol her zaman `kullanici`: ikinci bir yönetici olup olmayacağı hâlâ açık bir
 * ürün sorusu (akış dokümanı §11.2) ve geri alınması kolay olmayan bir yetki
 * yükseltmeyi karar verilmeden koda gömmek yanlış olurdu.
 */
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

  /* Önce nazik kontrol: benzersizlik kısıtı yine de son söz, ama oradan dönen
     ham veritabanı mesajı kullanıcıya gösterilemez. */
  const { data: mevcut } = await supabase
    .from("profiller")
    .select("id")
    .eq("kullanici_adi", kullaniciAdi)
    .maybeSingle();
  if (mevcut) return { hata: `${kullaniciAdi} kullanılıyor. Başka bir ad seç.` };

  const sifre = sifreUret();

  /* `email_confirm: true` — doğrulama maili diye bir şey yok; adres postalanamaz
     olduğu için (kimlik.ts) onaysız hesap hiçbir zaman aktifleşemezdi. */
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
    /*
     * 🔴 Geri alma ŞART. Profil satırı yazılamazsa `auth.users`ta profilsiz bir
     * kayıt kalır: o kullanıcı adı bir daha açılamaz (sentetik e-posta artık
     * dolu) ama hiçbir ekranda da görünmez — yönetici için görünmez bir duvar.
     */
    await supabase.auth.admin.deleteUser(yeni.user.id);
    return { hata: "Kullanıcı oluşturulamadı. Tekrar dene." };
  }

  tazele();
  return { sifre };
}

/** Yeni şifre üretip atar; şifre yalnızca bu dönüşte görünür, saklanmaz. */
export async function sifreAta(id: string): Promise<SifreSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };

  const sifre = sifreUret();
  /* Politikayı tutan yer burası: `SIFRE_UZUNLUGU` bir gün düşürülürse üretim
     sessizce zayıflamasın, burada dursun. */
  if (sifre.length < EN_AZ_SIFRE) return { hata: "Şifre en az 12 karakter olmalı" };

  const supabase = yoneticiIstemcisi();
  if (!supabase) return { hata: ANAHTAR_YOK };

  const { error } = await supabase.auth.admin.updateUserById(id, { password: sifre });
  if (error) return { hata: "Şifre atanamadı. Tekrar dene." };

  return { sifre };
}

/**
 * Görünen adı değiştirir. Kullanıcı adı ve rol buradan DEĞİŞTİRİLEMEZ.
 *
 * Yöneticinin kendi oturumuyla yazılıyor: `admin_yonetir` politikası bu satırı
 * zaten açıyor, service-role gereksiz. Anahtar eksikken de çalışması bu yüzden.
 */
export async function adiDegistir(id: string, ad: string): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };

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

/**
 * Pasifleştirir ya da geri açar.
 *
 * 🔴 Yönetici KENDİNİ pasifleştiremez. Şifremi-unuttum yok (akış dokümanı §8):
 * kendi hesabını kapatan tek yönetici uygulamaya bir daha giremez, kurtarma yolu
 * yalnızca Supabase panosu olur. Geri dönüşü uygulama içinde olmayan bir eylem
 * uygulama içinde sunulmamalı.
 *
 * İki katman var, ikisi de gerekli:
 *   1. `aktif_mi=false` — uygulamanın gerçek kapısı. Her istek `oturumProfili()`
 *      üzerinden geçiyor ve orada null dönüyor, yani erişim ANINDA kesiliyor.
 *      Yöneticinin kendi oturumuyla yazılıyor (`admin_yonetir` politikası).
 *   2. `signOut` — refresh token'ı da düşürür. Bu service-role istiyor. Anahtar
 *      yoksa atlanıyor: 1. katman zaten uygulamayı kapatıyor, elde kalan access
 *      token yalnızca doğrudan Supabase'e giderken işe yarardı ve orada da RLS
 *      kullanıcıyı kendi verisiyle sınırlıyor. Yine de eksik bir adım —
 *      listedeki uyarı bandı yöneticiye bunu söylüyor.
 */
export async function aktifligiDegistir(id: string, aktif: boolean): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };

  if (id === ben.id && !aktif) {
    return { hata: "Kendi hesabını kapatamazsın — sonra geri giremezsin." };
  }

  const supabase = await supabaseSunucu();
  const { error } = await supabase.from("profiller").update({ aktif_mi: aktif }).eq("id", id);
  if (error) return { hata: "Kaydedilemedi. Tekrar dene." };

  const yonetim = yoneticiIstemcisi();
  if (!aktif && yonetim) await yonetim.auth.admin.signOut(id, "global");

  tazele();
  return {};
}

/**
 * Kullanıcıyı ve TÜM finansal verisini siler.
 *
 * `auth.users` silinince `hesaplar`, `bakiye_snapshotlari`, `yatirim_islemleri`
 * ve `profiller` cascade ile gider (`20260806090000_v0_sema.sql`). Geri dönüşü
 * yok; onay istemcide çift adımlı.
 *
 * 🔴 Yönetici kendini silemez — pasifleştirmedeki kilitlenme gerekçesinin daha
 * sert hâli: burada geri alınacak bir şey de kalmıyor.
 */
export async function kullaniciSil(id: string): Promise<EylemSonucu> {
  const ben = await yonetici();
  if (!ben) return { hata: YETKISIZ };

  if (id === ben.id) return { hata: "Kendi hesabını silemezsin." };

  const supabase = yoneticiIstemcisi();
  if (!supabase) return { hata: ANAHTAR_YOK };

  const { error } = await supabase.auth.admin.deleteUser(id);
  if (error) return { hata: "Kullanıcı silinemedi. Tekrar dene." };

  tazele();
  return {};
}
