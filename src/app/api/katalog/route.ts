import { NextResponse } from "next/server";
import {
  ADAY_SINIRI,
  type KatalogSonucu,
  katalogSinifiMi,
  SONUC_SINIRI,
} from "@/features/enstrumanlar/tipler";
import { aramaDeseni, aramaNormalize, likeKacir } from "@/lib/arama";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Instrument catalogue search for the "add investment" flow. Runs on the server because the CSP
 * blocks direct browser requests to Supabase.
 */

function alakayaGoreSirala(sonuclar: readonly KatalogSonucu[], ham: string): KatalogSonucu[] {
  const q = aramaNormalize(ham.trim());

  const puan = (s: KatalogSonucu): number => {
    const sembol = aramaNormalize(s.sembol);
    if (sembol === q) return 0;
    if (sembol.startsWith(q)) return 1;
    if (sembol.includes(q)) return 2;
    return 3;
  };

  return [...sonuclar].sort((a, b) => puan(a) - puan(b) || a.sembol.localeCompare(b.sembol, "tr"));
}

export async function GET(istek: Request) {
  const profil = await oturumProfili();
  if (!profil) {
    return NextResponse.json({ hata: "Oturum gerekli" }, { status: 401 });
  }

  const parametreler = new URL(istek.url).searchParams;

  const sinif = parametreler.get("sinif");
  if (!katalogSinifiMi(sinif)) {
    return NextResponse.json({ hata: "Geçersiz sınıf" }, { status: 400 });
  }

  const ham = parametreler.get("q") ?? "";
  const desen = aramaDeseni(ham);
  if (desen === null) {
    return NextResponse.json({ sonuclar: [] }, { headers: { "cache-control": "no-store" } });
  }

  const q = aramaNormalize(ham.trim());
  const db = await supabaseSunucu();
  const katalog = () =>
    db.from("enstruman_katalogu").select("sembol, ad, tur").eq("sinif", sinif).eq("aktif", true);
  const [kodla, genel] = await Promise.all([
    katalog()
      .ilike("sembol", `${likeKacir(q)}%`)
      .order("sembol")
      .limit(ADAY_SINIRI),
    katalog().ilike("arama", desen).order("sembol").limit(ADAY_SINIRI),
  ]);

  if (kodla.error || genel.error) {
    return NextResponse.json({ hata: "Arama yapılamadı" }, { status: 502 });
  }

  const adaylar = [...(kodla.data ?? []), ...(genel.data ?? [])].filter(
    (s, i, liste) => liste.findIndex((t) => t.sembol === s.sembol) === i,
  );
  const sonuclar = alakayaGoreSirala(adaylar, ham).slice(0, SONUC_SINIRI);

  return NextResponse.json({ sonuclar }, { headers: { "cache-control": "no-store" } });
}
