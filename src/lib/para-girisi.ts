import { type BirimFiyat, type Kurus, kurusaCevir } from "./para";

/**
 * Para GİRİŞİ biçimlendirmesi — **ne yazarsan o** (WYSIWYG), ondalık isteğe bağlı.
 *
 * 🔴 ÖRTÜK ONDALIK DENENDİ VE GERİ ALINDI (10 Ağu 2026).
 *
 * Bir ara yazar kasa modeli vardı: son iki hane otomatik kuruş sayılıyordu,
 * `123` → `1,23`. Kullanıcı istedi, denedik, ters geldi. Sebebi net:
 *
 *   - Bu uygulamadaki tutarların çoğu **yuvarlak** (kira 25.000, maaş 45.000,
 *     limit 15.000). Yazar kasa modelinde 25.000 ₺ girmek `2500000` yazmak
 *     demekti — her seferinde iki fazla tuş.
 *   - Daha kötüsü hata yönü: `25000` yazan kullanıcı **250,00** elde ediyordu.
 *     100 kat eksik. Net servet, K/Z ve geçmiş eğrinin hepsi bundan bozulur.
 *     Eksik kuruş ile 100 kat sapma aynı ağırlıkta riskler değil.
 *
 * Yazar kasa deseni POS'ta doğru çalışıyor çünkü orada operatör eğitimli ve her
 * tutarda kuruş var. Tüketici finans formu o değil.
 *
 * ŞİMDİKİ KURALLAR:
 *   1. Kullanıcı ne yazarsa o. `25000` → `25.000`, `123` → `123`.
 *   2. Binlik ayırıcı **yazarken** eklenir — büyüklük okunmadan görülsün
 *      (`25.000` ile `250.000` arasındaki fark basamak saymadan belli olsun).
 *   3. Ondalık **zorlanmaz**. Kullanıcı virgüle basmadıysa alan `25.000` kalır.
 *      Yazarken `,00` eklemek imleci ve gözü zıplatıyordu.
 *   4. Odak çıkışında ondalık **tamamlanır** (`paraTamamla`): `25.000` →
 *      `25.000,00`. Kaydedilen değer böylece belirsiz kalmıyor.
 *   5. Ondalık ayırıcı olarak `,` ve `.` **ikisi de** kabul edilir; tuş
 *      seviyesinde `,`ye çevrilir (aşağıdaki nota bakınız).
 *
 * 🔴 AYIRICILAR TÜRKÇE: binlik `.`, ondalık `,` → `999.999.999,99`.
 * Kullanıcının verdiği örnek (`₺999,999,999.99`) US ayırıcılarıyla yazılmıştı;
 * basamak yapısı ve 2 ondalık sınırı ondan alındı, ayırıcılar `bicimle.ts › tl()`
 * ile hizalandı — input başka dilde, gösterim başka dilde olmasın.
 *
 * ⚠️ `.` DEĞER SEVİYESİNDE binlik sayılıp atılır; **tuş seviyesinde** `,`ye
 * çevrilir (`ParaGirdi › onKeyDown`). Bu ikilik kasıtlı: yapıştırılan
 * `1.234,56`da `.` binliktir, masaüstü numpad'inde basılan `.` ise ondalıktır.
 * Tek katmanda çözülse `1.234` girdisi hem "bin iki yüz otuz dört" hem "1,23"
 * okunabilir kalırdı — belirsiz bir tutar, yanlış tutardan da kötü.
 */

/** Binlik ayırıcı — Türkçe. */
const BINLIK = ".";

/** Ondalık ayırıcı — Türkçe. */
const ONDALIK = ",";

/** `999.999.999` — kullanıcı kararı 10 Ağu 2026. */
export const MAKS_TAMSAYI_BASAMAK = 9;

/** Para alanlarının ondalık hanesi: kuruş. */
export const VARSAYILAN_ONDALIK = 2;

/**
 * Kur alanının ondalık hanesi.
 *
 * ⚠️ 2 OLAMAZ. Kur da bir fiyat ama 47,7123 → 47,71'e kırpılırsa değerlemenin
 * tamamı kayar; şema 8 hane taşıyor (`kurlar.kur numeric(20,8)`). 4 hane,
 * okunabilirlikle hassasiyet arasındaki denge.
 */
export const KUR_ONDALIK = 4;

/**
 * Fon pay değeri ondalığı.
 *
 * 🔴 TEFAS NAV'ları 6 hane taşıyor. 2'ye kırpılınca hata birim başına değil
 * ADET ÇARPANIYLA büyüyor — AFA fonunda 0,38 puanlık K/Z sapması ölçüldü
 * (12 Ağu 2026, `lib/para.ts › BirimFiyat`).
 */
export const FON_ONDALIK = 6;

/** "1234567" → "1.234.567" */
function grupla(tamsayi: string): string {
  return tamsayi.replace(/\B(?=(\d{3})+(?!\d))/g, BINLIK);
}

/**
 * Yazarken uygulanan biçim: binlik ayırıcı eklenir, ondalık **olduğu gibi**
 * bırakılır. Virgül yazılmadıysa eklenmez.
 *
 * Sonda tek başına duran virgül korunur (`"25.000,"`): kullanıcı kuruş yazmaya
 * başlamıştır, virgülü altından çekmek tuşu yutmak olur.
 */
export function paraBicimle(ham: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  const temiz = ham.replace(/\./g, "").replace(/[^\d,]/g, "");
  const virgulVar = temiz.includes(ONDALIK);
  const [tamsayiHam = "", ...kalan] = temiz.split(ONDALIK);

  /* Baştaki sıfırlar atılıyor ama tek "0" korunuyor: "0,50" yazılabilsin. */
  const tamsayi = tamsayiHam.replace(/^0+(?=\d)/, "").slice(0, MAKS_TAMSAYI_BASAMAK);

  if (!virgulVar) return grupla(tamsayi);
  /* `kalan`ın tamamı birleştiriliyor: ikinci bir virgül sessizce yok sayılıyor. */
  return `${grupla(tamsayi)}${ONDALIK}${kalan.join("").slice(0, ondalik)}`;
}

