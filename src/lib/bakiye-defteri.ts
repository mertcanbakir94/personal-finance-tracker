import type { Kurus } from "./para";
import { gunEkle } from "./takvim";

/**
 * Bakiye defteri — `bakiye_snapshotlari` serisinin TEK kuralı.
 *
 * 🔴 NEDEN VAR (29 Eyl 2026, kullanıcı bildirdi). Kural üç ayrı dosyada üç
 * ayrı biçimde yaşıyordu ve biri yanlıştı. `islemKaydet` bir hareketi yalnızca
 * KENDİ gününe yazıyor, sonraki snapshot'lara dokunmuyordu ("sonraki kayıt
 * kullanıcının beyanıdır" gerekçesiyle). Sonuç:
 *
 *   kart bugün açıldı → 29 Eyl snapshot'ı: 0
 *   25 Eyl tarihli 54.066 ₺ market harcaması → 25 Eyl: −54.066
 *   ekran "en son" snapshot'ı okuyor → bakiye 0, fark 0 − (−54.066) = ▲ +54.066
 *
 * Harcama borcu artırmak yerine hesaba para girmiş gibi görünüyordu. Aynı kural
 * sıra dışı girilen iki işlemden birini de yutuyordu: bugünkü gider önce,
 * dünkü sonra girilince dünkü hiçbir zaman güncel bakiyeye ulaşmıyordu.
 * Açılıştaki 0 bir beyan değildi (kart formu borç sormuyor), işlemin yazdığı
 * snapshot hiç değildi.
 *
 * 🔴 YENİ KURAL: HER HAREKET, KENDİ GÜNÜNDEN İTİBAREN SERİYİ KAYDIRIR.
 *
 *   o günün noktası   = o güne kadarki bakiye + etki   (yoksa açılır)
 *   sonraki noktalar  = kendi değeri + etki
 *
 * Kullanıcının zihnindeki model bu: "harcama ekledim → bakiye düştü", tarih ne
 * olursa olsun. Mutabakat da aynı kaydırmanın özel hâli: o günün bakiyesini
 * beyan edilen değere çeken fark, sonraki noktalara da uygulanıyor.
 *
 * ⚠️ Bedeli: mutabakattan ÖNCEYE tarihli, sonradan hatırlanan bir gider o
 * beyanı da kaydırır. Beyan o gideri zaten içeriyorsa bakiye bir kez daha
 * güncellenmeli. Tersinin (girilen kaydın bakiyeye hiç ulaşmaması) yanında bu
 * görünür ve kullanıcının düzeltebileceği bir durum.
 *
 * Saf modül: veritabanına dokunmuyor, istemcide de sunucuda da çalışıyor.
 */

export interface BakiyeNoktasi {
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  kurus: Kurus;
}

/** Gelir bakiyeyi artırır; gider azaltır. Kartta bakiye borç olduğu için eksi = borç arttı. */
export const islemEtkisi = (tip: "gelir" | "gider", tutar: Kurus): Kurus =>
  tip === "gelir" ? tutar : -tutar;

/**
 * `gun` günündeki bakiye: o güne kadarki son nokta.
 *
 * Hiç nokta yoksa AÇILIŞ. Açılış "kayıtlı ilk hareketten önceki bakiye"
 * olarak okunuyor, açılış tarihine bakılmıyor: kart bugün açılıp dünkü
 * harcama girildiğinde dünün bakiyesi 0 − harcama olmalı, "hesap yoktu" değil.
 *
 * ISO gün sabit genişlikte — sözlüksel kıyas kronolojik (projedeki genel kural).
 */
export function bakiyeAsOf(noktalar: readonly BakiyeNoktasi[], acilis: Kurus, gun: string): Kurus {
  let sonuc = acilis;
  for (const n of noktalar) {
    if (n.tarih > gun) break;
    sonuc = n.kurus;
  }
  return sonuc;
}

/**
 * `tarih` gününe `etki` kadar bir hareket işlendiğinde YAZILMASI GEREKEN
 * noktalar — değişmeyenler dönmüyor.
 *
 * O günün noktası `etki` sıfır olsa da dönüyor: mutabakatta aynı değeri
 * yeniden beyan etmek "bugün kontrol ettim" demek ve son güncelleme tarihi
 * ilerlemeli.
 *
 * @param noktalar hesabın TÜM noktaları, kronolojik
 */
export function hareketiIsle(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  tarih: string,
  etki: Kurus,
): BakiyeNoktasi[] {
  const gunun = { tarih, kurus: bakiyeAsOf(noktalar, acilis, tarih) + etki };
  if (etki === 0n) return [gunun];

  return [
    gunun,
    ...noktalar
      .filter((n) => n.tarih > tarih)
      .map((n) => ({ tarih: n.tarih, kurus: n.kurus + etki })),
  ];
}

/**
 * Mutabakat: `tarih` günündeki bakiyeyi `deger`e çeker; sonraki noktalar aynı
 * farkla kayar. Sonrası olmayan olağan durumda (bugüne yazılan beyan) yalnızca
 * o günün noktası döner.
 */
export const bakiyeyiSabitle = (
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  tarih: string,
  deger: Kurus,
): BakiyeNoktasi[] =>
  hareketiIsle(noktalar, acilis, tarih, deger - bakiyeAsOf(noktalar, acilis, tarih));

/** "Aylık değişim" penceresi — Özet ve hesap detayı aynı pencereyi kullanıyor. */
export const DEGISIM_PENCERESI_GUN = 30;

