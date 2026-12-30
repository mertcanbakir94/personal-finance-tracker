-- Unit price: bigint kuruş → numeric(20,8) TL, because fund prices have 6 decimals.

alter table yatirim_islemleri
  alter column birim_fiyat type numeric(20,8) using (birim_fiyat::numeric / 100);

comment on column yatirim_islemleri.birim_fiyat is
  'TL per unit, not kuruş, because fund prices have 6 decimals.';
