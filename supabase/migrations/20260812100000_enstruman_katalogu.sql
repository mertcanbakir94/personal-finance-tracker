-- Instrument catalogue and daily opening prices.

-- 1) Opening price, stored in the same row as the closing price.
alter table fiyatlar
  add column acilis        numeric(20,8),
  add column acilis_kaynak text;

comment on column fiyatlar.acilis is
  'Opening price of the day. NULL for funds and backfilled days. Valuation uses the closing price.';

comment on column fiyatlar.acilis_kaynak is
  'Source of the opening price. The kaynak column is the source of the closing price.';

-- 2) Instrument catalogue. Unlike `enstrumanlar`, its symbols are searchable but have no prices.
create table enstruman_katalogu (
  sembol       text not null,
  sinif        varlik_sinifi not null,
  ad           text not null,

  -- 'hisse' for stocks; for funds the TEFAS type: YAT, EMK, BYF or GYF.
  tur          text not null,

  -- Removed symbols are set to false instead of being deleted.
  aktif        boolean not null default true,

  guncellendi  timestamptz not null default now(),

  -- Search column: symbol and name, folded to ASCII and uppercased.
  arama text generated always as (
    upper(translate(
      sembol || ' ' || ad,
      'çğıîöşüâûÇĞİIÖŞÜÂÎÛ',
      'cgiiosuauCGIIOSUAIU'
    ))
  ) stored,

  primary key (sembol, sinif)
);

-- Supports prefix search.
create index on enstruman_katalogu (arama text_pattern_ops);

create index on enstruman_katalogu (sinif, aktif);

comment on table enstruman_katalogu is
  'All symbols on the market, for search only. Prices are fetched for the symbols in enstrumanlar.';

comment on column enstruman_katalogu.arama is
  'Symbol and name, folded to ASCII and uppercased. Queries must apply the same folding.';

-- 3) RLS: read-only reference data.
alter table enstruman_katalogu enable row level security;

create policy "okuma_serbest" on enstruman_katalogu
  for select to authenticated using (true);

-- There is no write policy; only the service role fills the catalogue.
