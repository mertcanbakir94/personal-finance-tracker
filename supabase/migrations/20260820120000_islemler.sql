-- ════════════════════════════════════════════════════════════════
-- İşlemler — gelir ve gider
--
-- 🔴 NEDEN ŞİMDİ: "Gelir ekle" ve "Gider ekle" ekranları V0'dan beri duruyordu
-- ama kaydet butonları yalnızca sheet'i kapatıyordu (`gelir-ekle-sheet.tsx:37`:
-- "Faz 1: kayıt yok"). Buton aktif görünüyor, sheet kapanıyor, bildirim
-- çıkmıyordu — kullanıcı kaydedildiğini sanıyordu. Sessiz başarısızlık projenin
-- kendi kuralına aykırı; ya ekran gizlenmeli ya gerçekten yazmalıydı.
-- Kullanıcı kararı (20 Ağu 2026): gerçekten yazsın.
--
-- KURAL 1 geçerli: tutarlar bigint KURUŞ.
-- ════════════════════════════════════════════════════════════════

-- ── İşlem tipi ──────────────────────────────────────────────────
-- 🔴 `yatirim_islem_tipi`den AYRI bir enum. O tip alış/satış/temettü gibi
-- portföy olaylarını anlatıyor; bu ikisi nakit akışının yönü. Tek enumda
-- toplamak "temettü bir gelir midir" sorusunu şemaya taşırdı ve cevabı HAYIR
-- (`lib/ornek-veri.ts`: temettü pozisyonun getirisi, gelir değil — gelir olarak
-- da yazılsaydı aynı para iki kez sayılırdı).
create type islem_tipi as enum ('gelir', 'gider');

-- ── Ödeme yöntemi ───────────────────────────────────────────────
-- 🇹🇷 Kullanıcı "hangi hesaptan çıktı" diye değil "nasıl ödedim" diye düşünüyor
-- (`gider-ekle-sheet.tsx:23`). Nakit cüzdandan düşer, kart ekstreye eklenir;
-- ikisi de seçilen hesabın bakiyesini hareket ettiriyor ama ayrımın saklanması
-- gerekiyor, çünkü ekstre dönemi hesabı buna bakacak.
create type odeme_yontemi as enum ('nakit', 'kredi_karti');

create table islemler (
  id             uuid primary key default uuid_generate_v4(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  -- Gelirin de hesabı var: para bir yere giriyor. `hesap_gruplari` migration'ı
  -- "gelirin bakiyesi olmadığı için hesabı da yok" derken gelir diye bir HESAP
  -- TİPİ olmadığını kastediyordu; işlemin hedef hesabı elbette var.
  hesap_id       uuid not null references hesaplar(id) on delete cascade,
  tip            islem_tipi not null,

  -- 🔴 KATEGORİ METİN, YABANCI ANAHTAR DEĞİL. Kategoriler kodda duran sabit bir
  -- TR seti (`lib/ornek-veri.ts › kategoriler`; kimlikler `k-market`, `k-kira`
  -- …) ve karşılığında tablo YOK. FK yazmak önce o tabloyu uydurmayı
  -- gerektirirdi. Metin, kategori setini koddan yönetmeye devam etmeyi
  -- sağlıyor; kullanıcı kendi kategorisini tanımlayabildiğinde tabloya geçer.
  kategori       text not null,

  tarih          date not null,

  -- 🔴 TUTAR İŞARETSİZ, YÖN `tip`TEN GELİYOR. `yatirim_islemleri.nakit_delta`
  -- işaretli, çünkü orada tek satır hem giriş hem çıkış olabiliyor. Burada yön
  -- zaten enum'da; işaretli bırakmak "negatif gelir" gibi imkânsız satırları
  -- temsil edilebilir kılardı.
  tutar          bigint not null check (tutar > 0),

  -- Yalnızca giderde dolu — kısıt aşağıda.
  odeme_yontemi  odeme_yontemi,

  -- 🔴 TEK NULLABLE KOLON, "tekrarlıyor mu" + "hangi gün" İKİLİSİ DEĞİL. İki
  -- kolon er ya da geç çelişirdi ("tekrarlıyor ama gün yok"). NULL =
  -- tekrarlamaz. İmkânsız durum şemada temsil edilemiyor — `hesaplar.grup`
  -- generated kolonundaki aynı gerekçe.
  --
  -- 🔴 `smallint` DEĞİL `text`, ve bu tercih pahalıya öğrenildi. Alanın 31
  -- değil **32** değeri var: 1–31 ve "ayın son günü". Sonuncusu bir sayı değil,
  -- çünkü hangi güne denk geldiği aya göre değişiyor (28/29/30/31) — arayüz de
  -- onu zaten `"son"` diye taşıyor (`components/form/tekrar.tsx › SON_GUN`).
  --
  -- İlk yazımda kolon `smallint between 1 and 31`di ve istemci `Number("son")`
  -- gönderiyordu: sonuç `NaN`, doğrulama da onu GEÇİRİYORDU (`NaN < 1` ve
  -- `NaN > 31` ikisi de false). Kayıt sessizce insert hatasına düşüyordu.
  --
  -- Elenen alternatifler: `smallint` + ayrı `ay_sonu boolean` iki kolonun
  -- çelişmesi sorununu geri getirirdi; 0 ya da 32 gibi sihirli bir sayı ham
  -- SQL'de okunamaz olurdu. `text` + check arayüzün kendi değer kümesiyle
  -- BİREBİR aynı — dönüşüm yok, dolayısıyla dönüşüm hatası da yok.
  tekrar_gunu    text check (
    tekrar_gunu is null
    or tekrar_gunu = 'son'
    or tekrar_gunu ~ '^([1-9]|[12][0-9]|3[01])$'
  ),

  not_metni      text,
  created_at     timestamptz not null default now(),

  -- Ödeme yöntemi gelirde anlamsız, giderde zorunlu.
  constraint odeme_yontemi_yalniz_giderde check (
    (tip = 'gider' and odeme_yontemi is not null) or
    (tip = 'gelir' and odeme_yontemi is null)
  )
);

-- Cüzdan ve Özet son işlemleri tarihe göre okuyor.
create index on islemler (user_id, tarih desc);
-- Hesap detayı kendi işlemlerini listeliyor.
create index on islemler (hesap_id, tarih desc);

-- ── RLS ─────────────────────────────────────────────────────────
-- `20260806090100_rls.sql`teki `sahibi_hepsi` deseninin aynısı: kapsamı
-- `auth.uid() = user_id` çiziyor. Tek kullanıcı olsan bile açık — platform
-- seviyesi bir sızıntıda ikinci savunma hattı.
alter table islemler enable row level security;
create policy "sahibi_hepsi" on islemler for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

comment on table islemler is
  'Gelir ve gider hareketleri. Bakiyenin kendisi burada degil bakiye_snapshotlari tablosunda yasiyor: bu tablo akisi tutuyor, o tablo durusu.';
