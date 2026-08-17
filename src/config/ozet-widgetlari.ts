import type { IkonAdi } from "@/components/ikon";

/**
 * Özet ekranındaki widget'ların kayıt defteri ve kullanıcı sırası.
 *
 * 🔴 SIRA VERİDEN GELİR, JSX'TEN DEĞİL. Widget'lar `ozet-icerik.tsx` içinde
 * sabit sırayla yazılıydı; kullanıcının sırayı değiştirebilmesi için tek
 * kaynağın burası olması gerekiyor. Ekran artık "hangi widget hangi düğüm"
 * eşlemesini tutuyor, sırayı bu dosya söylüyor.
 *
 * 🔴 Kimlik listesi **kapalı bir birleşim** (`OzetWidgetId`). Çerezden gelen
 * metin doğrudan kullanılamaz — kullanıcı çerezi elle düzenleyebilir ya da eski
 * bir sürümden kalmış olabilir. `siraCoz()` her durumda geçerli ve TAM bir
 * dizilim döndürüyor.
 *
 * ⚠️ Faz 1: tercih çerezde. Faz 2'de `profiller.ozet_sirasi` kolonuna taşınacak
 * — o zaman kullanıcı cihaz değiştirince de sırası gelir. Çözümleme ve
 * doğrulama mantığı aynen kullanılabilir.
 */

export type OzetWidgetId =
  | "net-servet"
  | "piyasa"
  | "varlik-dagilimi"
  | "ayristirma"
  | "reel-getiri"
  | "hesaplar"
  | "pozisyonlar"
  | "tazelik";

export interface OzetWidget {
  id: OzetWidgetId;
  /** Ayarlar listesindeki ad — widget'ın kart başlığıyla aynı olmak zorunda */
  ad: string;
  /** Tek satırlık açıklama: kullanıcı hangi kartı taşıdığını bilsin */
  aciklama: string;
  ikon: IkonAdi;
  /** Renkli tile — sıralama listesinde satırı ayırt eden ilk işaret */
  tile: string;
  /**
   * Veri yokken kartın içinde görünen başlık ve açıklama.
   *
   * 🔴 Metin kartın KENDİ boşluğunu anlatmak zorunda, genel bir "veri yok"
   * değil. HIG: içerik yoksa nedenini açıkla. Ton sakin ve nötr — ne kutlama
   * ne suçlama; kullanıcı finans uygulamasına zaten kaygılı geliyor
   * (`docs/components.html › Boş Durum`).
   *
   * Kayıt defterinde duruyorlar çünkü ayar listesindeki adla aynı kaynaktan
   * gelmeleri gerekiyor: kart "Pozisyonlar" adını taşıyorsa boş hâli de aynı
   * şeyden bahsetmeli.
   */
  bosBaslik: string;
  bosAciklama: string;
  /**
   * Izgarada 12 kolon kaplayan kart. Diğerleri 6 kolon; tam genişlikteki bir
   * kart tek sayılı bir konuma düşerse yanında 6 kolonluk boşluk kalır. Bu
   * bilerek düzeltilmiyor (`grid-auto-flow: dense` seçilen sırayı görünürde
   * bozardı) — ayar ekranı durumu rozetle önceden söylüyor.
   */
  tamGenislik?: true;
  /**
   * Widget henüz gösterilmiyor — özet ekranında da, sıralama ayarında da yok.
   *
   * 🔴 SATIR SİLİNMİYOR, BAYRAKLANIYOR. Kaydı silmek `OzetWidgetId`'den
   * kimliği düşürür, `ozet-icerik.tsx`teki eşlemeyi ve boş durum metnini de
   * götürürdü; geri açmak o zaman "hatırlamak" işi olurdu. Bayrakla geri
   * açmak tek satır: `gizli` kaldırılır.
   *
   * Desen navigasyondan geliyor (`config/navigasyon.ts`): gelmemiş sekme
   * **gizlenir**, pasifleştirilmez — HIG "Don't disable a tab". Aynı mantık
   * widget'ta da geçerli: gösterilmeyecek bir kartı sıralama listesinde
   * bırakmak kullanıcıya taşıyabileceği ama hiç göremeyeceği bir satır verirdi.
   *
   * ⚠️ Kimliği çerezinde duran kullanıcı için ayrıca iş yapmaya gerek yok:
   * `siraCoz()` geçerli kimlik kümesini bu bayraktan sonra kuruyor, yani eski
   * çerezdeki kimlik bilinmeyen kimlik gibi elenip düşüyor.
   */
  gizli?: true;
}

