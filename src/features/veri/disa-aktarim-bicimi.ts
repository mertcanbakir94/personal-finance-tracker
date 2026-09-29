import type { DisaTablo } from "./tipler";

/**
 * Dışa aktarım BİÇİMİ — okunan satırları JSON ve CSV metnine çevirir.
 *
 * Saf modül: ağ yok, oturum yok, `server-only` yok. Okuma `disa-aktarim.ts`te,
 * HTTP `app/api/disa-aktar/route.ts`te. Ayrı tutuldu çünkü asıl risk burada —
 * para kolonunun birimi, CSV kaçışı, formül enjeksiyonu — ve bunlar veritabanı
 * olmadan sınanabilmeli.
 *
 * 🔴 PARA BELİRSİZ OLAMAZ. `bigint` kuruş kolonları sunucudan `::text` ile
 * metin olarak geliyor (float'a hiç girmiyor) ve öyle çıkıyor:
 *   - JSON: kolon adı şemadakiyle aynı, değer tamsayı KURUŞ metni ("45000").
 *     Hangi kolonların kuruş olduğu dosyanın içinde yazılı (`para_kolonlari`).
 *   - CSV: her para kolonu İKİ sütun — `tutar_kurus` (tamsayı) ve `tutar_tl`
 *     (ondalık ayırıcı NOKTA, "450.00"). Birimi başlık söylüyor; hangi dilde
 *     açılırsa açılsın `_kurus` sütunu yanlış okunamıyor.
 * Ondalıklı kolonlar (`miktar`, `kur`, `birim_fiyat` …) Postgres'in kendi
 * metniyle geliyor — ondalık ayırıcı nokta, hane kaybı yok.
 */

export type HucreDegeri = string | number | boolean | null;
export type DisaSatir = Readonly<Record<string, HucreDegeri>>;

/** Okuma katmanının teslim ettiği tablo kümesi. İstenmeyen tablo boş gelir. */
export interface DisaAktarimVerisi {
  hesaplar: readonly DisaSatir[];
  islemler: readonly DisaSatir[];
  bakiye_snapshotlari: readonly DisaSatir[];
  yatirim_islemleri: readonly DisaSatir[];
  kredi_karti_detay: readonly DisaSatir[];
  /** Referans: yatırım işlemlerindeki `enstruman_id`lerin sembolü ve adı. */
  enstrumanlar: readonly DisaSatir[];
}

/**
 * Kolon türü CSV'de iki şeye karar veriyor:
 *   - `kurus` → iki sütun (kuruş + TL).
 *   - `metin` → formül enjeksiyonuna karşı korunuyor; `sayi` KORUNMUYOR —
 *     `-5406600` gibi bir tutarın başına tırnak koymak sayıyı metne çevirir.
 */
type KolonTuru = "metin" | "sayi" | "kurus";

interface KolonTanimi {
  readonly ad: string;
  readonly tur: KolonTuru;
}

const metin = (ad: string): KolonTanimi => ({ ad, tur: "metin" });
const sayi = (ad: string): KolonTanimi => ({ ad, tur: "sayi" });
const kurus = (ad: string): KolonTanimi => ({ ad, tur: "kurus" });

/**
 * CSV kolonları. `hesap_adi` ve `sembol` tabloda yok — CSV'yi bir tabloda
 * okuyan kişi kimlik (uuid) değil ad görmek istiyor; JSON'da ise başvuru
 * tabloları (`hesaplar`, `enstrumanlar`) zaten yanında.
 */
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

/* ── Para ───────────────────────────────────────────────────────────────── */

const TAMSAYI = /^-?\d+$/;

/**
 * Kuruş metni → TL metni: `"-5406600"` → `"-54066.00"`, `"5"` → `"0.05"`.
 *
 * 🔴 ARİTMETİK YOK, yalnızca metin (AGENTS §1: para aritmetiği `lib/para.ts`
 * dışında yapılmaz). Rakamlar sola sıfırla dolduruluyor ve son iki hanenin
 * önüne nokta konuyor — float'a da `BigInt`e de girmeden.
 *
 * Tamsayı olmayan girdi `null`: tahminle bir TL değeri üretmektense boş hücre.
 */
export function kurusuTlMetnine(kurusMetni: string): string | null {
  if (!TAMSAYI.test(kurusMetni)) return null;
  const negatif = kurusMetni.startsWith("-");
  const rakamlar = (negatif ? kurusMetni.slice(1) : kurusMetni).padStart(3, "0");
  const tl = `${rakamlar.slice(0, -2).replace(/^0+(?=\d)/, "")}.${rakamlar.slice(-2)}`;
  return negatif && tl !== "0.00" ? `-${tl}` : tl;
}

/** Kuruş kolonunun CSV'deki taban adı: `limit_kurus` → `limit`. */
const kurusTabani = (ad: string): string => ad.replace(/_kurus$/, "");

/* ── CSV ────────────────────────────────────────────────────────────────── */

