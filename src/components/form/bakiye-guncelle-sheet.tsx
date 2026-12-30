"use client";

import { type KeyboardEvent, useMemo, useState } from "react";
import { Ikon } from "@/components/ikon";
import { useGercekHesaplar, useOrnekVeri } from "@/components/layout/kabuk";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Sheet } from "@/components/ui/sheet";
import { bakiyeGuncelle } from "@/features/hesaplar/actions";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";
import { paraGirisiniIsle, paraKurusa, paraTamamla } from "@/lib/para-girisi";

/** Monthly balance update for all accounts in one sheet. */
export function BakiyeGuncelleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const ornekVeri = useOrnekVeri();
  const gercekHesaplar = useGercekHesaplar()
    .map(kayittanHesap)
    .filter((h) => h.tip !== "hisse" && h.tip !== "yatirim_fonu" && h.paraBirimi === "TRY");
  const gorunenHesaplar = gercekHesaplar.length > 0 ? gercekHesaplar : ornekVeri ? hesaplar : [];

  const [degerler, setDegerler] = useState<Record<string, string>>({});
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const dolduruldu = useMemo(
    () => Object.values(degerler).filter((v) => v.trim() !== "").length,
    [degerler],
  );

  const maskele = (el: HTMLInputElement, id: string, imlec: number) => {
    const sonuc = paraGirisiniIsle(el.value, imlec);
    setDegerler((d) => ({ ...d, [id]: sonuc.metin }));
    requestAnimationFrame(() => el.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  const tusaBas = (olay: KeyboardEvent<HTMLInputElement>, sira: number, id: string) => {
    if (olay.key === "." || olay.key === "Decimal") {
      olay.preventDefault();
      const el = olay.currentTarget;
      const bas = el.selectionStart ?? el.value.length;
      const son = el.selectionEnd ?? bas;
      const sonuc = paraGirisiniIsle(`${el.value.slice(0, bas)},${el.value.slice(son)}`, bas + 1);
      setDegerler((d) => ({ ...d, [id]: sonuc.metin }));
      requestAnimationFrame(() => el.setSelectionRange(sonuc.imlec, sonuc.imlec));
      return;
    }
    if (olay.key !== "Enter") return;
    olay.preventDefault();
    const sonraki = document.querySelector<HTMLInputElement>(`[data-bakiye-sira="${sira + 1}"]`);
    if (sonraki) sonraki.focus();
    else olay.currentTarget.blur();
  };

  const tamamla = (id: string) => {
    setDegerler((d) => ({ ...d, [id]: paraTamamla(d[id] ?? "") }));
  };

  const kaydet = async () => {
    const gercekIdler = new Set(gercekHesaplar.map((h) => h.id));
    const girdiler = Object.entries(degerler)
      .filter(([id, metin]) => gercekIdler.has(id) && metin.trim() !== "")
      .map(([id, metin]) => ({ hesapId: id, kurusMetni: (paraKurusa(metin) ?? 0n).toString() }));

    if (girdiler.length === 0) {
      kapat();
      return;
    }

    setKaydediliyor(true);
    setHata(null);

    const sonuc = await bakiyeGuncelle(girdiler).catch(() => ({
      hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.",
    }));

    setKaydediliyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapat();
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Bakiye güncelle">
      {gorunenHesaplar.length === 0 ? (
        <BosDurum
          ikon={<Ikon ad="bank" boy={40} />}
          baslik="Güncellenecek hesap yok"
          aciklama="Önce bir hesap ekle. Bakiye güncelleme, var olan hesapları gerçekle hizalamak içindir."
        />
      ) : (
        <>
          <p className="mx-1 mb-3 text-footnote text-[var(--label-2)]">
            Yalnızca değişenleri gir. Dokunmadığın hesap atlanır, eski tutarı korunur. Kartta güncel
            borcu yaz.
          </p>

          <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
            {gorunenHesaplar.map((h, i) => {
              const borc = h.grup === "gider";
              return (
                <li
                  key={h.id}
                  className="flex min-h-[60px] items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-2.5 last:border-b-0"
                >
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                  >
                    <Ikon ad={HESAP_TIPI_IKONU[h.tip]} boy={16} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <label htmlFor={`bakiye-${h.id}`} className="block truncate text-body">
                      {h.ad}
                    </label>
                    <span className="num block truncate text-footnote text-[var(--label-2)]">
                      {tarih(h.sonSnapshot)} ·{" "}
                      {borc && h.bakiye <= 0n ? `borç ${tl(-h.bakiye)}` : tl(h.bakiye)}
                    </span>
                  </span>

                  <span className="relative shrink-0">
                    <input
                      id={`bakiye-${h.id}`}
                      data-bakiye-sira={i}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={borc ? "borç" : "—"}
                      value={degerler[h.id] ?? ""}
                      onChange={(o) =>
                        maskele(o.currentTarget, h.id, o.currentTarget.selectionStart ?? 0)
                      }
                      onKeyDown={(o) => tusaBas(o, i, h.id)}
                      onBlur={() => tamamla(h.id)}
                      aria-label={borc ? `${h.ad} güncel borç` : `${h.ad} yeni bakiye`}
                      className="num h-11 w-[152px] rounded-ios-md bg-[var(--fill-3)] pl-9 pr-3 text-[17px] text-[var(--label)] transition-colors duration-[var(--sure-hizli)] placeholder:text-[var(--label-3)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[17px] text-[var(--label-3)]"
                    >
                      ₺
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4">
            {hata !== null && (
              <p role="alert" className="mb-3 text-footnote text-[var(--red-metin)]">
                {hata}
              </p>
            )}

            <Buton
              boy="lg"
              className="w-full"
              disabled={dolduruldu === 0 || kaydediliyor}
              onClick={kaydet}
            >
              {kaydediliyor
                ? "Kaydediliyor…"
                : dolduruldu === 0
                  ? "Bakiye gir"
                  : `${dolduruldu} hesabı kaydet`}
            </Buton>
          </div>
        </>
      )}
    </Sheet>
  );
}
