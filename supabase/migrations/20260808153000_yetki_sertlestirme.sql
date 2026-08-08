-- ════════════════════════════════════════════════════════════════
-- Yetki sertleştirme — güvenlik taraması bulgusu (2026-08-08).
--
-- Denetimde görülen durum: `anon` ve `authenticated` rollerinde 11 tablonun
-- hepsinde 7 yetki vardı (DELETE, INSERT, REFERENCES, SELECT, TRIGGER,
-- TRUNCATE, UPDATE — Supabase'in varsayılan grant'leri).
--
-- RLS bugün bunu perdeliyor ama iki gedik var:
--   1. İleride RLS'i unutulan TEK bir tablo, oturumsuz herkese açılır.
--   2. TRUNCATE RLS'e TABİ DEĞİL. (Bugün PostgREST TRUNCATE'i HTTP'ye
--      açmadığı için istismar yolu yok — yine de yetki durmasın.)
--
-- Uygulama `anon` rolüyle hiç veri okumuyor: tüm sorgular kullanıcı JWT'siyle
-- `authenticated` olarak, cron'lar `service_role` ile çalışıyor. Bu yüzden
-- anon'un tablo yetkilerinin TAMAMI gereksiz.
-- ════════════════════════════════════════════════════════════════

-- anon: sıfır tablo/sekans yetkisi — hem mevcutlar hem gelecekte açılacaklar
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- authenticated: PostgREST'in kullandığı 4 fiil kalır (satırları RLS yönetir),
-- HTTP'den erişilemeyen ve RLS'e tabi olmayanlar iner
revoke truncate, trigger, references on all tables in schema public from authenticated;
alter default privileges in schema public
  revoke truncate, trigger, references on tables from authenticated;

-- ── kendi_adini_gunceller: kullanici_adi da sabitlenir ──
-- İlk sürüm yalnızca rol ve aktif_mi'yi sabitliyordu; kullanıcı kendi
-- kullanıcı adını değiştirebiliyordu. Tasarım "yalnızca görünen ad değişir"
-- diyor (giris-ve-kullanici-yonetimi.md) — kimlik alanları admin işi.
drop policy "kendi_adini_gunceller" on profiller;
create policy "kendi_adini_gunceller" on profiller
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and kullanici_adi = (select p.kullanici_adi from profiller p where p.id = auth.uid())
    and rol = (select p.rol from profiller p where p.id = auth.uid())
    and aktif_mi = (select p.aktif_mi from profiller p where p.id = auth.uid())
  );
