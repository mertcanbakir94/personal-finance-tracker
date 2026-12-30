"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { SIRA_COOKIE, SIRA_COOKIE_OMRU, siraCoz, siraKodla } from "@/config/ozet-widgetlari";
import { oturumProfili } from "@/lib/kimlik";

/**
 * Stores the widget order in a cookie, so the server can render the right order in the first
 * response.
 */
export async function siraKaydet(sira: string[]): Promise<void> {
  const profil = await oturumProfili();
  if (!profil) return;

  const temiz = siraCoz(sira.join(","));
  const kavanoz = await cookies();
  kavanoz.set(SIRA_COOKIE, siraKodla(temiz), {
    path: "/",
    maxAge: SIRA_COOKIE_OMRU,
    sameSite: "lax",
    /* Read only on the server. */
    httpOnly: true,
  });

  /* Revalidates the client router cache. */
  revalidatePath("/");
}

/** Deletes the cookie instead of storing the default order, so future defaults still apply. */
export async function varsayilanaDon(): Promise<void> {
  const profil = await oturumProfili();
  if (!profil) return;

  const kavanoz = await cookies();
  kavanoz.delete(SIRA_COOKIE);
  revalidatePath("/");
}
