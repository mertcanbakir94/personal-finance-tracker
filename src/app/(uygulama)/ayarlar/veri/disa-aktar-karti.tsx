"use client";

import { type ReactNode, useState } from "react";
import { Ikon } from "@/components/ikon";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { DISA_TABLO_BILGISI, DISA_TABLOLAR, type DisaTablo } from "@/features/veri/tipler";

/** Data export: a full JSON backup and one CSV per table. */

const JSON_ADRESI = "/api/disa-aktar?bicim=json";
const csvAdresi = (tablo: DisaTablo): string => `/api/disa-aktar?bicim=csv&tablo=${tablo}`;

/** Lifetime of the object URL. Revoking it too early cancels the download in Safari and Firefox. */
const NESNE_URL_OMRU_MS = 10_000;

const GENEL_HATA = "Dışa aktarılamadı. Birazdan tekrar dene.";
const OTURUM_HATASI = "Oturumun sona ermiş. Yeniden giriş yapıp tekrar dene.";
const BAGLANTI_HATASI = "Bağlantı kurulamadı. Tekrar dene.";

/** User-facing message from the response. */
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

/** File name from the `content-disposition` header. */
const dosyaAdi = (yanit: Response): string =>
  /filename="([^"]+)"/.exec(yanit.headers.get("content-disposition") ?? "")?.[1] ??
  "finans-disa-aktarim";

/** Hands the blob to the browser's download flow. */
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
  /* The file being prepared; one download at a time. */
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
      {hata !== null && (
        <p role="alert" className="px-5 py-3 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </ListeGrup>
  );
}
