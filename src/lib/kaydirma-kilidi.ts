/** Locks page scrolling while a layer is open; a native modal `<dialog>` does not do this. */

const sayaclar = new Map<HTMLElement, number>();
const oncekiler = new Map<HTMLElement, { overflow: string; paddingRight: string }>();

/** The scroll container of the page is `<html>`, not `<body>`. */
function sayfaKabi(): HTMLElement {
  const el = document.scrollingElement;
  return el instanceof HTMLElement ? el : document.documentElement;
}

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

/** Finds the closest scrollable ancestor. */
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

/** Locks scrolling and returns a function that releases it. */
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
