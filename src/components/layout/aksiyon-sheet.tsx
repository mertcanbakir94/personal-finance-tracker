"use client";

import { BakiyeGuncelleSheet } from "@/components/form/bakiye-guncelle-sheet";
import { GelirEkleSheet } from "@/components/form/gelir-ekle-sheet";
import { GiderEkleSheet } from "@/components/form/gider-ekle-sheet";
import { HesapEkleSheet } from "@/components/form/hesap-ekle-sheet";
import { KrediKartiEkleSheet } from "@/components/form/kredi-karti-ekle-sheet";
import { NakitEkleSheet } from "@/components/form/nakit-ekle-sheet";
import { YatirimEkleSheet } from "@/components/form/yatirim-ekle-sheet";
import { Ikon } from "@/components/ikon";
import { Sheet } from "@/components/ui/sheet";
import { SURUM } from "@/config/navigasyon";
import {
  EKLE_BOLUM_ADI,
  EKLE_KATEGORILERI,
  type EkleAnahtari,
  type EkleBolumu,
} from "@/config/taksonomi";

/** `secim` shows the category list; the other values open a flow directly. */
export type AksiyonHedef = "secim" | EkleAnahtari | "bakiye";

const gorunenler = EKLE_KATEGORILERI.filter((k) => k.gelir <= SURUM);

const BOLUM_SIRASI: readonly EkleBolumu[] = ["hareket", "hesap"];

export function AksiyonSheet({
  hedef,
  degistir,
}: {
  hedef: AksiyonHedef | null;
  degistir: (hedef: AksiyonHedef | null) => void;
}) {
  const kapat = () => degistir(null);

  return (
    <>
      <Sheet acik={hedef === "secim"} kapat={kapat} baslik="Ekle">
        <div className="flex flex-col gap-4">
          {BOLUM_SIRASI.map((bolum) => {
            const satirlar = gorunenler.filter((k) => k.bolum === bolum);
            if (satirlar.length === 0) return null;

            return (
              <section key={bolum}>
                <h3 className="mb-1.5 px-4 text-footnote text-[var(--label-2)]">
                  {EKLE_BOLUM_ADI[bolum]}
                </h3>
                <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
                  {satirlar.map(({ anahtar, etiket, aciklama, ikon, tile }) => (
                    <li key={anahtar}>
                      <button
                        type="button"
                        onClick={() => degistir(anahtar)}
                        className="flex min-h-[60px] w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-3 text-left transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
                      >
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center rounded-[9px] text-white"
                          style={{ background: tile }}
                        >
                          <Ikon ad={ikon} boy={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-body font-[590]">{etiket}</span>
                          <span className="block text-footnote text-[var(--label-2)]">
                            {aciklama}
                          </span>
                        </span>
                        <Ikon
                          ad="angle-right"
                          boy={14}
                          className="shrink-0 text-[var(--label-3)]"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </Sheet>

      {hedef === "gelir" && (
        <GelirEkleSheet acik kapat={kapat} cuzdanEkle={() => degistir("hesap")} />
      )}

      {hedef === "gider" && (
        <GiderEkleSheet
          acik
          kapat={kapat}
          kartEkle={() => degistir("kredi_karti")}
          cuzdanEkle={() => degistir("hesap")}
        />
      )}

      {hedef === "yatirim" && <YatirimEkleSheet acik kapat={kapat} />}

      {hedef === "nakit" && (
        <NakitEkleSheet acik kapat={kapat} hesapEkle={() => degistir("hesap")} />
      )}

      {hedef === "hesap" && <HesapEkleSheet acik kapat={kapat} />}

      {hedef === "kredi_karti" && <KrediKartiEkleSheet acik kapat={kapat} />}

      {hedef === "bakiye" && <BakiyeGuncelleSheet acik kapat={kapat} />}
    </>
  );
}
