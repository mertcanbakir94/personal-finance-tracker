/** Database types. Can be regenerated with `npm run db:types`. */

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
  kurum_id: string | null;
  kurum_anahtari: string | null;
  not_metni: string | null;
  ad: string;
  tip: HesapTipiDb;
  grup: HesapGrubuDb;
  para_birimi: string;
  net_degere_dahil: boolean;
  negatif_bakiye_izinli: boolean;
  fiziksel_mi: boolean;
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
  /** numeric(20,8): grams, units or shares; an amount in lira for TL accounts. */
  miktar: number | string;
  birim: string;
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
  asgari_oran: number | string;
  son_kullanma: string | null;
};

type VarlikSinifiDb = "bist_hisse" | "tefas_fon" | "doviz" | "altin" | "gumus";

type EnstrumanKatalogRow = {
  sembol: string;
  sinif: VarlikSinifiDb;
  ad: string;
  tur: string;
  aktif: boolean;
  /** ISO 8601 */
  guncellendi: string;
  arama: string;
};

type EnstrumanRow = {
  id: string;
  sembol: string;
  sinif: VarlikSinifiDb;
  ad: string;
  para_birimi: string;
  /** adet (units) | gram | pay (shares) */
  birim: string;
};

type YatirimIslemTipiDb =
  | "alis"
  | "satis"
  | "bedelsiz"
  | "bedelli"
  | "temettu"
  | "split"
  | "fon_birlesme";

type IslemRow = {
  id: string;
  user_id: string;
  hesap_id: string;
  tip: "gelir" | "gider";
  kategori: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  tutar: number;
  odeme_yontemi: "nakit" | "kredi_karti" | null;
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
  miktar_delta: number | string;
  nakit_delta: number;
  birim_fiyat: number | string | null;
  komisyon: number;
  oran: number | string | null;
  durum: string;
  not_metni: string | null;
  /** ISO 8601 */
  created_at: string;
};

type FiyatRow = {
  sembol: string;
  sinif: VarlikSinifiDb;
  /** ISO `YYYY-MM-DD` */
  price_date: string;
  kapanis: number | string;
  acilis: number | string | null;
  acilis_kaynak: string | null;
  para_birimi: string;
  kaynak: string;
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
        Insert: Partial<Omit<EnstrumanKatalogRow, "arama">> &
          Pick<EnstrumanKatalogRow, "sembol" | "sinif" | "ad" | "tur">;
        Update: Partial<Omit<EnstrumanKatalogRow, "arama">>;
        Relationships: [];
      };
      profiller: {
        Row: ProfilRow;
        Insert: Partial<ProfilRow> & Pick<ProfilRow, "id" | "kullanici_adi">;
        Update: Partial<ProfilRow>;
        Relationships: [];
      };
      hesaplar: {
        Row: HesapRow;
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
