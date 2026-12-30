-- Transactions: income and expenses.

-- Transaction type, separate from the investment transaction types.
create type islem_tipi as enum ('gelir', 'gider');

-- Payment method.
create type odeme_yontemi as enum ('nakit', 'kredi_karti');

create table islemler (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  -- The account that receives or pays the money.
  hesap_id       uuid not null references hesaplar(id) on delete cascade,
  tip            islem_tipi not null,

  -- The category is text, because the categories are defined in the code.
  kategori       text not null,

  tarih          date not null,

  -- The amount is unsigned; `tip` gives the direction.
  tutar          bigint not null check (tutar > 0),

  odeme_yontemi  odeme_yontemi,

  -- Repeat day; null when the transaction does not repeat.
  tekrar_gunu    text check (
    tekrar_gunu is null
    or tekrar_gunu = 'son'
    or tekrar_gunu ~ '^([1-9]|[12][0-9]|3[01])$'
  ),

  not_metni      text,
  created_at     timestamptz not null default now(),

  constraint odeme_yontemi_yalniz_giderde check (
    (tip = 'gider' and odeme_yontemi is not null) or
    (tip = 'gelir' and odeme_yontemi is null)
  )
);

create index on islemler (user_id, tarih desc);
create index on islemler (hesap_id, tarih desc);

-- RLS: users can access only their own rows.
alter table islemler enable row level security;
create policy "sahibi_hepsi" on islemler for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

comment on table islemler is
  'Income and expense transactions. Balances are stored in bakiye_snapshotlari.';
