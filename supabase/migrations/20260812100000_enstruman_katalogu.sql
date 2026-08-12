-- ════════════════════════════════════════════════════════════════
-- Enstrüman kataloğu + günün açılış fiyatı
--
-- İki ihtiyaç, tek migration:
--   1. Yatırım eklerken sembolü ARAYABİLMEK (BIST hisseleri + TEFAS fonları)
--   2. Fiyat satırında kapanışın yanına AÇILIŞI da saklamak
-- ════════════════════════════════════════════════════════════════

-- ── 1) Günün açılış fiyatı ──────────────────────────────────────
--
-- 🔴 NEDEN AYRI KOLON, AYRI SATIR DEĞİL
--
-- `fiyatlar`ın birincil anahtarı (sembol, price_date, kaynak). Açılış ve
-- kapanış FARKLI kaynaklardan geliyor: kapanış İş Yatırım'dan, açılış
-- TradingView'dan. Her biri kendi satırına yazılsaydı aynı gün için iki satır
-- oluşur, değerleme sorgusu hangisini alacağını bilemezdi — `kapanis`i boş
-- olan satırı seçtiğinde portföy sessizce sıfırlanırdı.
--
-- Bunun yerine ikisi TEK satırda birleşiyor. Mümkün, çünkü her ikisini de aynı
-- akşam job'ı (19:30) yazıyor: TradingView tek çağrıda hem `open` hem `close`
-- veriyor, İş Yatırım da o günün kapanışını. Satır bir kez, eksiksiz kurulur.
--
-- `kaynak` kolonu KAPANIŞIN kaynağıdır — değerleme ondan yapılır. Açılışın
-- kaynağı ayrı tutuluyor, çünkü ikisini karıştırmak "fiyat yanlış geldi, kimi
-- arayacağım" sorusunu cevapsız bırakır.
--
-- NULLABLE ve öyle kalmalı:
--   · TEFAS fonlarında açılış diye bir şey YOK — SPK III-52.1 Madde 14 gereği
--     birim pay değeri günde bir kez hesaplanır. Fon satırında açılış boş
--     kalması doğru davranıştır, eksiklik değil.
--   · Kaçırılan cron'u telafi eden geçmiş gün doldurmasında da boş kalır:
--     İş Yatırım'ın tarihsel ucu açılış fiyatı vermiyor (12 Ağu 2026'da
--     ölçüldü — HGDG_KAPANIS/AOF/MIN/MAX var, açılış yok), TradingView ise
--     yalnızca İÇİNDE BULUNULAN günün açılışını veriyor.
alter table fiyatlar
  add column acilis        numeric(20,8),
  add column acilis_kaynak text;

comment on column fiyatlar.acilis is
  'Günün açılış fiyatı. NULL = o gün için açılış yok (TEFAS fonları) veya geçmişe dönük dolduruldu (ücretsiz kaynaklarda tarihsel açılış serisi yok). Değerleme AÇILIŞTAN DEĞİL kapanıştan yapılır.';

comment on column fiyatlar.acilis_kaynak is
  'Açılışı veren servis — tradingview. kaynak kolonundan ayrı: o kapanışın kaynağıdır. Fiyat yanlış geldiğinde hangi servisin sorgulanacağı belli olmalı.';

