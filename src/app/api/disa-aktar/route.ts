import { NextResponse } from "next/server";
import { disaAktarimVerisiniOku } from "@/features/veri/disa-aktarim";
import { csvOlustur, jsonOlustur } from "@/features/veri/disa-aktarim-bicimi";
import { DISA_TABLO_BILGISI, DISA_TABLOLAR, disaTabloMu } from "@/features/veri/tipler";
import { bugunIso } from "@/lib/bicimle";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { oturumProfili } from "@/lib/kimlik";

/**
 * Dışa aktarım — `GET /api/disa-aktar?bicim=json` · `?bicim=csv&tablo=<tablo>`.
 *
 *   - `json` → bütün tablolar tek dosyada (`features/veri/disa-aktarim-bicimi.ts`).
 *   - `csv`  → tek tablo; `tablo` şunlardan biri: `islemler`,
 *     `bakiye_snapshotlari`, `hesaplar`, `yatirim_islemleri`,
 *     `kredi_karti_detay`. Neden tablo başına ayrı dosya: `features/veri/tipler.ts`.
 *
 * 🔴 Oturum kontrolü BURADA da var (`api/piyasa/route.ts` ile aynı gerekçe):
 * `proxy.ts` oturumsuzu zaten `/giris`e yolluyor ama tek savunma hattı olarak
 * ona güvenilmiyor. Pasif hesap da `oturumProfili()`de null döndüğü için 401.
 *
 * 🔴 Veri kullanıcının KENDİ oturumuyla okunuyor, service-role ile değil
 * (`features/veri/disa-aktarim.ts`).
 *
 * 🔴 `cache-control: no-store`: yanıt kişisel finansal veri. Ara bir katmanın
 * ya da tarayıcının onu saklaması, paylaşılan bir bilgisayarda bir sonraki
 * kişiye yedeği teslim etmek olurdu.
 */

const GIZLI_BASLIKLAR = { "cache-control": "no-store" } as const;

const hataYaniti = (hata: string, status: number) =>
  NextResponse.json({ hata }, { status, headers: GIZLI_BASLIKLAR });

/** Dosya indirme yanıtı — adı ASCII, tarih Europe/Istanbul günü. */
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
  /* CSV'de tablo zorunlu; JSON'da yok sayılıyor (her şey tek dosyada). */
  const csvTablosu = bicim === "csv" && disaTabloMu(tablo) ? tablo : null;
  if (bicim === "csv" && csvTablosu === null) {
    return hataYaniti(`CSV için bir tablo seç: ${DISA_TABLOLAR.join(", ")}.`, 400);
  }

  /* Sınır kullanıcı + dosya başına: beş CSV'yi arka arkaya indirmek meşru, aynı
     dosyayı dakikada beşten fazla istemek değil — her istek bütün tabloyu
     sayfa sayfa okuyor. */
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
    /* Ayrıntı yalnızca sunucu günlüğünde: veritabanı mesajı kullanıcıya bir şey
       anlatmaz, altyapı bilgisi sızdırabilir. Kullanıcı kimliği yazılıyor,
       verinin kendisi asla. */
    console.error(`[disa-aktar] basarisiz — kullanici: ${profil.id}, bicim: ${bicim}`, hata);
    return hataYaniti("Veri okunamadı. Birazdan tekrar dene.", 500);
  }
}
