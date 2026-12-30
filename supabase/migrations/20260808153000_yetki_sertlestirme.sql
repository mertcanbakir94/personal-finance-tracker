-- Tightens the privileges of `anon` and `authenticated`.

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- authenticated keeps the four verbs used by PostgREST; RLS controls the rows.
revoke truncate, trigger, references on all tables in schema public from authenticated;
alter default privileges in schema public
  revoke truncate, trigger, references on tables from authenticated;

-- Users can change only their display name, not the username, the role or the active state.
drop policy "kendi_adini_gunceller" on profiller;
create policy "kendi_adini_gunceller" on profiller
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and kullanici_adi = (select p.kullanici_adi from profiller p where p.id = auth.uid())
    and rol = (select p.rol from profiller p where p.id = auth.uid())
    and aktif_mi = (select p.aktif_mi from profiller p where p.id = auth.uid())
  );