/**
 * Formül enjeksiyonu (CSV injection): `=`, `+`, `-`, `@`, sekme ya da satır
 * başıyla başlayan hücreyi Excel/Sheets FORMÜL olarak çalıştırıyor. Not alanına
 * `=HYPERLINK(...)` yazılmış bir kayıt, dosyayı açan kişinin makinesinde iş
 * görür. OWASP'ın önerisi: başa tek tırnak — hücre metin olarak okunur.
 *
 * ⚠️ Yalnızca METİN kolonlarına. Sayı kolonlarında `-` işaret; tırnak konursa
 * `-5406600` bir sayı olmaktan çıkar ve tabloda toplanamaz.
 */
const FORMUL_BASI = /^[=+\-@\t\r]/;

const formuluEtkisizlestir = (deger: string): string =>
  FORMUL_BASI.test(deger) ? `'${deger}` : deger;

/** RFC 4180: virgül, tırnak ya da satır sonu taşıyan hücre tırnağa alınır. */
const kacisla = (hucre: string): string =>
  /[",\r\n]/.test(hucre) ? `"${hucre.replace(/"/g, '""')}"` : hucre;

/** Bir kolonun hücre(ler)i — kuruş kolonu iki hücre üretir. */
function hucreler(kolon: KolonTanimi, deger: HucreDegeri | undefined): string[] {
  if (deger === null || deger === undefined) return kolon.tur === "kurus" ? ["", ""] : [""];

  const ham = String(deger);
  if (kolon.tur === "sayi") return [ham];
  if (kolon.tur === "metin") return [formuluEtkisizlestir(ham)];

  const tl = kurusuTlMetnine(ham);
  /* Tamsayı değilse (olmamalı) metin gibi korunarak yazılır, TL boş kalır. */
  return tl === null ? [formuluEtkisizlestir(ham), ""] : [ham, tl];
}

/** Başlık satırı — kuruş kolonu `_kurus` ve `_tl` olarak ikiye ayrılıyor. */
function baslik(kolonlar: readonly KolonTanimi[]): string[] {
  return kolonlar.flatMap((k) =>
    k.tur === "kurus" ? [`${kurusTabani(k.ad)}_kurus`, `${kurusTabani(k.ad)}_tl`] : [k.ad],
  );
}

/** CSV'de okunaklılık için ad sütunları: hesap adı ve enstrüman sembolü. */
function zenginlestir(tablo: DisaTablo, veri: DisaAktarimVerisi): DisaSatir[] {
  const hesapAdlari = new Map(veri.hesaplar.map((h) => [String(h.id), h.ad ?? null]));
  const semboller = new Map(veri.enstrumanlar.map((e) => [String(e.id), e.sembol ?? null]));

  return veri[tablo].map((satir) => ({
    ...satir,
    hesap_adi: hesapAdlari.get(String(satir.hesap_id)) ?? null,
    sembol: semboller.get(String(satir.enstruman_id)) ?? null,
  }));
}

/** CSV satır sonu — RFC 4180 CRLF istiyor; Excel de onu bekliyor. */
const SATIR_SONU = "\r\n";

/**
 * Bir tablonun CSV'si.
 *
 * Ayırıcı VİRGÜL (RFC 4180): dosya başka bir araca taşınmak için var ve
 * içe aktarıcıların ortak dili bu. Türkçe Excel'in çift tıkta `;` beklemesi
 * bilinen bir ödün — Veri › Metinden ile açılır; Numbers, Sheets ve
 * LibreOffice virgülü kendiliğinden tanıyor.
 *
 * Başta UTF-8 BOM var: yoksa Excel dosyayı Windows-1254 sanıyor ve "Kira ödemesi"
 * "Kira Ã¶demesi" olarak açılıyor.
 */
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

/* ── JSON ───────────────────────────────────────────────────────────────── */

/** JSON'da her tablonun kuruş kolonları — dosyanın kendi birim sözlüğü. */
const PARA_KOLONLARI = Object.fromEntries(
  Object.entries(CSV_KOLONLARI).map(([tablo, kolonlar]) => [
    tablo,
    kolonlar.filter((k) => k.tur === "kurus").map((k) => k.ad),
  ]),
);

/** Dosyanın kendini tanıttığı ad — ileride içe aktarım bunu arayacak. */
const JSON_BICIMI = "finance.mertcanbakir.com/disa-aktarim";
const JSON_SURUMU = 1;

export interface JsonUstBilgisi {
  kullaniciAdi: string;
  ad: string | null;
  olusturuldu: Date;
}

/**
 * Tüm verinin JSON'u — tek dosya, bütün tablolar.
 *
 * Kolon adları şemadakiyle BİREBİR aynı: bu dosya bir yedek ve ileride içe
 * aktarım aynı şemaya geri yazacak. Okunaklılık eklemeleri (hesap adı, sembol)
 * CSV'de; burada başvuru tabloları zaten yanında duruyor.
 */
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
