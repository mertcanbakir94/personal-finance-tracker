"use client";

import { Ikon } from "@/components/ikon";
import { useAksiyon } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { GRUP_ADI, type HesapGrubu } from "@/config/taksonomi";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";

/**
 * Grup sırası: önce elindeki para, sonra değer saklayan varlıklar, en sonda
 * borç. Net servetin okunma sırasıyla aynı — kullanıcı iki ekranda aynı
 * zihinsel sırayı görüyor.
 */
const SIRA: readonly HesapGrubu[] = ["cuzdan", "yatirim", "gider"];

const DIPNOT: Record<HesapGrubu, string> = {
  cuzdan: "Boşta duran TL — vadesiz hesap ve nakit.",
  yatirim: "Değer saklayan varlıklar. Fiyatları enstrüman ayarlarından gelir.",
  gider: "Borçlanma araçları. Net servete negatif girerler.",
};

/**
 * Hesap yönetimi — ekle, düzenle, arşivle.
 *
 * 🔴 Silme YOK, arşivleme var. Bir hesabı silmek geçmiş hareketlerini de
 * götürür; geçmiş net servet eğrisi o an geriye dönük değişir ve kullanıcı
 * "dün 2 milyondu, bugün neden 1,8?" diye bakakalır. Arşivlenen hesap
 * listeden çıkar, geçmişte kalır.
 */
export default function HesapAyarlariSayfasi() {
  const ac = useAksiyon();

  const aktif = hesaplar.filter((h) => h.netDegereDahil);
  const arsivde = hesaplar.filter((h) => !h.netDegereDahil);

  return (
    <Sayfa
      baslik="Hesaplar"
      geri={{ href: "/ayarlar", etiket: "Ayarlar" }}
      ekleButonu={false}
      aksiyon={
        <Buton boy="sm" onClick={() => ac()}>
          <Ikon ad="plus" />
          Ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-6">
        {SIRA.map((grup) => {
          const grubunHesaplari = aktif.filter((h) => h.grup === grup);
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
                      {/*
                        Snapshot tarihi bakiyenin ALTINDA: "bunu güncellemiş
                        miydim?" sorusu tam da bakiyeye bakarken doğuyor, ayrı
                        bir ekranda değil.
                      */}
                      <span className="block text-caption-1 text-[var(--label-3)]">
                        {tarih(hesap.sonSnapshot)}
                      </span>
                    </span>
                  }
                >
                  <span className="block truncate text-body">{hesap.ad}</span>
                  <span className="block truncate text-footnote text-[var(--label-2)]">
                    {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                    {hesap.paraBirimi !== "TRY" && ` · ${hesap.paraBirimi}`}
                  </span>
                </ListeSatir>
              ))}
            </ListeGrup>
          );
        })}

        <ListeGrup
          baslik="Arşiv"
          dipnot="Arşivlenen hesaplar net servete girmez ama geçmişleri korunur — kapanan bir hesabı silmek geçmiş eğriyi geriye dönük bozardı."
        >
          {arsivde.length === 0 ? (
            <p className="px-5 text-subhead text-[var(--label-2)]">Arşivlenmiş hesabın yok.</p>
          ) : (
            arsivde.map((hesap) => (
              <ListeSatir
                key={hesap.id}
                href={`/hesap/${hesap.id}`}
                sol={
                  <Ikon
                    ad={HESAP_TIPI_IKONU[hesap.tip]}
                    boy={18}
                    className="shrink-0 text-[var(--label-3)]"
                  />
                }
                sag={<Rozet>Arşivde</Rozet>}
              >
                <span className="block truncate text-body text-[var(--label-2)]">{hesap.ad}</span>
                <span className="block truncate text-footnote text-[var(--label-3)]">
                  {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                </span>
              </ListeSatir>
            ))
          )}
        </ListeGrup>
      </div>
    </Sayfa>
  );
}
