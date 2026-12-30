import type { DisaTablo } from "./tipler";

/**
 * Export format: converts rows to JSON and CSV text. Pure module without network or session
 * access.
 */

export type HucreDegeri = string | number | boolean | null;
export type DisaSatir = Readonly<Record<string, HucreDegeri>>;

export interface DisaAktarimVerisi {
  hesaplar: readonly DisaSatir[];
  islemler: readonly DisaSatir[];
  bakiye_snapshotlari: readonly DisaSatir[];
  yatirim_islemleri: readonly DisaSatir[];
  kredi_karti_detay: readonly DisaSatir[];
  enstrumanlar: readonly DisaSatir[];
}

/** Column type: decides how a value is written to CSV. */
type KolonTuru = "metin" | "sayi" | "kurus";

interface KolonTanimi {
  readonly ad: string;
  readonly tur: KolonTuru;
}

const metin = (ad: string): KolonTanimi => ({ ad, tur: "metin" });
const sayi = (ad: string): KolonTanimi => ({ ad, tur: "sayi" });
const kurus = (ad: string): KolonTanimi => ({ ad, tur: "kurus" });

/** CSV columns. Account names and symbols are included for readability. */
const CSV_KOLONLARI: Record<DisaTablo, readonly KolonTanimi[]> = {
  islemler: [
    metin("id"),
    metin("hesap_id"),
    metin("hesap_adi"),
    metin("tarih"),
    metin("tip"),
    metin("kategori"),
    kurus("tutar"),
    metin("odeme_yontemi"),
    metin("tekrar_gunu"),
    metin("not_metni"),
    metin("created_at"),
  ],
  bakiye_snapshotlari: [
    metin("id"),
    metin("hesap_id"),
    metin("hesap_adi"),
    metin("tarih"),
    sayi("miktar"),
    metin("birim"),
    kurus("tl_karsiligi"),
    sayi("kur"),
    metin("kur_kaynagi"),
    sayi("gram_altin_fiyati"),
    metin("created_at"),
  ],
  hesaplar: [
    metin("id"),
    metin("ad"),
    metin("tip"),
    metin("grup"),
    metin("para_birimi"),
    metin("kurum_anahtari"),
    metin("acilis_tarihi"),
    kurus("acilis_bakiyesi"),
    metin("net_degere_dahil"),
    metin("negatif_bakiye_izinli"),
    metin("fiziksel_mi"),
    metin("aktif"),
    metin("ikon"),
    metin("renk"),
    metin("not_metni"),
    metin("created_at"),
  ],
  yatirim_islemleri: [
    metin("id"),
    metin("hesap_id"),
    metin("hesap_adi"),
    metin("enstruman_id"),
    metin("sembol"),
    metin("tarih"),
    metin("tip"),
    sayi("miktar_delta"),
    kurus("nakit_delta"),
    sayi("birim_fiyat"),
    kurus("komisyon"),
    sayi("oran"),
    metin("durum"),
    metin("not_metni"),
    metin("created_at"),
  ],
  kredi_karti_detay: [
    metin("hesap_id"),
    metin("hesap_adi"),
    sayi("kesim_gunu"),
    sayi("son_odeme_gunu"),
    kurus("limit_kurus"),
    sayi("asgari_oran"),
    metin("son_kullanma"),
  ],
};

/* Money */

const TAMSAYI = /^-?\d+$/;

/** Kuruş text to TL text: `"-5406600"` → `"-54066.00"`. Works on text only, without arithmetic. */
export function kurusuTlMetnine(kurusMetni: string): string | null {
  if (!TAMSAYI.test(kurusMetni)) return null;
  const negatif = kurusMetni.startsWith("-");
  const rakamlar = (negatif ? kurusMetni.slice(1) : kurusMetni).padStart(3, "0");
  const tl = `${rakamlar.slice(0, -2).replace(/^0+(?=\d)/, "")}.${rakamlar.slice(-2)}`;
  return negatif && tl !== "0.00" ? `-${tl}` : tl;
}

const kurusTabani = (ad: string): string => ad.replace(/_kurus$/, "");

