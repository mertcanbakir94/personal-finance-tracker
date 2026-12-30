-- Profiles: username, role and active state for the sign-in flow.

create extension if not exists citext;

create table profiller (
  id            uuid primary key references auth.users(id) on delete cascade,
  kullanici_adi citext unique not null
                check (kullanici_adi ~ '^[a-z0-9_]{3,32}$'),
  ad            text,
  rol           text not null default 'kullanici'
                check (rol in ('admin', 'kullanici')),
  aktif_mi      boolean not null default true,
  olusturan     uuid references auth.users(id) on delete set null,
  olusturuldu   timestamptz not null default now()
);

-- The role check must be `security definer`; otherwise the policy on `profiller` would read its
-- own table recursively.
create or replace function public.admin_mi()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from profiller
    where id = auth.uid() and rol = 'admin' and aktif_mi
  );
$$;

revoke all on function public.admin_mi() from public;
grant execute on function public.admin_mi() to authenticated;

alter table profiller enable row level security;

create policy "kendi_profili_okur" on profiller
  for select using (auth.uid() = id);

create policy "kendi_adini_gunceller" on profiller
  for update using (auth.uid() = id)
  with check (
    auth.uid() = id
    and rol = (select p.rol from profiller p where p.id = auth.uid())
    and aktif_mi = (select p.aktif_mi from profiller p where p.id = auth.uid())
  );

create policy "admin_hepsini_okur" on profiller
  for select using (public.admin_mi());

create policy "admin_yonetir" on profiller
  for all using (public.admin_mi()) with check (public.admin_mi());
