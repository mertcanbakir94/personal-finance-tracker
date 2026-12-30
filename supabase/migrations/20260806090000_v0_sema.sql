-- V0: net worth and portfolio
-- Rule 1: all amounts are bigint in kuruş, never numeric or float.
-- Rule 2: exchange rates and gold prices are frozen at the time of the transaction.

create extension if not exists "uuid-ossp";

-- Institutions
create table kurumlar (
  id          uuid primary key default uuid_generate_v4(),
  ad          text not null,
  renk        text,
  created_at  timestamptz not null default now()
);

-- Accounts
create type hesap_tipi as enum (
  'vadesiz','vadeli','nakit','kredi_karti','kmh','doviz',
  'fiziksel_altin','yatirim_fonu','hisse','kredi','varlik'
);

create table hesaplar (
  id                    uuid primary key default uuid_generate_v4(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  kurum_id              uuid references kurumlar(id) on delete set null,
  ad                    text not null,
  tip                   hesap_tipi not null,
  para_birimi           text not null default 'TRY',   -- TRY|USD|EUR|XAU_GRAM|<fon_kodu>|<ticker>
  net_degere_dahil      boolean not null default true,
  negatif_bakiye_izinli boolean not null default false, -- overdraft account
  fiziksel_mi           boolean not null default false,
  acilis_bakiyesi       bigint not null default 0,
  acilis_tarihi         date not null default current_date,
  aktif                 boolean not null default true,
  ikon                  text,
  renk                  text,
  created_at            timestamptz not null default now()
);
create index on hesaplar (user_id, aktif);

create table kredi_karti_detay (
  hesap_id           uuid primary key references hesaplar(id) on delete cascade,
  kesim_gunu         smallint not null check (kesim_gunu between 1 and 31),
  son_odeme_gunu     smallint not null check (son_odeme_gunu between 1 and 31),
  limit_kurus        bigint not null,
  -- limit below 50,000 TL: 20%, otherwise 40%
  asgari_oran        numeric(4,3) not null default 0.20
);

create table bakiye_snapshotlari (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  hesap_id      uuid not null references hesaplar(id) on delete cascade,
  tarih         date not null,
  miktar        numeric(20,8) not null,
  birim         text not null,
  tl_karsiligi  bigint not null,
  kur           numeric(20,8),
  kur_kaynagi   text,                        -- tcmb|serbest|manuel
  gram_altin_fiyati numeric(20,8),
  created_at    timestamptz not null default now(),
  unique (hesap_id, tarih)
);
create index on bakiye_snapshotlari (user_id, tarih desc);

create type varlik_sinifi as enum ('bist_hisse','tefas_fon','doviz','altin','gumus');

create table enstrumanlar (
  id           uuid primary key default uuid_generate_v4(),
  sembol       text not null,
  sinif        varlik_sinifi not null,
  ad           text not null,
  para_birimi  text not null default 'TRY',
  birim        text not null default 'adet',   -- adet|gram|pay
  unique (sembol, sinif)
);

create type yatirim_islem_tipi as enum (
  'alis','satis','bedelsiz','bedelli','temettu','split','fon_birlesme'
);

create table yatirim_islemleri (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  hesap_id       uuid not null references hesaplar(id) on delete cascade,
  enstruman_id   uuid not null references enstrumanlar(id) on delete restrict,
  tarih          date not null,
  tip            yatirim_islem_tipi not null,
  miktar_delta   numeric(20,8) not null default 0,
  nakit_delta    bigint not null default 0,
  birim_fiyat    bigint,
  komisyon       bigint not null default 0,
  oran           numeric(20,8),
  durum          text not null default 'settled',    -- pending|settled (forward pricing of funds)
  not_metni      text,
  created_at     timestamptz not null default now()
);
create index on yatirim_islemleri (user_id, enstruman_id, tarih);

-- Prices
create table fiyatlar (
  sembol      text not null,
  sinif       varlik_sinifi not null,
  price_date  date not null,
  kapanis     numeric(20,8) not null,
  para_birimi text not null default 'TRY',
  kaynak      text not null,        -- tcmb|tefas|isyatirim|genelpara
  bayat_mi    boolean not null default false,
  fetched_at  timestamptz not null default now(),
  primary key (sembol, price_date, kaynak)
);
create index on fiyatlar (sembol, price_date desc);

create table kurlar (
  kaynak_pb   text not null,
  hedef_pb    text not null,
  price_date  date not null,
  kur         numeric(20,8) not null,
  kaynak      text not null,        -- tcmb|frankfurter|serbest|manuel
  primary key (kaynak_pb, hedef_pb, price_date, kaynak)
);

create table enflasyon_endeksi (
  endeks      text not null,        -- TUFE|ENAG
  donem       date not null,
  deger       numeric(20,8) not null,
  primary key (endeks, donem)
);

create table piyasa_tatilleri (
  piyasa      text not null default 'BIST',
  tarih       date not null,
  yarim_gun   boolean not null default false,
  primary key (piyasa, tarih)
);

-- As-of valuation: the last price valid on a given day. Covers weekends, holidays and missed
-- runs.
create or replace function fiyat_as_of(p_sembol text, p_tarih date)
returns numeric
language sql stable
as $$
  select kapanis
  from fiyatlar
  where sembol = p_sembol and price_date <= p_tarih
  order by price_date desc
  limit 1;
$$;

create or replace function kur_as_of(p_kaynak text, p_hedef text, p_tarih date)
returns numeric
language sql stable
as $$
  select kur
  from kurlar
  where kaynak_pb = p_kaynak and hedef_pb = p_hedef and price_date <= p_tarih
  order by price_date desc
  limit 1;
$$;
