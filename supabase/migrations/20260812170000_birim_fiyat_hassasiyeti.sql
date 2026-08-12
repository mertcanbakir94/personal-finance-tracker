-- ── Birim fiyat: bigint kuruş → numeric(20,8) TL ────────────────
--
-- 🔴 NEDEN
--
-- TEFAS fon pay değerleri 6 ondalık taşıyor (ör. 3,871234 ₺). `birim_fiyat`
-- bigint kuruş olduğu için 3,87'ye yuvarlanıyordu ve hata birim başına değil
-- ADET ÇARPANIYLA büyüyordu. 12 Ağu 2026'da ölçüldü — AFA fonu:
--
--   gerçek   +347,16 ₺  (+%9,88)
--   uygulama +360,00 ₺  (+%10,26)   ← 0,38 puanlık sapma
--
-- 🔴 NEDEN SÜTUN TİPİ, ÖLÇEK DEĞİL
--
-- Alternatif "kuruş yerine mikro-kuruş sakla" idi: sütun bigint kalırdı ama
-- sayının birimi artık şemadan okunamazdı ve `1234` değerinin ne olduğu
-- yorumdan öğrenilirdi. `numeric(20,8)` TL, `fiyatlar.kapanis` ile AYNI tip ve
-- aynı birim — iki tablo karşılaştırılırken çevrim gerekmiyor.
--
-- 🔴 `nakit_delta` ve `komisyon` KURUŞTA KALIYOR. Onlar toplam; 11.000 ₺'lik
-- bir portföyde 1 kuruş gürültü değil. Sapmayı üreten şey çarpılan sayıydı.
--
-- Mevcut satırlar bire bir taşınıyor: 30100 (kuruş) → 301.00000000 (TL).

alter table yatirim_islemleri
  alter column birim_fiyat type numeric(20,8) using (birim_fiyat::numeric / 100);

comment on column yatirim_islemleri.birim_fiyat is
  'Birim başına TL. Kuruş DEĞİL — fon NAV''ları 6 ondalık taşıyor.';
