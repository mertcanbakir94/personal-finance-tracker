/**
 * Türkiye'de bireysel müşterisi olan bankalar — üç Ekle akışı bunu paylaşır:
 * cüzdan (vadesiz hesabın kurumu), kredi kartı (kartın bankası) ve vadeli
 * mevduat (mevduatın durduğu banka).
 *
 * Neden tek liste: aynı bankanın adı üç yerde ayrı yazılsaydı "Garanti BBVA",
 * "Garanti" ve "T. Garanti Bankası" birbirinden farklı üç kurum gibi görünür,
 * kurum bazlı toplamlar üçe bölünürdü.
 *
 * Sıra kabaca bireysel müşteri sayısına göre azalan: kritik yolda kararsızlığı
 * azaltmak için en olası seçenek üstte durur.
 *
 * ⚠️ Kapalı liste DEĞİL. "Diğer" seçildiğinde kullanıcı kurumu serbest yazar —
 * katılım bankaları, aracı kurumlar ve yurt dışı hesaplar buradan girer.
 */

export const DIGER_BANKA = "diger";

export interface Banka {
  /** Kalıcı anahtar — görünen ad değişse bile kayıtlar bozulmaz */
  anahtar: string;
  ad: string;
}

export const BANKALAR: readonly Banka[] = [
  { anahtar: "garanti", ad: "Garanti BBVA" },
  { anahtar: "isbank", ad: "İş Bankası" },
  { anahtar: "yapikredi", ad: "Yapı Kredi" },
  { anahtar: "akbank", ad: "Akbank" },
  { anahtar: "ziraat", ad: "Ziraat Bankası" },
  { anahtar: "vakifbank", ad: "VakıfBank" },
  { anahtar: "halkbank", ad: "Halkbank" },
  { anahtar: "qnb", ad: "QNB" },
  { anahtar: "denizbank", ad: "DenizBank" },
  { anahtar: "teb", ad: "TEB" },
  { anahtar: "ing", ad: "ING" },
  { anahtar: "sekerbank", ad: "Şekerbank" },
  { anahtar: "fibabanka", ad: "Fibabanka" },
  { anahtar: "odeabank", ad: "Odeabank" },
  { anahtar: "enpara", ad: "Enpara" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

/**
 * Nakit nerede duruyor — banka listesinin nakit karşılığı.
 * Cüzdan akışının 2. adımı, tür "nakit" seçilince bunu gösterir. Nakit bir
 * kurumda durmaz; "Garanti BBVA" seçtirmek anlamsız olurdu.
 */
export const NAKIT_YERLERI: readonly Banka[] = [
  { anahtar: "yastik_alti", ad: "Yastık altı" },
  { anahtar: "kasa", ad: "Kasa" },
  { anahtar: "cuzdan", ad: "Cüzdan" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

/** Fiziksel altının durduğu yer — yatırım akışının altın detayında sorulur. */
export const ALTIN_YERLERI: readonly Banka[] = [
  { anahtar: "kasa", ad: "Kasa" },
  { anahtar: "yastik_alti", ad: "Yastık altı" },
  { anahtar: "banka_kasasi", ad: "Banka kasası" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

const AD_ILE = new Map(
  [...BANKALAR, ...NAKIT_YERLERI, ...ALTIN_YERLERI].map((b) => [b.anahtar, b.ad]),
);

/**
 * Anahtardan görünen ad. Bilinmeyen anahtar **anahtarın kendisini** döndürür:
 * "Diğer" yolundan serbest yazılmış kurum adları da bu fonksiyondan geçebilsin,
 * çağıran taraf iki ayrı dal tutmak zorunda kalmasın.
 */
export function bankaAdi(anahtar: string): string {
  return AD_ILE.get(anahtar) ?? anahtar;
}

/**
 * Anahtar bilinen listelerden birinde mi — sunucu tarafı doğrulaması
 * (`features/hesaplar/actions.ts`).
 *
 * `bankaAdi()` bu işi yapamaz: bilinmeyen anahtarı bilerek olduğu gibi
 * döndürüyor, yani her girdiyi "geçerli" gösterirdi. İstemci seçim listesinden
 * seçtiriyor ama istemci kontrolü kolaylıktır, kapı değil — Server Action'a
 * elle uydurulmuş bir anahtar da gelebilir.
 */
export const bankaAnahtariGecerli = (anahtar: string): boolean => AD_ILE.has(anahtar);
