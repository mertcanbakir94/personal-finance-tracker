-- Lets users start tracking a symbol from the catalogue.

create policy "katalogdan_ekleme" on enstrumanlar
  for insert to authenticated
  with check (
    exists (
      select 1
      from enstruman_katalogu k
      where k.sembol = enstrumanlar.sembol
        and k.sinif  = enstrumanlar.sinif
        and k.aktif
    )
  );

comment on table enstrumanlar is
  'Symbols tracked by users; prices are fetched only for these. New rows must match an active catalogue entry.';
