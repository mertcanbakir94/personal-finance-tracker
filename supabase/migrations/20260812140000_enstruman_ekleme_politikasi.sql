-- ════════════════════════════════════════════════════════════════
-- Kullanıcı bir sembolü ilk kez takibe alabilsin
--
-- 🔴 SORUN
--
-- `20260806090100_rls.sql` `enstrumanlar`ı referans verisi sayıp yalnızca
-- `okuma_serbest` (SELECT) politikası verdi; yazma service_role'e bırakıldı.
-- Ama "yatırım ekle" akışında satırı KULLANICI doğuruyor: THYAO'yu ilk kez
-- eklediğinde `enstrumanlar`da o sembol henüz yok ve `yatirim_islemleri` ona
-- `not null references` ile bağlı — yani insert politikası olmadan yatırım
-- hiç kaydedilemiyor.
--
-- service_role ile yazmak seçenek DEĞİL: AGENTS §10 o anahtarı tek bir dosyaya
-- (`features/kullanicilar/actions.ts`) hapsediyor ve normal yetkinin yettiği
-- bir yazma için RLS'i bypass etmek en az yetki ilkesine aykırı.
--
-- 🔴 ÇÖZÜM VE ASIL KAZANÇ
--
-- Politika serbest bırakmıyor, KATALOGA bağlıyor: yalnızca
-- `enstruman_katalogu`da aktif duran bir (sembol, sinif) çifti eklenebilir.
--
-- Bu, arayüzdeki "katalog dışı kod kabul edilmez" kuralının veritabanı
-- karşılığı. Arayüz kuralı atlanabilir (doğrudan PostgREST çağrısı), bu
-- atlanamaz. Uydurma bir sembolle pozisyon açılsaydı fiyat cron'u onu hiçbir
-- kaynakta bulamaz ve pozisyon sessizce fiyatsız kalırdı.
--
-- UPDATE/DELETE politikası BİLEREK yok: sembolün adını ya da sınıfını
-- değiştirmek geçmiş işlemlerin anlamını değiştirir. Katalog tazelemesi
-- (`scripts/katalog-guncelle.ts`) service_role ile çalışıyor, ona politika
-- gerekmiyor.
-- ════════════════════════════════════════════════════════════════

create policy "katalogdan_ekleme" on enstrumanlar
  for insert to authenticated
  with check (
    exists (
      select 1
      from enstruman_katalogu k
      where k.sembol = enstrumanlar.sembol
        and k.sinif  = enstrumanlar.sinif
        and k.aktif
    )
  );

comment on table enstrumanlar is
  'Kullanıcının TAKİP ETTİĞİ semboller — fiyat cron''u yalnızca bunları çeker. Piyasadaki tüm semboller enstruman_katalogu''nda. Ekleme yalnızca katalogda aktif olan bir (sembol, sinif) çifti için mümkün.';
