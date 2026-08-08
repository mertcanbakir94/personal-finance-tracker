/**
 * Admin hesabı kurar — auth kullanıcısı + `profiller` satırı.
 *
 * Çalıştırma (baştaki BOŞLUK kasıtlı: satır kabuk geçmişine girmesin):
 *
 *     ADMIN_KULLANICI_ADI=mertcb ADMIN_AD="Mertcan Bakır" ADMIN_SIFRE='…' npm run admin:olustur
 *
 * ⚠️ Şifre hiçbir dosyaya yazılmaz, koda gömülmez, loglanmaz. Yalnızca ortam
 * değişkeninden okunup Supabase'e gönderilir.
 *
 * ⚠️ `service_role` anahtarı RLS'i tamamen atlar. Bu betik YALNIZCA elle,
 * yerelde çalıştırılır; uygulama kodunda bu anahtar kullanılmaz.
 *
 * Yeniden çalıştırılabilir: hesap varsa şifresini, profil varsa ad/rolü
 * günceller.
 */

import { createClient } from "@supabase/supabase-js";

const KULLANICI_ALAN_ADI = "kullanici.finance.mertcanbakir.com";
const KULLANICI_ADI_DESENI = /^[a-z0-9_]{3,32}$/;
/** Supabase'in alt sınırı 6; proje kuralı 12 (giris-ve-kullanici-yonetimi.md). */
const EN_KISA_SIFRE = 12;

function zorunlu(ad: string): string {
  const deger = process.env[ad];
  if (!deger) {
    console.error(`✗ ${ad} tanımlı değil.`);
    process.exit(1);
  }
  return deger;
}

async function main() {
  const url = zorunlu("NEXT_PUBLIC_SUPABASE_URL");
  const servisAnahtari = zorunlu("SUPABASE_SERVICE_ROLE_KEY");
  const kullaniciAdi = zorunlu("ADMIN_KULLANICI_ADI").toLowerCase();
  const sifre = zorunlu("ADMIN_SIFRE");
  const ad = process.env.ADMIN_AD ?? null;

  if (!KULLANICI_ADI_DESENI.test(kullaniciAdi)) {
    console.error(`✗ Kullanıcı adı ${KULLANICI_ADI_DESENI} desenine uymuyor: ${kullaniciAdi}`);
    process.exit(1);
  }
  if (sifre.length < EN_KISA_SIFRE) {
    console.error(`✗ Şifre en az ${EN_KISA_SIFRE} karakter olmalı.`);
    process.exit(1);
  }

  const eposta = `${kullaniciAdi}@${KULLANICI_ALAN_ADI}`;
  const supabase = createClient(url, servisAnahtari, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // ── auth kullanıcısı ──
  // email_confirm: doğrulama maili GİTMEZ; adres zaten postalanamaz.
  const { data: yeni, error: olusturmaHatasi } = await supabase.auth.admin.createUser({
    email: eposta,
    password: sifre,
    email_confirm: true,
  });

  let kullaniciId = yeni?.user?.id;

  if (olusturmaHatasi) {
    // Zaten varsa: listeden bul, şifresini güncelle
    const { data: liste, error: listeHatasi } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    if (listeHatasi) {
      console.error(`✗ Kullanıcı oluşturulamadı ve liste okunamadı: ${olusturmaHatasi.message}`);
      process.exit(1);
    }
    const mevcut = liste.users.find((u) => u.email?.toLowerCase() === eposta);
    if (!mevcut) {
      console.error(`✗ Kullanıcı oluşturulamadı: ${olusturmaHatasi.message}`);
      process.exit(1);
    }
    const { error: guncellemeHatasi } = await supabase.auth.admin.updateUserById(mevcut.id, {
      password: sifre,
    });
    if (guncellemeHatasi) {
      console.error(`✗ Şifre güncellenemedi: ${guncellemeHatasi.message}`);
      process.exit(1);
    }
    kullaniciId = mevcut.id;
    console.log("• Hesap zaten vardı — şifre güncellendi.");
  } else {
    console.log("• auth kullanıcısı oluşturuldu.");
  }

  if (!kullaniciId) {
    console.error("✗ Kullanıcı kimliği alınamadı.");
    process.exit(1);
  }

  // ── profiller satırı ──
  const { error: profilHatasi } = await supabase
    .from("profiller")
    .upsert({ id: kullaniciId, kullanici_adi: kullaniciAdi, ad, rol: "admin", aktif_mi: true });

  if (profilHatasi) {
    console.error(`✗ Profil yazılamadı: ${profilHatasi.message}`);
    console.error("  `profiller` migration'ı uygulandı mı?");
    process.exit(1);
  }

  console.log(`✓ Admin hazır: ${kullaniciAdi} (${eposta})`);
}

main().catch((h: unknown) => {
  console.error(`✗ ${h instanceof Error ? h.message : String(h)}`);
  process.exit(1);
});
