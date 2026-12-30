"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { Bildirim, type BildirimTonu } from "@/components/ui/bildirim";

/** Notification queue in the top right corner. Lives in the app shell so it survives navigation. */

export interface BildirimGirdisi {
  ton?: BildirimTonu;
  baslik: string;
  aciklama?: string;
}

interface Kayit extends BildirimGirdisi {
  id: number;
}

const BildirimBaglami = createContext<((girdi: BildirimGirdisi) => void) | null>(null);

const SURE: Record<BildirimTonu, number> = {
  basari: 4000,
  bilgi: 4000,
  uyari: 7000,
  hata: 7000,
};

const EN_COK = 3;

export function useBildirim(): (girdi: BildirimGirdisi) => void {
  const gonder = useContext(BildirimBaglami);
  if (!gonder) throw new Error("useBildirim yalnızca Kabuk içinde çağrılabilir");
  return gonder;
}

export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [kayitlar, setKayitlar] = useState<readonly Kayit[]>([]);

  const kapat = useCallback((id: number) => {
    setKayitlar((mevcut) => mevcut.filter((k) => k.id !== id));
  }, []);

  useEffect(() => {
    const esc = (o: KeyboardEvent) => {
      if (o.key === "Escape") setKayitlar([]);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const gonder = useCallback((girdi: BildirimGirdisi) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setKayitlar((mevcut) => [...mevcut, { ...girdi, id }].slice(-EN_COK));
  }, []);

  return (
    <BildirimBaglami.Provider value={gonder}>
      {children}

      <div className="bildirim-yigin pointer-events-none fixed inset-x-4 top-[calc(var(--ust-bar-yuksekligi,92px)+0.5rem)] z-[60] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-[360px]">
        {kayitlar.map((k) => (
          <BildirimSatiri key={k.id} kayit={k} kapat={() => kapat(k.id)} />
        ))}
      </div>
    </BildirimBaglami.Provider>
  );
}

function BildirimSatiri({ kayit, kapat }: { kayit: Kayit; kapat: () => void }) {
  const sure = SURE[kayit.ton ?? "basari"];

  return (
    <Bildirim
      ton={kayit.ton}
      baslik={kayit.baslik}
      aciklama={kayit.aciklama}
      kapat={kapat}
      className="bildirim-giris"
      style={{ "--bildirim-sure": `${sure}ms` } as React.CSSProperties}
      onAnimationEnd={(o) => {
        if (o.animationName.includes("bildirim-omur")) kapat();
      }}
    />
  );
}
