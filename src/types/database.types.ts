/**
 * ⚠️ Bu dosya OTOMATİK ÜRETİLİR — elle düzenleme.
 *
 *   npm run db:types
 *
 * Migration'ları uygulamadan önce derlemenin çalışması için geçici placeholder.
 */
export type Database = {
  public: {
    Tables: Record<
      string,
      {
        Row: Record<string, unknown>;
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      }
    >;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
