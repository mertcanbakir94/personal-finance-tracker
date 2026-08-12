/**
 * Türkçe arama normalizasyonu.
 *
 * 🔴 BU DOSYA VERİTABANIYLA SÖZLEŞMELİ.
 *
 * `enstruman_katalogu.arama` kolonu Postgres'te GENERATED:
 *
 *     upper(translate(sembol || ' ' || ad,
 *       'çğıîöşüâûÇĞİIÖŞÜÂÎÛ',
 *       'cgiiosuauCGIIOSUAIU'))
 *
 * Buradaki `aramaNormalize()` **birebir aynı** katlamayı yapar. İkisi
 * ayrışırsa sorgu sessizce hiçbir şey bulmaz — hata da vermez. Migration'daki
 * eşleme değişirse burası da değişmek zorunda
 * (`20260812100000_enstruman_katalogu.sql`).
 *
 * 🔴 NEDEN `toLocaleUpperCase("tr")` DEĞİL
 *
 * Türkçe yerelde 'i' → 'İ' olur. Postgres'in `upper()`'ı ise 'i' → 'I' yapıyor
 * ve Türkçe'yi bilmiyor. İkisini eşleştirmenin tek güvenilir yolu her iki
 * tarafta da önce harfleri ASCII'ye katlayıp sonra büyütmek: böylece
 * "İŞ BANKASI", "is bankasi" ve "IS BANKASI" aynı dizgeye iniyor.
 */

/** Katlanacak harfler — sıra migration'daki `translate()` ile aynı olmalı. */
const KAYNAK_HARFLER = "çğıîöşüâûÇĞİIÖŞÜÂÎÛ";
const HEDEF_HARFLER = "cgiiosuauCGIIOSUAIU";

const KATLAMA = new Map<string, string>(
  [...KAYNAK_HARFLER].map((harf, i) => [harf, HEDEF_HARFLER[i] ?? harf]),
);

/**
 * Türkçe harfleri ASCII'ye katlar ve büyütür.
 *
 * `"Türkiye Şişe Cam"` → `"TURKIYE SISE CAM"`
 * `"is bankasi"`       → `"IS BANKASI"`
 */
export function aramaNormalize(metin: string): string {
  let sonuc = "";
  for (const harf of metin) sonuc += KATLAMA.get(harf) ?? harf;
  return sonuc.toUpperCase();
}

/**
 * `LIKE` desenindeki joker karakterleri etkisizleştirir.
 *
 * Kullanıcı "%" yazarsa bu "her şeyi getir" anlamına gelen bir joker olurdu;
 * "_" ise tek karakter jokeri. İkisi de kullanıcının aradığı şey değil.
 * Ters bölü ÖNCE kaçırılmalı — sonra kaçırılırsa kendi eklediğimiz kaçışları
 * da bozar.
 */
export function likeKacir(metin: string): string {
  return metin.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

/**
 * Arama kutusundan gelen metni `ilike` desenine çevirir.
 * Boş/yalnızca boşluk girdide `null` döner — çağıran sorgu ATMAMALI.
 */
export function aramaDeseni(ham: string): string | null {
  const kirpilmis = ham.trim();
  if (kirpilmis === "") return null;
  return `%${likeKacir(aramaNormalize(kirpilmis))}%`;
}