/**
 * Son `gunSayisi` günün değişimi: bugünkü bakiye − pencere başındaki bakiye.
 *
 * 🔴 SON İKİ NOKTANIN FARKI DEĞİL. Eski hâl öyleydi ve ekran metni ("Delta son
 * 30 günün değişimi") yalan söylüyordu; üstelik geriye tarihli bir hareket
 * araya yeni bir nokta sokunca fark anlamsız bir aralığı ölçüyordu. Pencere
 * başı açılıştan önceyse açılış bakiyesi kıyas noktası: yeni açılan hesabın
 * kendi açılışı "artış" diye okunmuyor.
 *
 * `bugun` son noktadan önceyse (eski veride ileri tarihli satır) güncel
 * bakiye o son nokta — ekranda gösterilen rakamla aynı.
 */
export function donemFarki(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  bugun: string,
  gunSayisi = DEGISIM_PENCERESI_GUN,
): Kurus {
  const guncel = noktalar.at(-1)?.kurus ?? acilis;
  return guncel - bakiyeAsOf(noktalar, acilis, gunEkle(bugun, -gunSayisi));
}

/**
 * Sparkline değerleri, kuruş — son `adet` nokta.
 *
 * İlk nokta açılıştan farklıysa (kayıtlı ilk hareket geriye tarihliyse) seri
 * açılışla başlıyor: yoksa kartın tek harcaması düz bir çizgi olarak
 * görünürdü, düşüş kaybolurdu.
 */
export function sonNoktalar(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  adet: number,
): Kurus[] {
  const degerler = noktalar.map((n) => n.kurus);
  const tum = degerler[0] === acilis ? degerler : [acilis, ...degerler];
  return tum.slice(-adet);
}

/**
 * Seyrek noktalar → `bas`tan `bitis`e HER GÜN bir nokta, o günün bakiyesiyle
 * (`bakiyeAsOf` ile aynı kural: ilk noktadan önce açılış).
 *
 * 🔴 NEDEN (29 Eyl 2026, grafik testi). Grafiğin X ekseni kategorik: her nokta
 * eşit aralıkla çiziliyor. 20 Tem, 10 Eyl, 28 Eyl'deki üç kayıt ekranda eşit
 * boşluklu duruyor, 52 günlük sessizlikle 18 günlük aralık aynı eni kaplıyordu.
 * Günlük doldurunca eksen zamanla orantılı; kayıt olmayan gün de gerçekten bir
 * önceki kaydın bakiyesinde duruyor — ara noktaları düz çizgiyle birleştirmek
 * olmamış bir kademeli değişim çizerdi.
 */
export function gunlukNoktalar(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  bas: string,
  bitis: string,
): BakiyeNoktasi[] {
  const sonuc: BakiyeNoktasi[] = [];
  let i = 0;
  let deger = acilis;
  for (let gun = bas; gun <= bitis; gun = gunEkle(gun, 1)) {
    for (let n = noktalar[i]; n !== undefined && n.tarih <= gun; n = noktalar[i]) {
      deger = n.kurus;
      i += 1;
    }
    sonuc.push({ tarih: gun, kurus: deger });
  }
  return sonuc;
}

/**
 * Açılışı BEYAN EDİLMEMİŞ hesapta bu bakiye beyanı açılışın kendisi mi?
 *
 * 🔴 NEDEN (29 Eyl 2026, kart testi). Kredi kartı formu mevcut borcu sormuyor,
 * kartı 0 ile açıyor (`features/hesaplar/actions.ts › krediKartiOlustur`).
 * Kullanıcı borcunu hemen "Bakiye güncelle" ile girince 0 → −54.066 bir
 * HAREKET gibi işleniyordu: kart "son 30 günde ▼ −54.066", net servet
 * "▼ −74.269" gösteriyor, grafik bugün bir çöküş çiziyordu. Uygulama o borcun
 * ne zaman oluştuğunu bilmiyor; o 0'ı kullanıcı söylemedi, form yazdı.
 *
 * Koşullar — hepsi birden:
 *   · hiç işlem yok
 *   · tek kayıt açılış gününde ve açılış değerinde (başka bir günde beyan
 *     yapıldıysa o gün bir nokta yazıldı, açılış artık beyan edilmiş)
 *   · açılış hâlâ formun yazdığı 0 ya da beyan açılış GÜNÜNDE (aynı gün düzeltme)
 *
 * ⚠️ Son koşul şart: yalnız bakiye güncelleyerek kart tutan kullanıcının
 * ertesi ayki beyanı açılışı yeniden yazsaydı her ay geçmiş silinirdi.
 */
export function ilkBeyanMi(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  acilisTarihi: string,
  bugun: string,
  islemVar: boolean,
): boolean {
  if (islemVar) return false;
  if (!noktalar.every((n) => n.tarih === acilisTarihi && n.kurus === acilis)) return false;
  return acilis === 0n || bugun === acilisTarihi;
}

/**
 * İlk beyanın yazılacak noktaları: mevcut her gün ve `bugun`, hepsi `beyan`.
 * Tarihler tekil — aynı istekte bir satırı iki kez upsert etmek Postgres'te
 * hata (`ON CONFLICT DO UPDATE ... cannot affect row a second time`).
 */
export function acilisBeyani(
  noktalar: readonly BakiyeNoktasi[],
  bugun: string,
  beyan: Kurus,
): BakiyeNoktasi[] {
  const tarihler = new Set([...noktalar.map((n) => n.tarih), bugun]);
  return [...tarihler].sort().map((tarih) => ({ tarih, kurus: beyan }));
}
