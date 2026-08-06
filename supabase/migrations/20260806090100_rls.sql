-- ════════════════════════════════════════════════════════════════
-- RLS — tek kullanıcı olsan bile HER tabloda açık.
-- Platform seviyesi bir sızıntıda ikinci savunma hattı.
-- ════════════════════════════════════════════════════════════════

-- Kullanıcıya ait tablolar: auth.uid() = user_id
do $$
declare t text;
begin
  foreach t in array array[
    'hesaplar','bakiye_snapshotlari','yatirim_islemleri'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "sahibi_hepsi" on %I for all
         using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- kredi_karti_detay: hesap üzerinden sahiplik
alter table kredi_karti_detay enable row level security;
create policy "sahibi_hepsi" on kredi_karti_detay for all
  using (exists (select 1 from hesaplar h where h.id = hesap_id and h.user_id = auth.uid()))
  with check (exists (select 1 from hesaplar h where h.id = hesap_id and h.user_id = auth.uid()));

-- Referans/piyasa verisi: giriş yapmış herkes OKUR, yazma service_role'e ait
do $$
declare t text;
begin
  foreach t in array array[
    'kurumlar','enstrumanlar','fiyatlar','kurlar','enflasyon_endeksi','piyasa_tatilleri'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "okuma_serbest" on %I for select to authenticated using (true)', t);
  end loop;
end $$;

-- Not: service_role anahtarı RLS'i bypass eder — cron script'leri onunla yazar.
-- Bu anahtar SADECE GitHub Actions secret'ında durur, .env.local'de bile olmamalı.