-- ── 2) Enstrüman kataloğu ───────────────────────────────────────
--
-- 🔴 `enstrumanlar` TABLOSUNDAN FARKI
--
-- `enstrumanlar` = kullanıcının TAKİP ETTİĞİ semboller. Fiyat cron'u yalnızca
-- oradakileri çeker; liste onlarca satır.
--
-- `enstruman_katalogu` = piyasada VAR OLAN her sembol; ~3.300 satır. Amacı tek:
-- "yatırım ekle" ekranında arama yapabilmek. Buradaki bir sembolün fiyatı
-- ÇEKİLMEZ — kullanıcı seçip pozisyon açana kadar hiçbir maliyeti yok.
--
-- İkisini tek tabloda birleştirmek cazip ama yanlış olurdu: cron'un "neyi
-- çekeceğim" sorusu 3.300 satırlık bir tabloda `takipte = true` süzmesine
-- dönüşürdü ve o bayrağı yanlışlıkla true bırakmak günde 3.300 istek demekti.
--
-- Katalog KULLANICI VERİSİ DEĞİL, referans veridir: herkes aynı listeyi görür,
-- `user_id` taşımaz. Bu yüzden RLS'i `kurumlar`/`fiyatlar` ile aynı desende —
-- giriş yapmış herkes okur, yazma service_role'e (katalog cron'u) ait.
create table enstruman_katalogu (
  sembol       text not null,
  sinif        varlik_sinifi not null,
  ad           text not null,

  -- Hisse için 'hisse'; fon için TEFAS'ın fon tipi: YAT (yatırım fonu),
  -- EMK (emeklilik/BES), BYF (borsa yatırım fonu/ETF), GYF (gayrimenkul ve
  -- girişim sermayesi). Aramada rozet olarak gösterilir ve sıralamayı
  -- etkiler — kullanıcının bankadan aldığı fon neredeyse hep YAT.
  tur          text not null,

  -- Katalogdan düşen sembol SİLİNMEZ, false'a çekilir. Silinseydi o sembolde
  -- pozisyonu olan kullanıcının geçmişi adsız kalırdı.
  aktif        boolean not null default true,

  guncellendi  timestamptz not null default now(),

  -- ⭐ Aramanın tek kolonu: sembol ve ad birlikte, Türkçe harfler ASCII'ye
  -- katlanmış, hepsi büyük harf.
  --
  -- 🔴 NEDEN GENERATED: elle doldurulan bir arama kolonu er ya da geç `ad` ile
  -- tutarsızlaşır — biri güncellenir, diğeri unutulur ve sembol aramada
  -- kaybolur. Generated kolon bunu imkânsız kılar.
  --
  -- 🔴 NEDEN ÖNCE translate SONRA upper: Postgres'in `upper()`'ı Türkçe'yi
  -- bilmiyor. 'i' → 'I' yapıyor ama 'ı' olduğu gibi kalıyor. Yani "İŞ BANKASI"
  -- ile "is bankasi" aramasını eşleştiremezdi. translate() önce hem büyük hem
  -- küçük Türkçe harfleri ASCII karşılığına indiriyor, upper() gerisini
  -- tamamlıyor. Sorgu tarafı da aynı katlamayı uygular (`lib/arama.ts`).
  arama text generated always as (
    upper(translate(
      sembol || ' ' || ad,
      'çğıîöşüâûÇĞİIÖŞÜÂÎÛ',
      'cgiiosuauCGIIOSUAIU'
    ))
  ) stored,

  primary key (sembol, sinif)
);

-- Önek araması ("THY" → THYAO) bu indeksten yararlanır. İçte geçen arama
-- ("BANKASI") tam tarama yapar; ~3.300 satırda ölçülebilir bir maliyeti yok.
-- pg_trgm BİLEREK kullanılmadı: bu boyutta kazancı yok, karşılığında bir
-- eklenti bağımlılığı gelirdi (YAGNI).
create index on enstruman_katalogu (arama text_pattern_ops);

-- Sınıfa göre süzme: "yatırım ekle"de hisse ararken fonlar listeye girmemeli.
create index on enstruman_katalogu (sinif, aktif);

comment on table enstruman_katalogu is
  'Piyasadaki TÜM semboller — arama içindir, fiyat çekimi için DEĞİL. Fiyat yalnızca enstrumanlar tablosundakiler için çekilir. Referans verisi: user_id taşımaz, herkes aynı listeyi görür.';

comment on column enstruman_katalogu.arama is
  'GENERATED — sembol + ad, Türkçe harfler ASCII''ye katlanmış, büyük harf. Sorgu tarafı aynı katlamayı uygulamak zorunda.';

-- ── 3) RLS — referans verisi deseni ─────────────────────────────
-- `20260806090100_rls.sql`'deki "okuma_serbest" deseniyle birebir aynı.
alter table enstruman_katalogu enable row level security;

create policy "okuma_serbest" on enstruman_katalogu
  for select to authenticated using (true);

-- Not: yazma politikası YOK — katalog yalnızca service_role ile dolar
-- (scripts/katalog-guncelle.ts), o da RLS'i bypass eder.
