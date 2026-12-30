-- Account ownership: the policies of the child tables also check the owner of the account.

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
