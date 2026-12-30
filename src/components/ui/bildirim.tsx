"use client";

import {
  type AnimationEventHandler,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useRef,
} from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";
import { hareketKisitli, izdusum, lastik, YAY_SHEET, yayla } from "@/lib/yay";

/** Notification: temporary confirmation of a completed action. */

export type BildirimTonu = "basari" | "hata" | "uyari" | "bilgi";

interface TonTanimi {
  ikon: IkonAdi;
  yuva: string;
  sesli: string;
}

const TON: Record<BildirimTonu, TonTanimi> = {
  basari: {
    ikon: "check",
    yuva: "bg-[color-mix(in_srgb,var(--green)_15%,transparent)] text-[var(--green-metin)]",
    sesli: "Başarılı:",
  },
  hata: {
    ikon: "circle-xmark",
    yuva: "bg-[color-mix(in_srgb,var(--red)_15%,transparent)] text-[var(--red-metin)]",
    sesli: "Hata:",
  },
  uyari: {
    ikon: "triangle-warning",
    yuva: "bg-[color-mix(in_srgb,var(--orange)_15%,transparent)] text-[var(--orange-metin)]",
    sesli: "Uyarı:",
  },
  bilgi: {
    ikon: "info",
    yuva: "bg-[var(--fill-3)] text-[var(--label-2)]",
    sesli: "Bilgi:",
  },
};

export interface BildirimProps {
  ton?: BildirimTonu;
  baslik: string;
  aciklama?: string;
  kapat?: () => void;
  className?: string;
  style?: CSSProperties;
  onAnimationEnd?: AnimationEventHandler<HTMLElement>;
}

const ESIK = 10;

const CIKIS_PAYI = 16;

const KAPANIS_ORANI = 0.5;

const HIZ_PENCERESI = 100;

const YAVASLAMA = 0.99;

const GIRIS_ANIMASYONLARI = new Set(["bildirim-in", "bildirim-belir"]);

const OMUR_ANIMASYONU = new Set(["bildirim-omur"]);

function anlikY(el: HTMLElement): number {
  const d = getComputedStyle(el).transform;
  if (d === "none") return 0;
  return new DOMMatrixReadOnly(d).m42;
}

function animasyonlar(el: HTMLElement, adlar: ReadonlySet<string>): CSSAnimation[] {
  return el
    .getAnimations()
    .filter((h): h is CSSAnimation => h instanceof CSSAnimation && adlar.has(h.animationName));
}

