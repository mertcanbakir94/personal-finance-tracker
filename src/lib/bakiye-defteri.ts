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
