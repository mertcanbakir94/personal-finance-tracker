"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/**
 * Sürüklenerek sıralanan liste — iOS'un "edit mode" satır yeniden sıralaması.
 *
 * HIG, yalnızca sıralamaya izin veren bir listeyi açıkça onaylıyor:
 * *"People appreciate being able to reorder a list, even if they can't add or
 * remove items."* (Lists and tables)
 *
 * 🔴 SÜRÜKLEME TEK YOL DEĞİL. Bu pazarlık konusu değil; iki ayrı kaynak zorunlu
 * kılıyor:
 *
 *   · HIG (Drag and drop): *"Offer alternative ways to accomplish drag-and-drop
 *     actions. Sometimes, drag-and-drop operations are inconvenient or
 *     impossible for people to perform, so it's important to provide other ways
 *     to do the same things."*
 *   · WCAG 2.2 SC 2.5.7 (Dragging Movements, AA): sürükleme hareketiyle yapılan
 *     her işlev **tek işaretçiyle, sürüklemeden** de yapılabilmeli.
 *
 * Bu yüzden her satırda üç kontrol var: ▲ · ▼ · tutamak. Ok butonları tek
 * dokunuşla çalışıyor, tutamak hem sürükleniyor hem klavyeden ok tuşu kabul
 * ediyor. Klavye tek başına 2.5.7'yi KARŞILAMAZ — o madde **işaretçi**
 * alternatifi istiyor.
 *
 * 🔴 Sürükleme 4px'ten önce BAŞLAMAZ. HIG: *"Display a drag image as soon as
 * people drag a selection about three points."* Eşiksiz kurulumda tutamağa
 * dokunup çekmeden bırakmak bile satırı oynatıyor ve liste titriyor.
 *
 * 🔴 Kütüphane YOK. `dnd-kit` ~30 KB gzip; bundle bütçesi ~130 KB (AGENTS).
 * Pointer Events + `setPointerCapture` bu iş için yeterli ve dokunmatikte HTML5
 * drag-and-drop'tan çok daha iyi: HTML5 DnD mobilde hiç tetiklenmiyor.
 *
 * 🔴 Satır yüksekliği SABİT. Hedef indeks `Math.round(dy / SATIR_YUKSEKLIK)` ile
 * bulunuyor; değişken yükseklikte her satırın konumunu ölçmek gerekirdi ve
 * ölçüm sürükleme sırasında layout okuması demek — her karede reflow.
 */

/** Satır yüksekliği. Sheet'lerdeki seçim satırlarıyla aynı (60px). */
const SATIR_YUKSEKLIK = 60;

/** HIG "about three points" — 3pt ≈ 4px. */
const SURUKLEME_ESIGI = 4;

export interface SiralanabilirOge {
  id: string;
  /** Ekran okuyucu duyurusunda ve buton etiketlerinde geçen ad */
  etiket: string;
}

interface SiralanabilirListeProps<T extends SiralanabilirOge> {
  /** Öğeler **mevcut sırada**; bileşen kendi kopyasını tutmaz (kontrollü) */
  ogeler: readonly T[];
  /** Yeni sıra — yalnızca id dizisi */
  degistir: (yeniSira: string[]) => void;
  /** Satırın görsel gövdesi. Kontroller (▲▼ ve tutamak) bileşenin işi */
  satir: (oge: T) => ReactNode;
  /** Listenin erişilebilir adı */
  etiket: string;
  className?: string;
}

interface SurukleDurumu {
  id: string;
  baslangic: number;
  /** İşaretçinin dikey kayması, px */
  kayma: number;
  /** Şu an bırakılırsa gideceği indeks */
  hedef: number;
}

/** 44×44 dokunma hedefi (HIG). Üç kontrol de aynı geometriyi paylaşıyor. */
const KONTROL =
  "grid size-11 shrink-0 place-items-center rounded-ios-sm text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]";

