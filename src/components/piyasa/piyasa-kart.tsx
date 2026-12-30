"use client";

import { useState } from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { gorelizaman, gorelizamanKisa, kotasyon, yuzde } from "@/lib/bicimle";
import type { PiyasaBicimi, PiyasaKalemi, PiyasaSonucu } from "@/lib/piyasa/tipler";
import { panoTazeligi } from "@/lib/piyasa/tipler";
import { sinif } from "@/lib/sinif";

const SEMBOL: Record<PiyasaBicimi, "₺" | "$" | undefined> = {
  try: "₺",
  usd: "$",
  // An index is not an amount of money, so it has no currency sign.
  endeks: undefined,
};

const KALEM_IKONU: Record<string, IkonAdi> = {
  usdtry: "coins",
  eurtry: "coins",
  gbptry: "coins",
  gramaltin: "gem",
  xauusd: "gem",
  bist100: "chart-histogram",
};

function yon(oran: number): { ok: "▲" | "▼" | "—"; renk: string; sr: string } {
  if (oran > 0) return { ok: "▲", renk: "text-[var(--green-metin)]", sr: "artış" };
  if (oran < 0) return { ok: "▼", renk: "text-[var(--red-metin)]", sr: "azalış" };
  return { ok: "—", renk: "text-[var(--label-2)]", sr: "değişim yok" };
}

function Satir({ kalem }: { kalem: PiyasaKalemi }) {
  const isaret = kalem.degisimOrani === null ? null : yon(kalem.degisimOrani);

  return (
    <ListeSatir
      sol={
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
        >
          <Ikon ad={KALEM_IKONU[kalem.anahtar] ?? "coins"} boy={16} />
        </span>
      }
      sag={
        <span className="text-right">
          <span className="num block text-body font-[590] text-[var(--label)]">
            {kalem.deger === null ? (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">{kalem.ad} fiyatı alınamadı</span>
              </>
            ) : (
              kotasyon(kalem.deger, SEMBOL[kalem.bicim])
            )}
          </span>

          {kalem.deger === null ? (
            <span className="block text-caption-1 text-[var(--label-3)]">fiyat yok</span>
          ) : isaret !== null && kalem.degisimOrani !== null ? (
            <span className={sinif("num block text-caption-1", isaret.renk)}>
              <span aria-hidden>{isaret.ok}</span> {yuzde(kalem.degisimOrani, 2)}
              <span className="sr-only"> {isaret.sr}</span>
            </span>
          ) : (
            <span className="block text-caption-1 text-[var(--label-3)]">günlük değişim yok</span>
          )}
        </span>
      }
    >
      <span className="flex items-center gap-1.5">
        <span className="truncate text-body">{kalem.sembol}</span>
        {kalem.not !== undefined && <AracIpucu ton={kalem.notTonu ?? "uyari"} metin={kalem.not} />}
      </span>
      <span className="flex items-baseline gap-1 text-footnote text-[var(--label-2)]">
        <span className="truncate">{kalem.ad}</span>
        {kalem.fiyatZamani !== null && (
          <span className="shrink-0 whitespace-nowrap">
            · <span className="@sm:hidden">{gorelizamanKisa(kalem.fiyatZamani)}</span>
            <span className="hidden @sm:inline">{gorelizaman(kalem.fiyatZamani)}</span>
          </span>
        )}
      </span>
    </ListeSatir>
  );
}

function YenileButonu({ yukleniyor, bas }: { yukleniyor: boolean; bas: () => void }) {
  return (
    <button
      type="button"
      onClick={bas}
      disabled={yukleniyor}
      aria-label={yukleniyor ? "Piyasa verisi yenileniyor" : "Piyasa verisini yenile"}
      className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] disabled:text-[var(--label-3)]"
    >
      <Ikon ad="refresh" boy={16} className={yukleniyor ? "animate-spin" : undefined} />
    </button>
  );
}

export function PiyasaKart({
  baslangic,
  className,
}: {
  baslangic: PiyasaSonucu;
  className?: string;
}) {
  const [sonuc, setSonuc] = useState(baslangic);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const [oncekiBaslangic, setOncekiBaslangic] = useState(baslangic);
  if (baslangic !== oncekiBaslangic) {
    setOncekiBaslangic(baslangic);
    setSonuc(baslangic);
    setHata(null);
  }

  const yenile = async () => {
    setYukleniyor(true);
    setHata(null);
    try {
      const yanit = await fetch("/api/piyasa?taze=1");
      const govde = await yanit.json();
      if (!yanit.ok) {
        setHata(typeof govde?.hata === "string" ? govde.hata : "Piyasa verisi alınamadı.");
        return;
      }
      setSonuc(govde as PiyasaSonucu);
    } catch {
      setHata("Bağlantı kurulamadı. İnternetini kontrol et.");
    } finally {
      setYukleniyor(false);
    }
  };

  const tazelik = panoTazeligi(sonuc.kalemler);

  const dipnot =
    hata ??
    (tazelik === null
      ? "Hiçbir kotasyon alınamadı. Yenilemeyi dene ya da Fiyatlar ekranından elle gir."
      : `Serbest piyasa · en eski kotasyon ${gorelizaman(tazelik)}. Alınamayan satır boş bırakılır — sıfır ya da 1:1 varsayılmaz.`);

  return (
    <ListeGrup
      baslik="Piyasa"
      baslikYeri="kartta"
      dipnot={dipnot}
      aksiyon={<YenileButonu yukleniyor={yukleniyor} bas={yenile} />}
      className={sinif("@container", className)}
    >
      {sonuc.kalemler.map((kalem) => (
        <Satir key={kalem.anahtar} kalem={kalem} />
      ))}
    </ListeGrup>
  );
}