export function Bildirim({
  ton = "basari",
  baslik,
  aciklama,
  kapat,
  className,
  style,
  onAnimationEnd,
}: BildirimProps) {
  const t = TON[ton];
  const kartRef = useRef<HTMLOutputElement>(null);
  const yayIptalRef = useRef<(() => void) | null>(null);
  const kapaniyorRef = useRef(false);
  const suruklendiRef = useRef(false);
  const surukleRef = useRef<{
    isaretci: number;
    baslangicY: number;
    ofset: number;
    karar: boolean;
    gecmis: { y: number; t: number }[];
  } | null>(null);

  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;

  const yaz = (kart: HTMLElement, y: number, tamYol: number) => {
    kart.style.transform = `translate3d(0, ${y}px, 0)`;
    const oran = tamYol > 0 ? Math.min(1, Math.abs(y) / tamYol) : 0;
    kart.style.opacity = `${1 - oran}`;
  };

  const omur = (kart: HTMLElement, calissin: boolean) => {
    for (const h of animasyonlar(kart, OMUR_ANIMASYONU)) {
      if (calissin) h.play();
      else h.pause();
    }
  };

  const kapanisiBaslat = (hiz = 0) => {
    const kart = kartRef.current;
    if (!kart || kapaniyorRef.current) return;
    kapaniyorRef.current = true;

    if (hareketKisitli()) {
      kapatRef.current?.();
      return;
    }
    const suanY = anlikY(kart);
    const dinlenmeAlt = kart.getBoundingClientRect().bottom - suanY;
    const hedef = -(dinlenmeAlt + CIKIS_PAYI);

    yayIptalRef.current?.();
    yayIptalRef.current = yayla(
      suanY,
      hedef,
      (y) => yaz(kart, y, Math.abs(hedef)),
      { ...YAY_SHEET, hiz },
      () => kapatRef.current?.(),
    );
  };

  const tutuldu = (olay: ReactPointerEvent<HTMLElement>) => {
    const kart = kartRef.current;
    if (!kart || kapaniyorRef.current || !kapat) return;

    const ofset = anlikY(kart);
    for (const h of animasyonlar(kart, GIRIS_ANIMASYONLARI)) h.cancel();
    omur(kart, false);
    yayIptalRef.current?.();
    yayIptalRef.current = null;
    kart.style.transform = `translate3d(0, ${ofset}px, 0)`;

    olay.currentTarget.setPointerCapture(olay.pointerId);
    suruklendiRef.current = false;
    surukleRef.current = {
      isaretci: olay.pointerId,
      baslangicY: olay.clientY,
      ofset,
      karar: false,
      gecmis: [{ y: olay.clientY, t: olay.timeStamp }],
    };
  };

  const surukleniyor = (olay: ReactPointerEvent<HTMLElement>) => {
    const s = surukleRef.current;
    const kart = kartRef.current;
    if (!s || !kart || olay.pointerId !== s.isaretci) return;

    const dy = olay.clientY - s.baslangicY;
    s.gecmis.push({ y: olay.clientY, t: olay.timeStamp });
    while (s.gecmis.length > 2 && olay.timeStamp - (s.gecmis[0]?.t ?? 0) > HIZ_PENCERESI) {
      s.gecmis.shift();
    }

    if (!s.karar) {
      if (Math.abs(dy) < ESIK) return;
      s.karar = true;
      suruklendiRef.current = true;
    }

    const ham = s.ofset + dy;
    const y = ham <= 0 ? ham : lastik(ham, kart.offsetHeight);
    yaz(kart, y, window.innerHeight);
  };

  const birakildi = (olay: ReactPointerEvent<HTMLElement>) => {
    const s = surukleRef.current;
    const kart = kartRef.current;
    if (!s || !kart || olay.pointerId !== s.isaretci) return;
    surukleRef.current = null;
    if (olay.currentTarget.hasPointerCapture(olay.pointerId)) {
      olay.currentTarget.releasePointerCapture(olay.pointerId);
    }
    if (!s.karar) {
      omur(kart, true);
      return;
    }

    const ilk = s.gecmis[0];
    const son = s.gecmis.at(-1);
    const sure = ilk && son ? son.t - ilk.t : 0;
    const hiz = ilk && son && sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;

    const suanY = anlikY(kart);
    const varis = suanY + izdusum(hiz, YAVASLAMA);

    if (varis < -kart.offsetHeight * KAPANIS_ORANI) {
      kapanisiBaslat(hiz);
      return;
    }

    omur(kart, true);
    if (hareketKisitli()) {
      yaz(kart, 0, window.innerHeight);
      return;
    }
    yayIptalRef.current?.();
    yayIptalRef.current = yayla(suanY, 0, (y) => yaz(kart, y, window.innerHeight), {
      ...YAY_SHEET,
      hiz,
    });
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled at document level; the card is not focusable on purpose
    <output
      ref={kartRef}
      role={ton === "hata" ? "alert" : "status"}
      aria-live={ton === "hata" ? "assertive" : "polite"}
      onClick={() => {
        if (suruklendiRef.current) {
          suruklendiRef.current = false;
          return;
        }
        kapat?.();
      }}
      onPointerDown={tutuldu}
      onPointerMove={surukleniyor}
      onPointerUp={birakildi}
      onPointerCancel={birakildi}
      style={style}
      onAnimationEnd={onAnimationEnd}
      className={sinif(
        "glass pointer-events-auto flex min-h-16 w-full select-none items-center gap-2.5 p-3.5 text-left",
        kapat && "touch-none",
        "rounded-[24px]",
        kapat && "cursor-pointer",
        className,
      )}
    >
      <span
        aria-hidden
        className={sinif("grid size-[38px] shrink-0 place-items-center rounded-[10px]", t.yuva)}
      >
        <Ikon ad={t.ikon} boy={20} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-subhead font-[590] text-[var(--label)]">
          <span className="sr-only">{t.sesli} </span>
          {baslik}
        </span>
        {aciklama && (
          <span className="line-clamp-2 block text-subhead text-[var(--label-2)]">{aciklama}</span>
        )}
      </span>
    </output>
  );
}
