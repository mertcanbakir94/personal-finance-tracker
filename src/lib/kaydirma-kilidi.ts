/**
 * Kaydırma kilidi — bir katman açıkken arkasındaki yüzeyin kaymasını engeller.
 *
 * 🔴 NATIVE `<dialog showModal()>` BUNU YAPMIYOR. Arka planı inert yapıyor ve
 * odağı tuzağa alıyor ama kök kaydırmayı serbest bırakıyor: ölçüldü, sheet
 * açıkken `window.scrollY` 747'den 1047'ye gitti. Yani kilit elle kurulmak
 * zorunda.
 *
 * 🔴 SAYAÇLI (`Map<HTMLElement, number>`). Katmanlar İÇ İÇE açılıyor: sheet'in
 * içindeki bir tarih alanı takvimi açıyor. Sayaç olmasa takvimin kapanışı
 * sheet'in kilidini de çözer ve modal açıkken sayfa yeniden kaymaya başlar.
 * Serbest bırakma sayaç sıfıra düştüğünde oluyor.
 *
 * 🔴 SATIR İÇİ STİL SAKLANIP GERİ YÜKLENİYOR, sabit bir değere set edilmiyor.
 * `body` bu projede stil sayfasından `overflow: clip visible` alıyor (yatay
 * taşma kırpması). Çözerken `overflow: visible` yazılsa o kural sessizce
 * ezilirdi; satır içi değeri eski hâline (genelde `""`) döndürmek stil
 * sayfasındaki kuralı geri getiriyor.
 *
 * ⚠️ Kaydırma çubuğu genişliği dolguyla telafi ediliyor: çubuk kaybolunca içerik
 * sağa sıçrıyor ve katman açılırken tüm sayfa yerinden oynuyor gibi görünüyor.
 *
 * ⚠️ iOS Safari'de `overflow: hidden` dokunmayla yapılan momentum kaydırmasını
 * her durumda kesmiyor; tam çözümü `position: fixed` ama o da kaydırma konumunu
 * kaybettiriyor ve geri yüklemek klavye açıkken ayrı sorunlar çıkarıyor. Sheet'in
 * iç kabındaki `overscroll-contain` zincirlemeyi zaten kesiyor; kalan boşluk
 * bilinçli kabul edildi.
 */

const sayaclar = new Map<HTMLElement, number>();
const oncekiler = new Map<HTMLElement, { overflow: string; paddingRight: string }>();

/**
 * Sayfanın kaydırma kabı — bu projede `<html>`.
 *
 * 🔴 `document.body` DEĞİL. İlk sürüm `body`yi kilitliyordu ve HİÇBİR ŞEY
 * yapmıyordu: ölçüldü, `document.scrollingElement === documentElement`,
 * `html.scrollTop = 1245` iken `body.scrollTop = 0` ve `body.clientHeight`
 * içeriğe eşit (4179) — yani `body`nin kırpacak taşması yok, `overflow: hidden`
 * sessizce etkisiz kalıyor. Kaydırmayı durdurmak için kabın KENDİSİ kilitlenmek
 * zorunda.
 */
function sayfaKabi(): HTMLElement {
  const el = document.scrollingElement;
  return el instanceof HTMLElement ? el : document.documentElement;
}

/** `el`in kaydırma çubuğunun kapladığı genişlik. */
function cubukGenisligi(el: HTMLElement): number {
  return el === document.documentElement
    ? window.innerWidth - el.clientWidth
    : el.offsetWidth - el.clientWidth;
}

function kilitle(el: HTMLElement): void {
  const sayac = sayaclar.get(el) ?? 0;

  if (sayac === 0) {
    oncekiler.set(el, { overflow: el.style.overflow, paddingRight: el.style.paddingRight });
    const cubuk = cubukGenisligi(el);
    el.style.overflow = "hidden";
    if (cubuk > 0) el.style.paddingRight = `${cubuk}px`;
  }

  sayaclar.set(el, sayac + 1);
}

function coz(el: HTMLElement): void {
  const kalan = (sayaclar.get(el) ?? 1) - 1;

  if (kalan > 0) {
    sayaclar.set(el, kalan);
    return;
  }

  sayaclar.delete(el);
  const onceki = oncekiler.get(el);
  oncekiler.delete(el);
  if (!onceki) return;

  el.style.overflow = onceki.overflow;
  el.style.paddingRight = onceki.paddingRight;
}

/**
 * `el`den yukarı doğru ilk GERÇEKTEN kaydırılabilir atayı bulur.
 *
 * Popover için gerekiyor: sayfa kabının kilidi sheet'in iç kabını durdurmuyor, o
 * ayrı bir kaydırma bağlamı. "Arkadaki ekran" popover için sheet içeriğinin ta
 * kendisi.
 *
 * `scrollHeight > clientHeight` kontrolü şart: `overflow-y: auto` taşıyan ama
 * içeriği sığan bir kabı kilitlemek gereksiz stil yazmak olur.
 */
export function kaydirmaKabi(el: HTMLElement): HTMLElement | null {
  let dugum = el.parentElement;

  while (dugum && dugum !== document.body) {
    const { overflowY } = getComputedStyle(dugum);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      dugum.scrollHeight > dugum.clientHeight
    ) {
      return dugum;
    }
    dugum = dugum.parentElement;
  }

  return null;
}

/**
 * Kaydırmayı kilitler; dönen fonksiyon serbest bırakır.
 *
 * `ekHedef` verilirse `body`nin yanında o da kilitlenir — sheet içindeki bir
 * popover için sheet'in kaydırma kabı. Dönen fonksiyon birden çok kez çağrılsa
 * bile sayacı bir kez düşürüyor: React'in efekt temizliği ile bileşen sökümü
 * üst üste geldiğinde çift çözülme sayaçları bozardı.
 */
export function kaydirmayiKilitle(ekHedef?: HTMLElement | null): () => void {
  const kap = sayfaKabi();
  const hedefler = ekHedef && ekHedef !== kap ? [kap, ekHedef] : [kap];
  for (const hedef of hedefler) kilitle(hedef);

  let birakildi = false;
  return () => {
    if (birakildi) return;
    birakildi = true;
    for (const hedef of hedefler) coz(hedef);
  };
}