/**
 * Kayıt defteri. **Bu dizinin sırası varsayılan sıradır** — feature-listesi §6
 * ve `kullanici-akislari.md` A3 ile aynı: önce "zenginleşiyor muyum" (net
 * servet), sonra piyasa, sonra dağılım ve analiz, en sonda listeler.
 */
export const OZET_WIDGETLARI: readonly OzetWidget[] = [
  {
    id: "net-servet",
    ad: "Net servet",
    aciklama: "Toplam servet, delta ve zaman aralığı",
    ikon: "chart-line-up",
    tile: "var(--blue-aksiyon)",
    bosBaslik: "Henüz hesap eklemedin",
    bosAciklama: "İlk hesabını ekle; net servetin ve aylık değişimi burada görünmeye başlasın.",
  },
  {
    id: "piyasa",
    ad: "Piyasa",
    aciklama: "Kur, gram altın ve endeks kotasyonları",
    ikon: "coins",
    tile: "var(--orange-metin)",
    /* Piyasa kotasyonu KİŞİSEL veri değil, dışarıdan gelen halka açık veri —
       bu yüzden hesabı boş olan kullanıcıda da dolu görünüyor. Buradaki boş
       hâl yalnızca kaynak yanıt vermediğinde geçerli. */
    bosBaslik: "Piyasa verisi gelmedi",
    bosAciklama:
      "Kur ve altın fiyatları dış kaynaktan çekilir. Bağlantı döndüğünde kart kendiliğinden dolar.",
  },
  {
    id: "varlik-dagilimi",
    ad: "Varlık dağılımı",
    aciklama: "Hangi sepette ne kadar var",
    ikon: "chart-pie",
    tile: "var(--indigo)",
    bosBaslik: "Dağılım için varlık gerekiyor",
    bosAciklama: "Yatırım hesaplarını ekledikçe hangi sepette ne kadar durduğun buraya çıkar.",
  },
  {
    id: "ayristirma",
    /* "Kur ve enflasyon ayrıştırması" kırpılıyordu: 375px'te satırda metne
       111px kalıyor (üç 44px kontrol + tile), yani ~15 karakter. Kartın tam
       başlığı açıklamada duruyor. */
    ad: "Kur ayrıştırması",
    aciklama: "Bu artış gerçek mi, kur mu",
    ikon: "exchange",
    tile: "var(--orange)",
    bosBaslik: "Ayrıştırma için geçmiş gerekiyor",
    bosAciklama:
      "Artışın ne kadarı kur, ne kadarı gerçek birikim — bunu ayırmak için en az iki aylık kayıt gerekiyor.",
  },
  {
    id: "reel-getiri",
    ad: "Reel getiri",
    aciklama: "TÜFE ile düzeltilmiş nominal getiri",
    ikon: "arrow-trend-up",
    tile: "var(--green-metin)",
    bosBaslik: "Reel getiri için geçmiş gerekiyor",
    bosAciklama: "Getirini TÜFE ile düzeltmek için en az iki aylık kayıt biriktirmen gerekiyor.",
    /* ⛔ ŞİMDİLİK GİZLİ (17 Ağu 2026, kullanıcı kararı: *"Bu grafiği gizle
       şimdilik."*). Kart gerçek veriyle hiç dolmuyor — reel getiri en az iki
       aylık TÜFE geçmişi istiyor, o birikene kadar özet ekranının ortasında
       kalıcı bir boş kart duruyordu. Boş durum "neden boş"u doğru anlatıyor
       ama kullanıcının yapabileceği bir şey yok; beklemekten başka eylemi
       olmayan bir kart yer kaplamamalı.
       Geri açmak: bu satırı sil. Kart, metinleri ve `ozet-icerik.tsx`teki
       eşlemesi olduğu gibi duruyor. */
    gizli: true,
  },
  {
    id: "hesaplar",
    ad: "Hesaplar",
    aciklama: "Bakiye listesi ve mini trendler",
    ikon: "bank",
    tile: "var(--blue-aksiyon)",
    bosBaslik: "Henüz hesap yok",
    bosAciklama:
      "Cüzdan, yatırım ya da kredi kartı ekle; bakiyeler ve aylık değişimleri burada listelenir.",
  },
  {
    id: "pozisyonlar",
    ad: "Pozisyonlar",
    aciklama: "Portföydeki enstrümanlar ve K/Z",
    ikon: "chart-histogram",
    tile: "var(--indigo)",
    bosBaslik: "Henüz pozisyon yok",
    bosAciklama: "İlk yatırımını eklediğinde maliyetin ve kâr-zararın burada görünür.",
  },
  {
    id: "tazelik",
    ad: "Veri tazeliği",
    aciklama: "Varlık sınıfı başına fiyat tarihi",
    ikon: "clock",
    tile: "#636366",
    tamGenislik: true,
    bosBaslik: "İzlenen fiyat yok",
    bosAciklama:
      "Bir yatırım eklediğinde her varlık sınıfının fiyat tarihi burada ayrı ayrı takip edilir.",
  },
];

