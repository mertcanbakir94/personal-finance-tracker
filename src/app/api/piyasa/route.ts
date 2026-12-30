import { NextResponse } from "next/server";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { oturumProfili } from "@/lib/kimlik";
import { piyasaVerisi } from "@/lib/piyasa/kaynaklar";

/** Refresh endpoint for the market board. The first load is rendered on the server. */
export async function GET(istek: Request) {
  const profil = await oturumProfili();
  if (!profil) {
    return NextResponse.json({ hata: "Oturum gerekli" }, { status: 401 });
  }

  const taze = new URL(istek.url).searchParams.get("taze") === "1";

  if (taze && hizSiniriAsildi(`piyasa:${profil.id}`)) {
    return NextResponse.json(
      { hata: "Çok sık yeniledin. Bir dakika sonra tekrar dene." },
      { status: 429 },
    );
  }

  try {
    const sonuc = await piyasaVerisi(taze);
    return NextResponse.json(sonuc, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ hata: "Piyasa verisi alınamadı" }, { status: 502 });
  }
}
