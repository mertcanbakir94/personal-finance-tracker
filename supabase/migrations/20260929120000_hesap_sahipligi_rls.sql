-- ════════════════════════════════════════════════════════════════
-- Hesap sahipliği — alt tabloların RLS'i hesabın sahibini de denetliyor
--
-- 🔴 NEDEN (29 Eyl 2026 denetimi). `bakiye_snapshotlari`, `islemler` ve
-- `yatirim_islemleri` politikaları yalnızca `auth.uid() = user_id`
-- diyordu. Satırın `user_id`si doğru olduğu sürece `hesap_id` BAŞKASININ
-- hesabını gösterebiliyordu. Uygulama kodu bunu kendi başında engelliyor
-- (her eylem hesabı RLS altında okuyup doğruluyor), ama PostgREST'e doğrudan
-- giden bir istek başkasının hesabına kendi adına snapshot yazıp
-- `(hesap_id, tarih)` benzersiz anahtarını işgal edebilir, sahibinin o
-- günkü yazımını düşürebilirdi. `kredi_karti_detay` bu açığı hiç
-- taşımıyordu — onun politikası zaten `exists (… hesaplar …)` ile
-- yazılmıştı; burada aynı desen.
--
-- RLS son savunma hattı (AGENTS §9); "kod zaten kontrol ediyor" gerekçesi
-- onu gevşek bırakmaya yetmez.
--
-- Okuma (`using`) değişmiyor: kendi satırın kendi satırındır. Yalnızca YAZMA
-- (`with check`) sıkılaşıyor. Alt sorgu `hesaplar` üzerinde birincil anahtar
-- araması; `hesaplar`ın kendi RLS'i altında çalıştığı için başkasının hesabı
-- zaten görünmüyor.
--
-- Uygulanmasa da uygulama çalışır — bu migration bir düzeltme değil, ikinci
-- savunma hattı. Yeniden çalıştırılabilir: politika önce düşürülüyor.
-- ════════════════════════════════════════════════════════════════

do $$
declare t text;
begin
  foreach t in array array['bakiye_snapshotlari', 'islemler', 'yatirim_islemleri'] loop
    execute format('drop policy if exists "sahibi_hepsi" on %I', t);
    execute format(
      'create policy "sahibi_hepsi" on %I for all
         using (auth.uid() = user_id)
         with check (
           auth.uid() = user_id
           and exists (select 1 from hesaplar h where h.id = hesap_id and h.user_id = auth.uid())
         )', t);
  end loop;
end $$;
