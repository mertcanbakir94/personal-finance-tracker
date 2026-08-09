-- ════════════════════════════════════════════════════════════════
-- Hesap grupları — dört temel kategori
--
-- Kullanıcı kararı: takip edilen her şey dört başlıkta toplanır.
--   Gelir · Gider · Cüzdan · Yatırım
--
-- 🔴 DÖRDÜ AYNI EKSENDE DEĞİL, bu ayrım şemada da korunuyor:
--
--   Cüzdan  → hesap grubu (boşta duran TL)
--   Yatırım → hesap grubu (değer saklayan varlıklar)
--   Gider   → hesap grubu (borçlanma araçları) **ve** işlem tipi (harcama)
--   Gelir   → YALNIZCA işlem tipi; bakiyesi olmadığı için hesabı da yok
--
-- Bu yüzden `hesap_grubu` enum'ı üç değer taşıyor, dört değil. Gelir'in
-- karşılığı V1'de gelecek `islemler.tip` alanında.
-- ════════════════════════════════════════════════════════════════

-- ── Grup enum'ı ─────────────────────────────────────────────────
create type hesap_grubu as enum ('cuzdan', 'yatirim', 'gider');

-- ── "Fiziksel altın" → "Değerli maden" ──────────────────────────
-- Kullanıcı kararı: yatırım grubunda tek metal değil, değerli madenler var.
-- `varlik_sinifi` enum'ı zaten 'altin' ve 'gumus' taşıyor; hesap tipi de
-- onunla hizalanıyor. RENAME VALUE veriyi korur, satırlar olduğu yerde kalır.
alter type hesap_tipi rename value 'fiziksel_altin' to 'degerli_maden';

-- ── Hesabın grubu ───────────────────────────────────────────────
-- 🔴 GENERATED kolon, normal kolon değil. Grup tipin bir fonksiyonudur;
-- ayrı yazılabilir bir alan olsaydı ikisi er ya da geç birbirinden ayrışır ve
-- "kredi kartı ama yatırım grubunda" gibi imkânsız satırlar üretilirdi.
-- Türetilmiş olması bu durumu şemada imkânsız kılıyor.
alter table hesaplar
  add column grup hesap_grubu
  generated always as (
    case tip
      when 'vadesiz' then 'cuzdan'
      when 'nakit' then 'cuzdan'
      when 'kredi_karti' then 'gider'
      when 'kmh' then 'gider'
      when 'kredi' then 'gider'
      else 'yatirim'
    end::hesap_grubu
  ) stored;

comment on column hesaplar.grup is
  'Tipten türetilir, elle yazılamaz. cuzdan: boşta TL · yatirim: değer saklayan · gider: borçlanma';

-- Özet ekranı ve portföy sorguları gruba göre süzüyor.
create index hesaplar_grup_idx on hesaplar (user_id, grup) where aktif;
