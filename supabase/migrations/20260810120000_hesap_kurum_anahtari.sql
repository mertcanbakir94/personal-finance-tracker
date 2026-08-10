-- ════════════════════════════════════════════════════════════════
-- Hesabın kurumu ve notu — Faz 2'nin ilk yazma yolu için
--
-- 🔴 NEDEN `kurumlar` TABLOSU KULLANILMIYOR
--
-- Şemada `hesaplar.kurum_id → kurumlar(id)` duruyor ama o yol kullanıcıya
-- KAPALI: `20260806090100_rls.sql` `kurumlar`ı referans verisi sayıp yalnızca
-- `okuma_serbest` (select) politikası veriyor, yazma service_role'e ait. Tablo
-- da boş — hiçbir migration satır eklemiyor. Yani "Cüzdan ekle" akışında
-- kullanıcının seçtiği bankayı yazacak bir yer yok.
--
-- Uygulama bankaları zaten `src/config/bankalar.ts`'te tutuyor (16 banka +
-- nakit yerleri + altın yerleri). O liste kullanıcı verisi değil, sabit bir
-- taksonomi: değişmesi kod değişikliği demek. Aynı listeyi bir de tabloda
-- tutmak ikinci bir doğruluk kaynağı üretirdi — biri değişip diğeri
-- unutulduğunda hangisinin doğru olduğu anlaşılmazdı.
--
-- Bu yüzden hesap kurumun **anahtarını** taşıyor. Görünen ad koddaki
-- `bankaAdi()` ile çözülüyor; banka adı değişirse tek satır güncelleniyor ve
-- bütün geçmiş kayıtlar otomatik doğru okunuyor.
--
-- `kurum_id` ve `kurumlar` KALDIRILMADI: ileride gerçekten kurum başına veri
-- (logo, renk, ödeme günleri) tutulursa oraya bağlanır. Şimdilik kullanılmıyor.
-- ════════════════════════════════════════════════════════════════

alter table hesaplar
  add column kurum_anahtari text,
  add column not_metni text;

comment on column hesaplar.kurum_anahtari is
  'src/config/bankalar.ts anahtarı — "garanti", "yastik_alti", "kasa", "diger". kurumlar tablosu DEĞİL: o tablo kullanıcıya salt okunur ve boş.';

comment on column hesaplar.not_metni is
  'Kullanıcının hesaba iliştirdiği serbest not. Ekle formundaki "Açıklama" alanı.';

-- ── Kartın son kullanma tarihi ──────────────────────────────────
--
-- "Kredi kartı ekle" formu bunu ilk günden beri soruyordu ama şemada karşılığı
-- yoktu: kullanıcının yazdığı tarih hiçbir yere gitmiyordu. Sorulan bir alanın
-- sessizce atılması, hiç sormamaktan kötü — kullanıcı girdiğini sanıyor.
--
-- NULLABLE: kartın üstündeki tarih zorunlu bir alan değil ve var olan
-- satırlarda zaten yok.
--
-- ⚠️ AYIN SON GÜNÜ olarak saklanıyor. Kart "11/29" yazıyorsa değer
-- 2029-11-30'dur: kart o ayın sonuna kadar geçerli. Ayın 1'i yazılsaydı kart
-- bir ay erken ölmüş görünürdü (`lib/ornek-veri.ts › KrediKarti.sonKullanma`
-- aynı sözleşmeyi kullanıyor).
alter table kredi_karti_detay
  add column son_kullanma date;

comment on column kredi_karti_detay.son_kullanma is
  'Kartın geçerlilik sonu. Formdaki AA/YY, ayın SON GÜNÜ olarak saklanır: "11/29" → 2029-11-30.';
