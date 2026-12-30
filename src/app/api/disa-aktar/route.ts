import { NextResponse } from "next/server";
import { disaAktarimVerisiniOku } from "@/features/veri/disa-aktarim";
import { csvOlustur, jsonOlustur } from "@/features/veri/disa-aktarim-bicimi";
import { DISA_TABLO_BILGISI, DISA_TABLOLAR, disaTabloMu } from "@/features/veri/tipler";
import { bugunIso } from "@/lib/bicimle";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { oturumProfili } from "@/lib/kimlik";

/** Data export: `GET /api/disa-aktar?bicim=json` or `?bicim=csv&tablo=<table>`. */

const GIZLI_BASLIKLAR = { "cache-control": "no-store" } as const;

const hataYaniti = (hata: string, status: number) =>
  NextResponse.json({ hata }, { status, headers: GIZLI_BASLIKLAR });

function dosyaYaniti(govde: string, tur: string, dosyaAdi: string): Response {
  return new Response(govde, {
    headers: {
      ...GIZLI_BASLIKLAR,
      "content-type": `${tur}; charset=utf-8`,
      "content-disposition": `attachment; filename="${dosyaAdi}"`,
      "x-content-type-options": "nosniff",
    },
  });
}

export async function GET(istek: Request) {
  const profil = await oturumProfili();
  if (!profil) return hataYaniti("Oturum gerekli", 401);

  const parametreler = new URL(istek.url).searchParams;
  const bicim = parametreler.get("bicim");
  const tablo = parametreler.get("tablo");

  if (bicim !== "json" && bicim !== "csv") {
    return hataYaniti("Biçim json ya da csv olmalı.", 400);
  }
  const csvTablosu = bicim === "csv" && disaTabloMu(tablo) ? tablo : null;
  if (bicim === "csv" && csvTablosu === null) {
    return hataYaniti(`CSV için bir tablo seç: ${DISA_TABLOLAR.join(", ")}.`, 400);
  }

  if (hizSiniriAsildi(`disa-aktar:${profil.id}:${bicim}:${csvTablosu ?? ""}`)) {
    return hataYaniti("Çok sık indirdin. Bir dakika sonra tekrar dene.", 429);
  }

  try {
    const veri = await disaAktarimVerisiniOku(
      profil.id,
      csvTablosu === null ? DISA_TABLOLAR : [csvTablosu],
    );
    const gun = bugunIso();

    if (csvTablosu === null) {
      const govde = jsonOlustur(veri, {
        kullaniciAdi: profil.kullaniciAdi,
        ad: profil.ad,
        olusturuldu: new Date(),
      });
      return dosyaYaniti(govde, "application/json", `finans-yedek-${gun}.json`);
    }

    return dosyaYaniti(
      csvOlustur(csvTablosu, veri),
      "text/csv",
      `finans-${DISA_TABLO_BILGISI[csvTablosu].dosya}-${gun}.csv`,
    );
  } catch (hata) {
    console.error(`[disa-aktar] basarisiz — kullanici: ${profil.id}, bicim: ${bicim}`, hata);
    return hataYaniti("Veri okunamadı. Birazdan tekrar dene.", 500);
  }
}
