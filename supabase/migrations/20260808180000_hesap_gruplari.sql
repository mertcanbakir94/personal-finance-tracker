-- Account groups: income, expense, wallet and investment.

create type hesap_grubu as enum ('cuzdan', 'yatirim', 'gider');

-- Renames "physical gold" to "precious metal".
alter type hesap_tipi rename value 'fiziksel_altin' to 'degerli_maden';

-- The group is a generated column, because it depends only on the type.
alter table hesaplar
  add column grup hesap_grubu
  generated always as (
    case tip
      when 'vadesiz' then 'cuzdan'::hesap_grubu
      when 'nakit' then 'cuzdan'::hesap_grubu
      when 'kredi_karti' then 'gider'::hesap_grubu
      when 'kmh' then 'gider'::hesap_grubu
      when 'kredi' then 'gider'::hesap_grubu
      else 'yatirim'::hesap_grubu
    end
  ) stored;

comment on column hesaplar.grup is
  'Derived from the type. cuzdan: cash, yatirim: assets, gider: debt.';

create index hesaplar_grup_idx on hesaplar (user_id, grup) where aktif;