/**
 * Kuruş alanının kuralı: yalnızca rakam, en fazla `ondalik` hane.
 *
 * Kuruş ayrı bir input'ta yaşıyor (kullanıcı kararı 10 Ağu 2026) ve orada
 * binlik ayırıcı, virgül ya da para işareti yok — sadece iki hane. Bu yüzden
 * `paraBicimle` değil bu fonksiyon kullanılıyor.
 *
 * ⚠️ Tek hane POZİSYONEL okunur: `7` → `70` kuruş, `07` değil. Alan görsel
 * olarak virgülden SONRA duruyor, yani ondalık basamak; `,7` = 70 kuruş.
 * Tamamlama `paraTamamla`da sağa doldurmayla yapılıyor, aynı kural.
 */
export function kesirBicimle(ham: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  return ham.replace(/\D/g, "").slice(0, ondalik);
}

/** İmleçten önceki anlamlı karakter sayısı — binlik noktaları sayılmaz. */
function anlamliSay(parca: string): number {
  return (parca.match(/[\d,]/g) ?? []).length;
}

export interface ParaGirisi {
  metin: string;
  imlec: number;
}

/**
 * Biçimlendir **ve imleci koru**.
 *
 * 🔴 İmleç korunmazsa her tuş vuruşunda sona sıçrıyor ve ortadan düzeltme
 * imkânsızlaşıyor. Konum karakter indeksiyle değil **imleçten önceki anlamlı
 * karakter sayısıyla** taşınıyor; binlik noktaları eklenip kaldırıldıkça indeks
 * kayıyor, anlamlı karakter sayısı kaymıyor.
 */
export function paraGirisiniIsle(
  ham: string,
  imlec: number,
  ondalik: number = VARSAYILAN_ONDALIK,
): ParaGirisi {
  const metin = paraBicimle(ham, ondalik);
  const hedef = anlamliSay(ham.slice(0, imlec));

  let yeniImlec = 0;
  let sayac = 0;
  while (yeniImlec < metin.length && sayac < hedef) {
    if (/[\d,]/.test(metin.charAt(yeniImlec))) sayac++;
    yeniImlec++;
  }
  return { metin, imlec: yeniImlec };
}

/**
 * Odak çıkışında ondalığı tamamlar — `"25.000"` → `"25.000,00"`.
 *
 * Neden yazarken değil çıkışta: yazarken `,00` eklemek hem imleci hem gözü
 * zıplatıyor, üstelik kullanıcı kuruş yazmak isterse eklenen sıfırları silmek
 * zorunda kalıyor. Çıkışta tamamlamak ise kaydedilecek değeri belirsiz
 * bırakmıyor: `450` mi 450 lira mı 4,50 mi sorusu ekranda cevaplanıyor.
 *
 * Boş alan boş kalır — `0,00` YAZILMAZ. Dokunulmamış alanla "sıfır lira" aynı
 * şey değil (`bakiye-guncelle` akışında dokunulmayan hesap atlanmak zorunda).
 */
export function paraTamamla(metin: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  const temiz = metin.trim();
  if (temiz === "" || temiz === ONDALIK) return "";

  const [tamsayi = "", kesirHam = ""] = temiz.split(ONDALIK);
  /* Tamsayı kısmı boşsa kullanıcı ",5" yazmış olabilir → "0,50" */
  const tam = tamsayi === "" ? "0" : tamsayi;
  return `${tam}${ONDALIK}${kesirHam.padEnd(ondalik, "0").slice(0, ondalik)}`;
}

/**
 * Biçimli metni kuruşa çevirir.
 *
 * ⚠️ Boş ya da çözülemeyen giriş `null` döner, **0 dönmez**: boş bir alanla
 * "sıfır lira" aynı şey değil — biri "girilmedi", diğeri bir tutar.
 */
export function paraKurusa(metin: string): Kurus | null {
  const t = metin.trim();
  if (t === "" || t === ONDALIK) return null;
  try {
    return kurusaCevir(t);
  } catch {
    return null;
  }
}

/**
 * Biçimli metni MİKRO-LİRAYA çevirir (`para.ts › BirimFiyat`).
 *
 * 🔴 `paraKurusa` + ölçekleme DEĞİL: o `Number` üzerinden geçiyor ve 6 ondalıklı
 * bir fon fiyatını daha kuruşa inerken kaybediyor. Burada ayrıştırma tamamen
 * metin üzerinde, `BigInt`e doğrudan giriyor — float hiç devreye girmiyor.
 *
 * Boş giriş `null`, 0 DEĞİL: boş alanla "sıfır lira" aynı şey değil.
 */
export function paraMikroya(metin: string): BirimFiyat | null {
  const t = metin.trim().replace(/\s/g, "").replace(/\./g, "");
  if (t === "" || t === ONDALIK) return null;

  const [tamHam = "", kesirHam = ""] = t.split(ONDALIK);
  const tam = tamHam === "" ? "0" : tamHam;
  if (!/^\d+$/.test(tam)) return null;
  if (kesirHam !== "" && !/^\d+$/.test(kesirHam)) return null;

  /* 6 haneden fazlası yazılamıyor (maske kırpıyor); yine de savunmacı slice. */
  const kesir = kesirHam.padEnd(FON_ONDALIK, "0").slice(0, FON_ONDALIK);
  return BigInt(tam) * 1_000_000n + BigInt(kesir);
}