export function SiralanabilirListe<T extends SiralanabilirOge>({
  ogeler,
  degistir,
  satir,
  etiket,
  className,
}: SiralanabilirListeProps<T>) {
  const yardimId = useId();
  const [surukle, setSurukle] = useState<SurukleDurumu | null>(null);
  const [duyuru, setDuyuru] = useState("");

  /*
   * Basım bilgisi ref'te, state'te değil. İki ayrı sebep:
   *
   * 1. `pointermove` her karede tetikleniyor ve eşiği geçmeden hiçbir şey
   *    çizilmemeli. State'e yazılsaydı eşik altındaki her piksel render ederdi.
   *
   * 2. 🔴 **Bırakma indeksi de burada.** Önce `bitir()` hedefi `surukle`
   *    state'inden okuyordu ve hızlı sürüklemede sıra hiç değişmiyordu
   *    (tarayıcıda ölçüldü): `pointerup`, son `pointermove`in state
   *    güncellemesi flush olmadan çalışıyor ve handler kapanışında `surukle`
   *    hâlâ `null` görünüyor. Ref senkron yazılıyor, bu yarış tümden ortadan
   *    kalkıyor. `surukle` state'i artık YALNIZCA çizim için.
   */
  const basim = useRef<{
    id: string;
    indeks: number;
    y: number;
    basladi: boolean;
    hedef: number;
  } | null>(null);

  const tasi = (indeks: number, yeniIndeks: number) => {
    const kaynak = ogeler[indeks];
    if (!kaynak) return;

    if (yeniIndeks < 0 || yeniIndeks >= ogeler.length) {
      /* Sınırda sessiz kalmak yerine sebebi söylüyoruz: ok butonu
         `aria-disabled` olduğu için tıklama bir şey yapmıyor; geri bildirim
         olmazsa kullanıcı kontrolün bozuk olduğunu düşünür. */
      setDuyuru(`${kaynak.etiket} zaten ${yeniIndeks < 0 ? "en üstte" : "en altta"}.`);
      return;
    }
    if (yeniIndeks === indeks) return;

    const yeni = ogeler.map((o) => o.id);
    const [alinan] = yeni.splice(indeks, 1);
    if (alinan === undefined) return;
    yeni.splice(yeniIndeks, 0, alinan);

    degistir(yeni);
    setDuyuru(`${kaynak.etiket}, ${yeniIndeks + 1}. sıraya taşındı. Toplam ${ogeler.length} kart.`);
  };

  const inis = (o: PointerEvent<HTMLButtonElement>, id: string, indeks: number) => {
    // Sağ ve orta tık sürükleme başlatmasın
    if (o.pointerType === "mouse" && o.button !== 0) return;
    /* 🔴 Durum ÖNCE kuruluyor. `setPointerCapture` işaretçi artık etkin değilse
       istisna fırlatıyor; capture ilk sırada olsaydı o istisna handler'ı keser,
       `basim.current` hiç yazılmaz ve sürükleme sessizce ölürdü. Capture
       yalnızca parmak butonun dışına çıktığında olayları buraya yönlendirmek
       için gerekli — başarısız olsa bile sürükleme çalışmaya devam etmeli. */
    basim.current = { id, indeks, y: o.clientY, basladi: false, hedef: indeks };
    try {
      o.currentTarget.setPointerCapture(o.pointerId);
    } catch {
      // Capture alınamadı; sürükleme yakalamasız da yürür.
    }
  };

  const hareket = (o: PointerEvent<HTMLButtonElement>) => {
    const b = basim.current;
    if (!b) return;

    const kayma = o.clientY - b.y;
    if (!b.basladi) {
      if (Math.abs(kayma) < SURUKLEME_ESIGI) return;
      b.basladi = true;
    }

    const adim = Math.round(kayma / SATIR_YUKSEKLIK);
    const hedef = Math.min(ogeler.length - 1, Math.max(0, b.indeks + adim));
    // Ref önce: bırakma bunu okuyor ve state'in flush olmasını bekleyemez.
    b.hedef = hedef;
    setSurukle({ id: b.id, baslangic: b.indeks, kayma, hedef });
  };

  const bitir = (o: PointerEvent<HTMLButtonElement>) => {
    const b = basim.current;
    basim.current = null;
    if (o.currentTarget.hasPointerCapture(o.pointerId)) {
      o.currentTarget.releasePointerCapture(o.pointerId);
    }

    setSurukle(null);
    if (b?.basladi) tasi(b.indeks, b.hedef);
  };

  /** İptal (sistem jesti, gelen çağrı) — sıra DEĞİŞMEZ, satır yerine döner. */
  const iptal = () => {
    basim.current = null;
    setSurukle(null);
  };

  const tus = (o: KeyboardEvent<HTMLButtonElement>, indeks: number) => {
    const hedefler: Record<string, number> = {
      ArrowUp: indeks - 1,
      ArrowDown: indeks + 1,
      Home: 0,
      End: ogeler.length - 1,
    };
    const hedef = hedefler[o.key];
    if (hedef === undefined) return;
    /* Sayfa kaydırmasını engelle — burada oklar satırı taşıyor, imleci değil. */
    o.preventDefault();
    tasi(indeks, hedef);
  };

  /**
   * Bir satırın dikey ötelemesi.
   *
   * Sürüklenen satır parmağı izliyor; aradaki satırlar tam bir satır boyu
   * kayarak yer açıyor. Açılan boşluk **ekleme göstergesinin kendisi** — HIG
   * ayrı bir çizgi şart koşmuyor (*"display an insertion point or highlight a
   * containing view"*) ve iOS'un liste sıralaması da boşlukla anlatıyor.
   */
  const oteleme = (indeks: number): number => {
    if (!surukle) return 0;
    const { baslangic, hedef, kayma } = surukle;
    if (indeks === baslangic) return kayma;
    if (baslangic < hedef && indeks > baslangic && indeks <= hedef) return -SATIR_YUKSEKLIK;
    if (baslangic > hedef && indeks >= hedef && indeks < baslangic) return SATIR_YUKSEKLIK;
    return 0;
  };

  return (
    <div className={className}>
      {/* Talimat: tutamağın iki ayrı yolu olduğunu ekran okuyucuya söyleyen yer.
          Görünür kopyası ekranın dipnotunda duruyor. */}
      <p id={yardimId} className="sr-only">
        Sürükleyerek taşıyabilir ya da yukarı ve aşağı ok tuşlarını kullanabilirsin. Home en üste,
        End en alta taşır.
      </p>

      <ul
        aria-label={etiket}
        /* select-none: sürüklerken satır metni seçilip mavi bloklar oluşuyordu */
        className="select-none overflow-hidden rounded-ios-lg bg-[var(--bg-card)]"
      >
        {ogeler.map((oge, indeks) => {
          const suruklenen = surukle?.id === oge.id;

          return (
            <li
              key={oge.id}
              style={{
                height: SATIR_YUKSEKLIK,
                transform: `translateY(${oteleme(indeks)}px)`,
                /* Sürüklenen satır en üstte kalmalı; yoksa komşuları üstüne
                   biniyor ve satır kaybolmuş gibi görünüyor. */
                zIndex: suruklenen ? 2 : 1,
              }}
              className={sinif(
                /* Kontroller arasında boşluk YOK: üçü de 44px dokunma hedefi ve
                   içlerindeki glif 14–16px, yani zaten ayrık okunuyorlar. 4px'lik
                   boşluk 375px'te ada kalan yeri 8px kısaltıyor ve uzun widget
                   adları kırpılıyordu (ölçüldü). */
                "relative flex items-center border-b-[0.5px] border-[var(--separator-v)] px-4 last:border-b-0",
                /* Sürüklenen satır ANINDA parmağı izler; geçiş uygulanırsa
                   imlecin arkasında sürünür ve tutamak "kayıyor" hissi verir.
                   Diğerleri compositor'da kayıyor — yalnızca transform. */
                suruklenen
                  ? "bg-[var(--bg-card)] shadow-[0_8px_24px_rgb(0_0_0/0.22)]"
                  : "transition-transform duration-[var(--sure-normal)] ease-ios motion-reduce:transition-none",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3 pr-2">{satir(oge)}</div>

              {/*
                Sıra: ▲ ▼ tutamak. Tutamak EN SAĞDA — iOS'ta yeniden sıralama
                aksesuarı satırın sonunda durur; okların soluna gelmesi "önce
                ince ayar, sonra kaba taşıma" okumasını veriyor.
              */}
              <button
                type="button"
                aria-label={`${oge.etiket} kartını yukarı taşı`}
                aria-disabled={indeks === 0}
                onClick={() => tasi(indeks, indeks - 1)}
                className={sinif(
                  KONTROL,
                  indeks === 0
                    ? "text-[var(--label-3)]"
                    : "hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="angle-right" boy={14} className="-rotate-90" />
              </button>

              <button
                type="button"
                aria-label={`${oge.etiket} kartını aşağı taşı`}
                aria-disabled={indeks === ogeler.length - 1}
                onClick={() => tasi(indeks, indeks + 1)}
                className={sinif(
                  KONTROL,
                  indeks === ogeler.length - 1
                    ? "text-[var(--label-3)]"
                    : "hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="angle-right" boy={14} className="rotate-90" />
              </button>

              <button
                type="button"
                aria-label={`${oge.etiket} kartını taşı`}
                aria-describedby={yardimId}
                onPointerDown={(o) => inis(o, oge.id, indeks)}
                onPointerMove={hareket}
                onPointerUp={bitir}
                onPointerCancel={iptal}
                onKeyDown={(o) => tus(o, indeks)}
                /* touch-none: parmak tutamaktan aşağı çekilince sayfa kaymasın.
                   Yalnızca tutamakta — satırın kalanında sayfa normal kayar. */
                className={sinif(
                  KONTROL,
                  "touch-none",
                  suruklenen
                    ? "cursor-grabbing bg-[var(--hover-guclu)] text-[var(--label)]"
                    : "cursor-grab hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="grip" boy={16} />
              </button>
            </li>
          );
        })}
      </ul>

      {/*
        Taşımanın sonucu ekran okuyucuya anlık bildiriliyor. Gören kullanıcı
        satırın kaydığını görüyor; görmeyen için tek geri bildirim bu.
        `polite`: arka arkaya ok tuşuna basarken sözü kesilmesin.
      */}
      <p aria-live="polite" role="status" className="sr-only">
        {duyuru}
      </p>
    </div>
  );
}
