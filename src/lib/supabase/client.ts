"use client";

import { createBrowserClient } from "@supabase/ssr";
import { zorunluOrtam } from "@/lib/ortam";
import type { Database } from "@/types/database.types";

export function supabaseTarayici() {
  return createBrowserClient<Database>(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}
