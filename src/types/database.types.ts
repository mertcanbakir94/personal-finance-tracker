/**
 * ⚠️ Normalde OTOMATİK ÜRETİLİR:
 *
 *   npm run db:types      (supabase CLI + `supabase link` gerektirir)
 *
 * CLI bu makinede kurulu olmadığı için tablolar ELLE tanımlanıyor. CLI kurulup
 * `db:types` çalıştırılınca bu dosyanın tamamı gerçek şemayla değişir ve bu not
 * düşer.
 *
 * Elle tanımlananlar ve gerekçeleri:
 *   `profiller`            → giriş akışının tek tiplenmiş bağımlılığı
 *   `hesaplar`             → hesap ekleme/okuma (`features/hesaplar`)
 *   `bakiye_snapshotlari`  → hesabın bakiyesi burada yaşıyor, hesap satırında değil
 *   `kredi_karti_detay`    → kartın ekstre günleri ve limiti
 *   `islemler`             → gelir/gider akışı (`features/islemler`)
 *
 * Genel `Record<string, …>` fallback'i BİLEREK yok: kesişim tipi Supabase'in
 * select çözümlemesini bozuyor ve sorgu `never`e düşüyordu. Burada olmayan bir
 * tabloyu sorgulayan kod derlenmez — istenen davranış bu.
 */

/*
 * `interface` DEĞİL `type`: interface'ler örtük indeks imzası almaz, bu yüzden
 * `Record<string, unknown>` bekleyen `GenericTable`ı sağlamıyorlar. Sağlamayınca
 * postgrest-js şemayı `GenericSchema` saymıyor ve her sorgu `never` dönüyor.
 * Supabase'in kendi ürettiği dosyalar da bu yüzden hep `type` kullanır.
 */
type ProfilRow = {
  id: string;
  kullanici_adi: string;
  ad: string | null;
  rol: "admin" | "kullanici";
  aktif_mi: boolean;
  olusturan: string | null;
  /** ISO 8601 — `2026-08-08T12:00:00+00:00` */
  olusturuldu: string;
};

/**
 * `hesap_tipi` enum'ı (`20260806090000_v0_sema.sql` + `20260808180000`'deki
 * `fiziksel_altin` → `degerli_maden` yeniden adlandırması).
 * `config/taksonomi.ts › HesapTipi` ile birebir aynı olmak zorunda.
 */
type HesapTipiDb =
  | "vadesiz"
  | "vadeli"
  | "nakit"
  | "kredi_karti"
  | "kmh"
  | "doviz"
  | "degerli_maden"
  | "yatirim_fonu"
  | "hisse"
  | "kredi"
  | "varlik";

type HesapGrubuDb = "cuzdan" | "yatirim" | "gider";

type HesapRow = {
  id: string;
  user_id: string;
  /** `kurumlar` tablosu — kullanıcıya salt okunur ve boş, KULLANILMIYOR */
  kurum_id: string | null;
  /** `config/bankalar.ts` anahtarı (`20260810120000_hesap_kurum_anahtari.sql`) */
  kurum_anahtari: string | null;
  not_metni: string | null;
  ad: string;
  tip: HesapTipiDb;
  /** GENERATED — tipten türer, yazılamaz. Insert tipinde bu yüzden yok. */
  grup: HesapGrubuDb;
  para_birimi: string;
  net_degere_dahil: boolean;
  negatif_bakiye_izinli: boolean;
  fiziksel_mi: boolean;
  /** bigint kuruş. PostgREST JSON'a sayı olarak yazar; 11 haneye kadar güvenli. */
  acilis_bakiyesi: number;
  /** ISO `YYYY-MM-DD` */
  acilis_tarihi: string;
  aktif: boolean;
  ikon: string | null;
  renk: string | null;
  /** ISO 8601 */
  created_at: string;
};

type BakiyeSnapshotRow = {
  id: string;
  user_id: string;
  hesap_id: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** numeric(20,8) — gram/adet/birim. ₺ hesaplarda lira cinsinden tutar. */
  miktar: number | string;
  birim: string;
  /** bigint kuruş — değerlemenin dondurulmuş TL karşılığı */
  tl_karsiligi: number;
  kur: number | string | null;
  kur_kaynagi: string | null;
  gram_altin_fiyati: number | string | null;
  created_at: string;
};

