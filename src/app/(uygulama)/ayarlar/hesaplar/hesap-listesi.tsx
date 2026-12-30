"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { GRUP_ADI, type HesapGrubu } from "@/config/taksonomi";
import { hesapArsivle } from "@/features/hesaplar/actions";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";

/** Group order: cash first, then assets, then debt. */
const SIRA: readonly HesapGrubu[] = ["cuzdan", "yatirim", "gider"];

const DIPNOT: Record<HesapGrubu, string> = {
  cuzdan: "Boşta duran ₺ — banka hesapların. Toplamı Cüzdan sekmesinde.",
  yatirim: "Değer saklayan varlıklar. Fiyatları enstrüman ayarlarından gelir.",
  gider: "Borçlanma araçları. Net servete negatif girerler.",
};

/** Account management. Accounts are archived, not deleted, so the net worth history stays intact. */
export function HesapListesi({
  kayitlar,
  arsiv,
}: {
  kayitlar: readonly HesapKaydi[];
  /** Accounts with `aktif = false`, listed so they can be restored. */
  arsiv: readonly HesapKaydi[];
}) {
  const ac = useAksiyon();
  const bildir = useBildirim();
  /* Tracks the row being restored, so only that button is disabled. */
  const [donen, setDonen] = useState<string | null>(null);

  const geriAl = async (hesapId: string, ad: string) => {
    setDonen(hesapId);
    const sonuc = await hesapArsivle(hesapId, false);
    setDonen(null);

    bildir(
      sonuc.hata === undefined
        ? { ton: "basari", baslik: "Hesap geri alındı", aciklama: `${ad} yeniden listelerde.` }
        : { ton: "hata", baslik: "Geri alınamadı", aciklama: sonuc.hata },
    );
  };

  const ornekVeri = useOrnekVeri();
  const gorunenHesaplar =
    kayitlar.length > 0 ? kayitlar.map(kayittanHesap) : ornekVeri ? hesaplar : [];

  return (
    <Sayfa
      baslik="Hesaplar"
      geri={{ href: "/ayarlar", etiket: "Ayarlar" }}
      ekleButonu={false}
      aksiyon={
        /* Opens the account flow directly instead of the full add menu. */
        <Buton boy="sm" onClick={() => ac("hesap")}>
          <Ikon ad="plus" />
          Hesap ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-6">
        {gorunenHesaplar.length === 0 && (
          <ListeGrup>
            <BosDurum
              ikon={<Ikon ad="bank" boy={40} />}
              baslik="Henüz hesap yok"
              aciklama="Banka hesabı, yatırım ya da kredi kartı ekle; bakiyeler ve aylık değişimleri burada listelenir."
              eylem={
                <Buton onClick={() => ac("hesap")}>
                  <Ikon ad="plus" />
                  Hesap ekle
                </Buton>
              }
            />
          </ListeGrup>
        )}

        {SIRA.map((grup) => {
          const grubunHesaplari = gorunenHesaplar.filter((h) => h.grup === grup);
          if (grubunHesaplari.length === 0) return null;

          return (
            <ListeGrup key={grup} baslik={GRUP_ADI[grup]} dipnot={DIPNOT[grup]}>
              {grubunHesaplari.map((hesap) => (
                <ListeSatir
                  key={hesap.id}
                  href={`/hesap/${hesap.id}`}
                  sol={
                    <Ikon
                      ad={HESAP_TIPI_IKONU[hesap.tip]}
                      boy={18}
                      className="shrink-0 text-[var(--label-2)]"
                    />
                  }
                  sag={
                    <span className="text-right">
                      <span className="num block text-body text-[var(--label)]">
                        {tl(hesap.bakiye)}
                      </span>
                      <span className="block text-caption-1 text-[var(--label-3)]">
                        {tarih(hesap.sonSnapshot)}
                      </span>
                    </span>
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-body">{hesap.ad}</span>
                    {/* Accounts excluded from net worth are labelled. */}
                    {!hesap.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                  </span>
                  <span className="block truncate text-footnote text-[var(--label-2)]">
                    {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                    {hesap.paraBirimi !== "TRY" && ` · ${hesap.paraBirimi}`}
                  </span>
                </ListeSatir>
              ))}
            </ListeGrup>
          );
        })}

        {arsiv.length > 0 && (
          <ListeGrup
            baslik="Arşiv"
            dipnot="Kapatılmış hesaplar. Bakiye geçmişleri duruyor; geri aldığında listelere ve net servete dönerler."
          >
            {arsiv.map((kayit) => {
              const hesap = kayittanHesap(kayit);
              return (
                <ListeSatir
                  key={hesap.id}
                  chevronlu={false}
                  sol={
                    <Ikon
                      ad={HESAP_TIPI_IKONU[hesap.tip]}
                      boy={18}
                      className="shrink-0 text-[var(--label-3)]"
                    />
                  }
                  sag={
                    <Buton
                      gorunum="renkli"
                      boy="sm"
                      disabled={donen !== null}
                      onClick={() => void geriAl(hesap.id, hesap.ad)}
                    >
                      {donen === hesap.id ? "Alınıyor…" : "Geri al"}
                    </Buton>
                  }
                >
                  <span className="block truncate text-body text-[var(--label-2)]">{hesap.ad}</span>
                  <span className="block truncate text-footnote text-[var(--label-3)]">
                    {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                  </span>
                </ListeSatir>
              );
            })}
          </ListeGrup>
        )}
      </div>
    </Sayfa>
  );
}
