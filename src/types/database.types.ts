/**
 * ⚠️ Normalde OTOMATİK ÜRETİLİR:
 *
 *   npm run db:types      (supabase CLI + `supabase link` gerektirir)
 *
 * CLI bu makinede kurulu olmadığı için `profiller` ELLE tanımlandı; geri kalan
 * tablolar hâlâ genel imzayla duruyor. CLI kurulup `db:types` çalıştırılınca bu
 * dosyanın tamamı gerçek şemayla değişir ve bu not düşer.
 *
 * `profiller` neden elle: giriş akışının tek tiplenmiş bağımlılığı o.
 * `oturumProfili()` alanlarını okuyor ve genel `Record<string, unknown>` imzası
 * sorguyu `never`e düşürüyordu.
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

/*
 * Genel `Record<string, …>` fallback'i BİLEREK yok: kesişim tipi Supabase'in
 * select çözümlemesini bozuyor ve sorgu `never`e düşüyordu. Şu an tiplenmiş
 * client'tan yalnızca `profiller` sorgulanıyor (scripts/ kendi tipsiz
 * client'ını kullanıyor), diğer tablolar `db:types` ile gelecek.
 */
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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