type KrediKartiDetayRow = {
  hesap_id: string;
  kesim_gunu: number;
  son_odeme_gunu: number;
  limit_kurus: number;
  /** numeric(4,3) — BDDK asgari ödeme oranı */
  asgari_oran: number | string;
  /**
   * ISO `YYYY-MM-DD` — kartın geçerlilik sonu, ayın SON GÜNÜ
   * (`20260810120000_hesap_kurum_anahtari.sql`). "11/29" → `"2029-11-30"`.
   */
  son_kullanma: string | null;
};

/** `varlik_sinifi` enum'ı — `20260806090000_v0_sema.sql:75`. */
type VarlikSinifiDb = "bist_hisse" | "tefas_fon" | "doviz" | "altin" | "gumus";

/**
 * Piyasadaki TÜM semboller (~3.300) — "yatırım ekle" ekranının arama kaynağı.
 * `enstrumanlar` (takip edilenler) tablosundan AYRI: buradakilerin fiyatı
 * çekilmez. `20260812100000_enstruman_katalogu.sql`.
 */
type EnstrumanKatalogRow = {
  sembol: string;
  sinif: VarlikSinifiDb;
  ad: string;
  /** Hisse için 'hisse'; fon için TEFAS tipi: YAT | EMK | BYF | GYF */
  tur: string;
  /** Kaynaktan düşen sembol silinmez, false'a çekilir */
  aktif: boolean;
  /** ISO 8601 */
  guncellendi: string;
  /**
   * GENERATED — sembol + ad, Türkçe harfler ASCII'ye katlanmış, büyük harf.
   * Sorgu tarafı aynı katlamayı uygulamak zorunda (`lib/arama.ts`).
   */
  arama: string;
};

/**
 * Kullanıcının TAKİP ETTİĞİ semboller — fiyat cron'u yalnızca bunları çeker.
 * Piyasadaki tüm semboller `enstruman_katalogu`'nda.
 */
type EnstrumanRow = {
  id: string;
  sembol: string;
  sinif: VarlikSinifiDb;
  ad: string;
  para_birimi: string;
  /** adet | gram | pay */
  birim: string;
};

/** `yatirim_islem_tipi` enum'ı — `20260806090000_v0_sema.sql:87`. */
type YatirimIslemTipiDb =
  | "alis"
  | "satis"
  | "bedelsiz"
  | "bedelli"
  | "temettu"
  | "split"
  | "fon_birlesme";

/** `islemler` — gelir/gider akışı (`20260820120000_islemler.sql`). */
type IslemRow = {
  id: string;
  user_id: string;
  hesap_id: string;
  tip: "gelir" | "gider";
  /** `lib/ornek-veri.ts › kategoriler` kimliği, ör. `k-market`. FK değil. */
  kategori: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** bigint kuruş, HER ZAMAN pozitif — yön `tip`ten okunur (şemada `check`). */
  tutar: number;
  /** Yalnızca giderde dolu; gelirde null (şemada `check`). */
  odeme_yontemi: "nakit" | "kredi_karti" | null;
  /**
   * Tekrar günü: `"1"`…`"31"` ya da `"son"` (ayın son günü); null = tekrarlamaz.
   *
   * 🔴 SAYI DEĞİL METİN. Alanın 32 değeri var, 31 değil: "ayın son günü" bir
   * sayıya karşılık gelmiyor, aya göre kayıyor. `form/tekrar.tsx › SON_GUN`
   * ile aynı küme.
   */
  tekrar_gunu: string | null;
  not_metni: string | null;
  created_at: string;
};

type YatirimIslemiRow = {
  id: string;
  user_id: string;
  hesap_id: string;
  enstruman_id: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  tip: YatirimIslemTipiDb;
  /** numeric(20,8) — adet değişimi. PostgREST sürüme göre sayı ya da metin döner. */
  miktar_delta: number | string;
  /** bigint kuruş — negatif = çıkış */
  nakit_delta: number;
  /** numeric(20,8) TL — KURUŞ DEĞİL (`20260812170000_birim_fiyat_hassasiyeti.sql`).
      PostgREST sürüme göre sayı ya da metin döner; yazarken metin gidiyor.
      Temettüde null — temettünün birim fiyatı yoktur. */
  birim_fiyat: number | string | null;
  komisyon: number;
  /** split/bedelsiz oranı */
  oran: number | string | null;
  /** pending | settled — fon ileri fiyatlaması */
  durum: string;
  not_metni: string | null;
  /** ISO 8601 */
  created_at: string;
};

