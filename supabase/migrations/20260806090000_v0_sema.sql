-- ════════════════════════════════════════════════════════════════
-- V0 — Net Servet + Portföy
-- Kararlar: 00-yonetim/karar-gunlugu.md
--
-- KURAL 1: Tüm para tutarları bigint KURUŞ. Asla numeric/float değil.
-- KURAL 2: Kur VE gram altın fiyatı işlem anında dondurulur.
-- KURAL 3: Fiyatlar price_date taşır; değerleme "as-of" sorgusuyla yapılır.
-- ════════════════════════════════════════════════════════════════

create extension if not exists "uuid-ossp";

-- ── Kurumlar ────────────────────────────────────────────────────
create table kurumlar (
  id          uuid primary key default uuid_generate_v4(),
  ad          text not null,
  renk        text,
  created_at  timestamptz not null default now()
);

-- ── Hesaplar ────────────────────────────────────────────────────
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
  negatif_bakiye_izinli boolean not null default false, -- 🇹🇷 KMH
  fiziksel_mi           boolean not null default false, -- 🇹🇷 yastık altı altın/döviz
  acilis_bakiyesi       bigint not null default 0,      -- kuruş
  acilis_tarihi         date not null default current_date,
  aktif                 boolean not null default true,
  ikon                  text,
  renk                  text,
  created_at            timestamptz not null default now()
);
create index on hesaplar (user_id, aktif);

-- 🇹🇷 Kredi kartı detayları
create table kredi_karti_detay (
  hesap_id           uuid primary key references hesaplar(id) on delete cascade,
  kesim_gunu         smallint not null check (kesim_gunu between 1 and 31),
  son_odeme_gunu     smallint not null check (son_odeme_gunu between 1 and 31),
  limit_kurus        bigint not null,
  -- BDDK: limit < 50.000 ₺ → %20, ≥ 50.000 ₺ → %40
  asgari_oran        numeric(4,3) not null default 0.20
);

-- ── Bakiye anlık görüntüleri (V0'ın çekirdeği) ──────────────────
-- Bakiyeyi EZME — tarihli seri tut.
create table bakiye_snapshotlari (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  hesap_id      uuid not null references hesaplar(id) on delete cascade,
  tarih         date not null,
  miktar        numeric(20,8) not null,      -- gram/adet/birim (para değil!)
  birim         text not null,
  -- ★ o günün kurları DONDURULMUŞ olarak saklanır
  tl_karsiligi  bigint not null,             -- kuruş
  kur           numeric(20,8),
  kur_kaynagi   text,                        -- tcmb|serbest|manuel
  gram_altin_fiyati numeric(20,8),           -- ★ altın da bir baz birim
  created_at    timestamptz not null default now(),
  unique (hesap_id, tarih)
);
create index on bakiye_snapshotlari (user_id, tarih desc);

-- ── Yatırım defteri ─────────────────────────────────────────────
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

-- Maliyet yöntemi: AĞIRLIKLI ORTALAMA (FIFO değil — vergi hesabı yapılmıyor)
create table yatirim_islemleri (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  hesap_id       uuid not null references hesaplar(id) on delete cascade,
  enstruman_id   uuid not null references enstrumanlar(id) on delete restrict,
  tarih          date not null,
  tip            yatirim_islem_tipi not null,
  miktar_delta   numeric(20,8) not null default 0,   -- adet değişimi
  nakit_delta    bigint not null default 0,          -- kuruş, negatif = çıkış
  birim_fiyat    bigint,                             -- kuruş
  komisyon       bigint not null default 0,
  oran           numeric(20,8),                      -- split/bedelsiz oranı
  durum          text not null default 'settled',    -- pending|settled (fon ileri fiyatlama)
  not_metni      text,
  created_at     timestamptz not null default now()
);
create index on yatirim_islemleri (user_id, enstruman_id, tarih);

-- ── Fiyatlar — price_date + carry-forward ───────────────────────
create table fiyatlar (
  sembol      text not null,
  sinif       varlik_sinifi not null,
  price_date  date not null,        -- ★ fiyatın AİT OLDUĞU gün (kaynağın söylediği)
  kapanis     numeric(20,8) not null,
  para_birimi text not null default 'TRY',
  kaynak      text not null,        -- tcmb|tefas|isyatirim|genelpara
  bayat_mi    boolean not null default false,   -- hafta sonu/tatil taşıması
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
  donem       date not null,        -- ayın ilk günü
  deger       numeric(20,8) not null,
  primary key (endeks, donem)
);

-- BIST tatil takvimi — bu tablo olmadan "veri gelmedi" alarmı boşuna çalar
create table piyasa_tatilleri (
  piyasa      text not null default 'BIST',
  tarih       date not null,
  yarim_gun   boolean not null default false,
  primary key (piyasa, tarih)
);

-- ════════════════════════════════════════════════════════════════
-- "as-of" değerleme: D gününde geçerli en son fiyat.
-- Hafta sonu, tatil, kaçırılan cron ve kaynak kesintisi — hepsi
-- bu tek desenle çözülür.
-- ════════════════════════════════════════════════════════════════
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
