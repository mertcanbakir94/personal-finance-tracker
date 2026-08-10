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

export type Database = {
  public: {
    Tables: {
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