/**
 * Günlük fiyat serisi. `price_date` fiyatın AİT OLDUĞU gün — sistem tarihi
 * değil. Değerleme "as-of" sorgusuyla yapılır: `price_date <= hedef gün`
 * sıralamasının ilk satırı. Hafta sonu, tatil ve kaçırılan cron aynı desenle
 * çözülür.
 */
type FiyatRow = {
  sembol: string;
  sinif: VarlikSinifiDb;
  /** ISO `YYYY-MM-DD` */
  price_date: string;
  /** numeric(20,8) — TL cinsinden, kuruş DEĞİL */
  kapanis: number | string;
  /** Günün açılışı; TEFAS fonlarında ve geçmişe dönük satırlarda null */
  acilis: number | string | null;
  acilis_kaynak: string | null;
  para_birimi: string;
  kaynak: string;
  /** Hafta sonu/tatil taşıması mı */
  bayat_mi: boolean;
  /** ISO 8601 */
  fetched_at: string;
};

export type Database = {
  public: {
    Tables: {
      fiyatlar: {
        Row: FiyatRow;
        Insert: Partial<FiyatRow> &
          Pick<FiyatRow, "sembol" | "sinif" | "price_date" | "kapanis" | "kaynak">;
        Update: Partial<FiyatRow>;
        Relationships: [];
      };
      enstrumanlar: {
        Row: EnstrumanRow;
        Insert: Partial<EnstrumanRow> & Pick<EnstrumanRow, "sembol" | "sinif" | "ad">;
        Update: Partial<EnstrumanRow>;
        Relationships: [];
      };
      islemler: {
        Row: IslemRow;
        Insert: Partial<IslemRow> &
          Pick<IslemRow, "user_id" | "hesap_id" | "tip" | "kategori" | "tarih" | "tutar">;
        Update: Partial<IslemRow>;
        Relationships: [];
      };
      yatirim_islemleri: {
        Row: YatirimIslemiRow;
        Insert: Partial<YatirimIslemiRow> &
          Pick<YatirimIslemiRow, "user_id" | "hesap_id" | "enstruman_id" | "tarih" | "tip">;
        Update: Partial<YatirimIslemiRow>;
        Relationships: [];
      };
      enstruman_katalogu: {
        Row: EnstrumanKatalogRow;
        /* `arama` Omit ile DIŞARIDA: generated kolona insert Postgres hatası
           verir. Tipte yasaklamak, hatayı çalışma anından derleme anına çeker
           (`hesaplar.grup` ile aynı gerekçe). */
        Insert: Partial<Omit<EnstrumanKatalogRow, "arama">> &
          Pick<EnstrumanKatalogRow, "sembol" | "sinif" | "ad" | "tur">;
        Update: Partial<Omit<EnstrumanKatalogRow, "arama">>;
        Relationships: [];
      };
      profiller: {
        Row: ProfilRow;
        Insert: Partial<ProfilRow> & Pick<ProfilRow, "id" | "kullanici_adi">;
        Update: Partial<ProfilRow>;
        // postgrest-js select sonucunu çözerken bu alanı arıyor; yoksa
        // sorgunun dönüş tipi `never` oluyor.
        Relationships: [];
      };
      hesaplar: {
        Row: HesapRow;
        /* `grup` Omit ile DIŞARIDA: generated kolona insert Postgres hatası
           verir. Tipte yasaklamak, hatayı çalışma anından derleme anına çeker. */
        Insert: Partial<Omit<HesapRow, "grup">> & Pick<HesapRow, "user_id" | "ad" | "tip">;
        Update: Partial<Omit<HesapRow, "grup">>;
        Relationships: [];
      };
      bakiye_snapshotlari: {
        Row: BakiyeSnapshotRow;
        Insert: Partial<BakiyeSnapshotRow> &
          Pick<
            BakiyeSnapshotRow,
            "user_id" | "hesap_id" | "tarih" | "miktar" | "birim" | "tl_karsiligi"
          >;
        Update: Partial<BakiyeSnapshotRow>;
        Relationships: [];
      };
      kredi_karti_detay: {
        Row: KrediKartiDetayRow;
        Insert: Partial<KrediKartiDetayRow> &
          Pick<KrediKartiDetayRow, "hesap_id" | "kesim_gunu" | "son_odeme_gunu" | "limit_kurus">;
        Update: Partial<KrediKartiDetayRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
