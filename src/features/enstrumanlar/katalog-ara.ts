"use client";

import type { KatalogSinifi, KatalogSonucu } from "./tipler";

/** Client-side catalogue search. Calls the route handler instead of Supabase, because of the CSP. */

export { SONUC_SINIRI } from "./tipler";
export type { KatalogSinifi, KatalogSonucu };

type Yanit = { sonuclar?: unknown };

/** Searches by code and name. An empty query returns an empty list without a request. */
export async function katalogAra(
  ham: string,
  sinif: KatalogSinifi,
  sinyal?: AbortSignal,
): Promise<KatalogSonucu[]> {
  if (ham.trim() === "") return [];

  const sorgu = new URLSearchParams({ q: ham, sinif });
  const yanit = await fetch(`/api/katalog?${sorgu}`, {
    signal: sinyal,
    headers: { accept: "application/json" },
  });

  if (!yanit.ok) {
    throw new Error(`Katalog araması başarısız (${yanit.status})`);
  }

  const govde = (await yanit.json()) as Yanit;
  return Array.isArray(govde.sonuclar) ? (govde.sonuclar as KatalogSonucu[]) : [];
}
