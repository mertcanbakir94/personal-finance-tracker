-- RLS is enabled on every table.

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

alter table kredi_karti_detay enable row level security;
create policy "sahibi_hepsi" on kredi_karti_detay for all
  using (exists (select 1 from hesaplar h where h.id = hesap_id and h.user_id = auth.uid()))
  with check (exists (select 1 from hesaplar h where h.id = hesap_id and h.user_id = auth.uid()));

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

-- The service_role key bypasses RLS and is used by the cron scripts.
