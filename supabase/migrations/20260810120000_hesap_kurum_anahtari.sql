-- Institution and note of an account.

alter table hesaplar
  add column kurum_anahtari text,
  add column not_metni text;

comment on column hesaplar.kurum_anahtari is
  'Key from src/config/bankalar.ts, not a reference to the kurumlar table.';

comment on column hesaplar.not_metni is
  'Free-form note on the account.';

-- Expiry date of a card.
alter table kredi_karti_detay
  add column son_kullanma date;

comment on column kredi_karti_detay.son_kullanma is
  'Card expiry, stored as the last day of the month: "11/29" is 2029-11-30.';
