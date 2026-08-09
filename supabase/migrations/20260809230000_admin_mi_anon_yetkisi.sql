-- ════════════════════════════════════════════════════════════════
-- admin_mi() — anon yetkisini gerçekten kaldır.
--
-- Bulgu (2026-08-09, Supabase Security Advisor + doğrulama sorgusu):
--
--   select r.rolname, has_function_privilege(r.rolname, 'public.admin_mi()', 'EXECUTE')
--   from pg_roles r where r.rolname in ('anon','authenticated','service_role');
--   → anon: true   authenticated: true   service_role: true
--
-- `20260808120000_profiller.sql` bunu zaten engellemeye çalışıyordu:
--
--   revoke all on function public.admin_mi() from public;
--   grant execute on function public.admin_mi() to authenticated;
--
-- 🔴 Neden tutmadı: `revoke ... from public` yalnızca PUBLIC sözde-rolüne
-- verilmiş yetkiyi geri alır. Supabase `anon` ve `authenticated` rollerine
-- şemadaki fonksiyonlar için AYRI, açık grant'ler veriyor (default privileges);
-- onlar PUBLIC üzerinden gelmediği için o revoke'tan etkilenmiyor. Rol adı tek
-- tek yazılmak zorunda.
--
-- ⚠️ Gerçek maruziyet SIFIRDI: fonksiyon argüman almıyor ve gövdesi
-- `auth.uid()`e bakıyor; oturumsuz çağrıda hep `false` dönüyor, hiçbir satır ya
-- da kullanıcı adı sızdırmıyor. Yine de yetki durmasın — RLS'i unutulan tek bir
-- tablo ya da ileride eklenecek bir `security definer` yardımcı, bu alışkanlığın
-- bedelini ödetir. `20260808153000_yetki_sertlestirme.sql`in gerekçesiyle aynı:
-- kullanılmayan yetki, gelecekteki bir hatanın istismar yüzeyidir.
--
-- `authenticated` grant'i DURUYOR: `admin_hepsini_okur` ve `admin_yonetir`
-- politikaları fonksiyonu o rolle çağırıyor; kaldırılırsa yönetici kendi
-- kullanıcı listesini göremez hâle gelir.
-- ════════════════════════════════════════════════════════════════

revoke execute on function public.admin_mi() from anon;

-- Bundan sonra `public` şemasına eklenecek fonksiyonlar da anon'a açılmasın.
-- Uygulama anon rolüyle hiç veri okumuyor: giriş dışındaki tüm sorgular
-- kullanıcı JWT'siyle `authenticated`, cron'lar `service_role` ile çalışıyor.
alter default privileges in schema public revoke execute on functions from anon;
