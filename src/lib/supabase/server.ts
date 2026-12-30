import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { zorunluOrtam } from "@/lib/ortam";
import type { Database } from "@/types/database.types";

export async function supabaseSunucu() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component; proxy.ts already refreshes the session
          }
        },
      },
    },
  );
}