/**
 * Gösterilen widget'lar — `gizli` işaretliler dışarıda.
 *
 * 🔴 Süzme TEK YERDE. `VARSAYILAN_SIRA` ve `siraCoz()`in geçerli kimlik kümesi
 * ikisi de buradan türüyor; ayrı ayrı süzülselerdi biri gizlemeyi unutunca
 * widget ekranda görünmez ama sıralama listesinde durur ve kullanıcı
 * taşıyamadığı bir satırla uğraşırdı.
 */
export const GORUNEN_WIDGETLAR: readonly OzetWidget[] = OZET_WIDGETLARI.filter((w) => !w.gizli);

export const VARSAYILAN_SIRA: readonly OzetWidgetId[] = GORUNEN_WIDGETLAR.map((w) => w.id);

/** Çerez adı — sunucu hem `/` hem `/ayarlar/ozet` için buradan okuyor. */
export const SIRA_COOKIE = "ozet-sirasi";

/** Tercihin ömrü. Bir yıl: tarayıcı temizlenmedikçe kullanıcı sırasını korur. */
export const SIRA_COOKIE_OMRU = 60 * 60 * 24 * 365;

const GECERLI = new Set<string>(VARSAYILAN_SIRA);

/**
 * Çerezdeki ham metni **geçerli ve tam** bir dizilime çevirir.
 *
 * Üç savunma birden gerekiyor, üçü de gerçek senaryoya karşılık geliyor:
 *
 * 1. **Bilinmeyen id atılır** — çerez elle düzenlenebilir; ayrıca bir widget
 *    kaldırılır ya da `gizli` işaretlenirse kimliği eski çerezlerde kalır.
 *    Küme `VARSAYILAN_SIRA`dan türediği için gizleme burada bedava çalışıyor:
 *    gizlenen kimlik bilinmeyen kimlikle aynı dala düşüp eleniyor.
 * 2. **Tekrar elenir** — aynı id iki kez gelirse iki kardeş aynı React `key`ini
 *    taşır ve ağaç sessizce bozulur.
 * 3. **Eksikler varsayılan sırayla SONA eklenir** — en önemlisi bu. Yeni bir
 *    widget eklendiğinde çerezinde eski sekiz id bulunan kullanıcı onu hiç
 *    göremezdi; ekran sessizce eksik açılırdı.
 */
export function siraCoz(ham: string | null | undefined): OzetWidgetId[] {
  const gelen = (ham ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter((p): p is OzetWidgetId => GECERLI.has(p));

  const sonuc: OzetWidgetId[] = [];
  for (const id of gelen) if (!sonuc.includes(id)) sonuc.push(id);
  for (const id of VARSAYILAN_SIRA) if (!sonuc.includes(id)) sonuc.push(id);
  return sonuc;
}

export const siraKodla = (sira: readonly OzetWidgetId[]): string => sira.join(",");

/** Kimlikten tanımı bul. Birleşim kapalı olduğu için son dal erişilemez. */
export function widgetTanimi(id: OzetWidgetId): OzetWidget {
  const bulunan = OZET_WIDGETLARI.find((w) => w.id === id);
  // Sessiz `undefined` dönmektense patlaması iyi — imkânsız durum gizlenmesin.
  if (!bulunan) throw new Error(`Bilinmeyen widget: ${id}`);
  return bulunan;
}

/** Kullanıcı varsayılandan saptı mı — "Varsayılan sıraya dön" satırı buna bakıyor. */
export const varsayilanMi = (sira: readonly OzetWidgetId[]): boolean =>
  sira.length === VARSAYILAN_SIRA.length && sira.every((id, i) => id === VARSAYILAN_SIRA[i]);
