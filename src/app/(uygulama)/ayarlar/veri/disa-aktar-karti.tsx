"use client";

import { type ReactNode, useState } from "react";
import { Ikon } from "@/components/ikon";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { DISA_TABLO_BILGISI, DISA_TABLOLAR, type DisaTablo } from "@/features/veri/tipler";

/**
 * "Dışa aktar" — tam yedek (JSON) ve tablo başına CSV.
 *
 * 🔴 ESKİDEN DÜĞMELER HİÇBİR ŞEY YAPMIYORDU (29 Eyl 2026): "CSV indir" ve
 * "JSON indir"in tıklama işleyicisi yoktu, dipnot ise işlemleri içerdiğini
 * vaat ediyordu. Ekranın en üstündeki "veri senin" sözü karşılıksızdı.
 *
 * İndirme `fetch` + blob ile, düz bağlantıyla DEĞİL: oturum düşmüşse proxy
 * isteği `/giris`e yönlendiriyor ve `<a download>` giriş sayfasının HTML'ini
 * "finans-yedek.json" diye kaydederdi. Burada yanıt önce denetleniyor; hata
 * dosya olarak değil, kartın içinde cümle olarak dönüyor.
 *
 * CSV neden tablo başına ayrı dosya: `features/veri/tipler.ts › DISA_TABLOLAR`.
 */

const JSON_ADRESI = "/api/disa-aktar?bicim=json";
const csvAdresi = (tablo: DisaTablo): string => `/api/disa-aktar?bicim=csv&tablo=${tablo}`;

/**
 * Nesne URL'sinin ömrü. Tıklamanın hemen ardından geri alınırsa Safari ve
 * Firefox indirmeyi başlamadan iptal edebiliyor; birkaç saniye yetiyor.
 */
const NESNE_URL_OMRU_MS = 10_000;

const GENEL_HATA = "Dışa aktarılamadı. Birazdan tekrar dene.";
const OTURUM_HATASI = "Oturumun sona ermiş. Yeniden giriş yapıp tekrar dene.";
const BAGLANTI_HATASI = "Bağlantı kurulamadı. Tekrar dene.";

/** Yanıttan kullanıcıya gösterilecek cümle — route'un kendi mesajı öncelikli. */
async function hataMetni(yanit: Response): Promise<string> {
  if (yanit.redirected || yanit.status === 401) return OTURUM_HATASI;
  try {
    const govde: unknown = await yanit.json();
    if (typeof govde === "object" && govde !== null && "hata" in govde) {
      return typeof govde.hata === "string" ? govde.hata : GENEL_HATA;
    }
    return GENEL_HATA;
  } catch {
    return GENEL_HATA;
  }
}

/** `content-disposition`daki dosya adı; route her zaman ASCII ad veriyor. */
const dosyaAdi = (yanit: Response): string =>
  /filename="([^"]+)"/.exec(yanit.headers.get("content-disposition") ?? "")?.[1] ??
  "finans-disa-aktarim";

/** Blob'u tarayıcının indirme akışına verir. */
function kaydet(blob: Blob, ad: string): void {
  const nesneUrl = URL.createObjectURL(blob);
  const baglanti = document.createElement("a");
  baglanti.href = nesneUrl;
  baglanti.download = ad;
  document.body.append(baglanti);
  baglanti.click();
  baglanti.remove();
  window.setTimeout(() => URL.revokeObjectURL(nesneUrl), NESNE_URL_OMRU_MS);
}

export function DisaAktarKarti() {
  /* Hangi dosyanın hazırlandığı — aynı anda tek indirme. */
  const [calisan, setCalisan] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  const indir = async (anahtar: string, adres: string) => {
    if (calisan !== null) return;
    setCalisan(anahtar);
    setHata(null);
    try {
      const yanit = await fetch(adres, { cache: "no-store" });
      if (!yanit.ok || yanit.redirected) {
        setHata(await hataMetni(yanit));
        return;
      }
      kaydet(await yanit.blob(), dosyaAdi(yanit));
    } catch {
      setHata(BAGLANTI_HATASI);
    } finally {
      setCalisan(null);
    }
  };

  const satir = (anahtar: string, baslik: string, aciklama: string, adres: string): ReactNode => (
    <ListeSatir
      key={anahtar}
      onClick={() => void indir(anahtar, adres)}
      sag={
        calisan === anahtar ? (
          <span className="text-footnote">Hazırlanıyor…</span>
        ) : (
          <Ikon ad="download" boy={18} />
        )
      }
    >
      <span className="block text-body">{baslik}</span>
      <span className="block text-footnote text-[var(--label-2)]">{aciklama}</span>
    </ListeSatir>
  );

  return (
    <ListeGrup
      baslik="Dışa aktar"
      dipnot="JSON her şeyi tek dosyada taşır — yedek ya da başka bir uygulama için. CSV'ler tablo başına ayrı iner, Excel ya da Numbers'ta açmak için. Tutarlar kuruş ve TL olarak iki sütunda. Piyasa fiyatları senin verin olmadığı için dahil değil."
    >
      {satir("json", "Tüm veri", "JSON · bütün tablolar tek dosyada", JSON_ADRESI)}
      {DISA_TABLOLAR.map((tablo) =>
        satir(tablo, DISA_TABLO_BILGISI[tablo].etiket, "CSV", csvAdresi(tablo)),
      )}
      {/* Hata kartın İÇİNDE, eylemin olduğu yerde (sifirla-karti.tsx ile aynı
          ilke) — bildirim olarak uçup gitmesin. */}
      {hata !== null && (
        <p role="alert" className="px-5 py-3 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </ListeGrup>
  );
}