/* CSV */

/**
 * Prevents CSV injection: cells starting with `=`, `+`, `-`, `@`, a tab or a carriage return
 * could run as formulas.
 */
const FORMUL_BASI = /^[=+\-@\t\r]/;

const formuluEtkisizlestir = (deger: string): string =>
  FORMUL_BASI.test(deger) ? `'${deger}` : deger;

const kacisla = (hucre: string): string =>
  /[",\r\n]/.test(hucre) ? `"${hucre.replace(/"/g, '""')}"` : hucre;

function hucreler(kolon: KolonTanimi, deger: HucreDegeri | undefined): string[] {
  if (deger === null || deger === undefined) return kolon.tur === "kurus" ? ["", ""] : [""];

  const ham = String(deger);
  if (kolon.tur === "sayi") return [ham];
  if (kolon.tur === "metin") return [formuluEtkisizlestir(ham)];

  const tl = kurusuTlMetnine(ham);
  return tl === null ? [formuluEtkisizlestir(ham), ""] : [ham, tl];
}

function baslik(kolonlar: readonly KolonTanimi[]): string[] {
  return kolonlar.flatMap((k) =>
    k.tur === "kurus" ? [`${kurusTabani(k.ad)}_kurus`, `${kurusTabani(k.ad)}_tl`] : [k.ad],
  );
}

function zenginlestir(tablo: DisaTablo, veri: DisaAktarimVerisi): DisaSatir[] {
  const hesapAdlari = new Map(veri.hesaplar.map((h) => [String(h.id), h.ad ?? null]));
  const semboller = new Map(veri.enstrumanlar.map((e) => [String(e.id), e.sembol ?? null]));

  return veri[tablo].map((satir) => ({
    ...satir,
    hesap_adi: hesapAdlari.get(String(satir.hesap_id)) ?? null,
    sembol: semboller.get(String(satir.enstruman_id)) ?? null,
  }));
}

const SATIR_SONU = "\r\n";

/** CSV of one table, separated by commas (RFC 4180). */
export function csvOlustur(tablo: DisaTablo, veri: DisaAktarimVerisi): string {
  const kolonlar = CSV_KOLONLARI[tablo];
  const satirlar = zenginlestir(tablo, veri).map((satir) =>
    kolonlar
      .flatMap((k) => hucreler(k, satir[k.ad]))
      .map(kacisla)
      .join(","),
  );
  return `﻿${[baslik(kolonlar).join(","), ...satirlar].join(SATIR_SONU)}${SATIR_SONU}`;
}

/* JSON */

const PARA_KOLONLARI = Object.fromEntries(
  Object.entries(CSV_KOLONLARI).map(([tablo, kolonlar]) => [
    tablo,
    kolonlar.filter((k) => k.tur === "kurus").map((k) => k.ad),
  ]),
);

const JSON_BICIMI = "finance.mertcanbakir.com/disa-aktarim";
const JSON_SURUMU = 1;

export interface JsonUstBilgisi {
  kullaniciAdi: string;
  ad: string | null;
  olusturuldu: Date;
}

/** JSON of all tables. The column names match the schema. */
export function jsonOlustur(veri: DisaAktarimVerisi, ust: JsonUstBilgisi): string {
  return JSON.stringify(
    {
      bicim: JSON_BICIMI,
      surum: JSON_SURUMU,
      olusturuldu: ust.olusturuldu.toISOString(),
      kullanici: { kullanici_adi: ust.kullaniciAdi, ad: ust.ad },
      birimler: {
        kurus:
          'para_kolonlari\'ndaki alanlar tamsayı KURUŞ, metin olarak: "123456" = 1.234,56 TL. Negatif değer çıkış demek.',
        ondalik: 'Diğer sayısal alanlar metin; ondalık ayırıcı nokta ("12.50000000").',
        tarih: "tarih alanları YYYY-MM-DD; created_at ISO 8601, saat dilimi ofsetiyle.",
      },
      para_kolonlari: PARA_KOLONLARI,
      tablolar: veri,
    },
    null,
    2,
  );
}
