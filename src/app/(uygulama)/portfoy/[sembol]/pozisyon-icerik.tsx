"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { KURUMSAL_TIPLER, KurumsalAksiyonSheet } from "@/components/form/kurumsal-aksiyon-sheet";
import { LotEylemSheet } from "@/components/form/lot-eylem-sheet";
import { type SabitEnstruman, YatirimEkleSheet } from "@/components/form/yatirim-ekle-sheet";
import { AlanGrafik } from "@/components/grafik/alan-grafik";
import { Ikon } from "@/components/ikon";
import { useAksiyon } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import { delta, tarih, tarihUzun, tl, tlFiyat, tlIsaretli, yuzde } from "@/lib/bicimle";
import { type FiyatNoktasi, fiyatPeriyotlari } from "@/lib/deger-serisi";
import { PORTFOY_PERIYOTLARI, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
import {
  KURUMSAL_ADI,
  kurumsalAksiyonlar,
  LOT_ISLEM_ADI,
  type Lot,
  lotTutari,
  type Pozisyon,
  VARLIK_SINIFI_ADI,
  VARLIK_SINIFI_IKONU,
} from "@/lib/portfoy-veri";

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

/** The transaction direction is given in text; colour is only a hint (WCAG 1.4.1). */
const LOT_TONU = { alis: "notr", satis: "uyari", temettu: "pozitif" } as const;

function Deger({
  etiket,
  deger,
  renk,
  alt,
}: {
  etiket: string;
  deger: string;
  renk?: string;
  alt?: string;
}) {
  return (
    <div>
      <dt className="text-footnote text-[var(--label-2)]">{etiket}</dt>
      <dd className="num text-callout font-[590]" style={renk ? { color: renk } : undefined}>
        {deger}
      </dd>
      {alt && <dd className="text-caption-1 text-[var(--label-3)]">{alt}</dd>}
    </div>
  );
}

export function PozisyonIcerik({
  pozisyon,
  lotlar: hamLotlar,
  fiyatNoktalari,
  kapali,
}: {
  pozisyon: Pozisyon;
  lotlar: readonly Lot[];
  fiyatNoktalari: readonly FiyatNoktasi[];
  kapali: boolean;
}) {
  const ac = useAksiyon();
  const router = useRouter();

  const [periyot, setPeriyot] = useState<PortfoyPeriyot>("aylik");
  const [kurumsalAcik, setKurumsalAcik] = useState(false);
  const [lotEkleAcik, setLotEkleAcik] = useState(false);
  const [secilenLot, setSecilenLot] = useState<Lot | null>(null);

  const seriler = useMemo(() => fiyatPeriyotlari(fiyatNoktalari), [fiyatNoktalari]);
  const lotlar = useMemo(
    () => [...hamLotlar].sort((a, b) => a.tarih.localeCompare(b.tarih)).reverse(),
    [hamLotlar],
  );

  const aksiyonlar = kurumsalAksiyonlar.filter((k) => k.sembol === pozisyon.sembol);
  const kurumsalVar = KURUMSAL_TIPLER[pozisyon.sinif].length > 0;
  const kzDelta = pozisyon.kz === null ? null : delta(pozisyon.kz);
  const realizeDelta = pozisyon.realizeKz === undefined ? null : delta(pozisyon.realizeKz);
  const veri = seriler?.[periyot];
  const hucreSayisi = 5 + (kapali ? 0 : 1) + (realizeDelta ? 1 : 0);

  const sabitEnstruman: SabitEnstruman | undefined =
    pozisyon.sinif === "hisse" || pozisyon.sinif === "fon"
      ? { ana: pozisyon.sinif, sembol: pozisyon.sembol, ad: pozisyon.ad }
      : undefined;

  const lotEkle = () => {
    if (sabitEnstruman) setLotEkleAcik(true);
    else ac("yatirim");
  };

  return (
    <Sayfa
      baslik={pozisyon.sembol}
      geri={{ href: "/portfoy", etiket: "Portföy" }}
      ekleButonu={false}
      aksiyon={
        <Buton boy="sm" onClick={lotEkle}>
          <Ikon ad="plus" />
          Lot ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        <Kart className="flex flex-col md:col-span-12">
          {kapali ? (
            <Metrik etiket="Gerçekleşen kâr/zarar" deger={pozisyon.realizeKz ?? 0n} />
          ) : (
            <Metrik
              etiket={pozisyon.deger === null ? "Toplam maliyet" : "Piyasa değeri"}
              deger={pozisyon.deger ?? pozisyon.maliyet}
              fark={pozisyon.kz ?? undefined}
              farkOran={pozisyon.kzOran ?? undefined}
            />
          )}

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <span
              aria-hidden
              className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-[var(--fill-3)]"
            >
              <Ikon ad={VARLIK_SINIFI_IKONU[pozisyon.sinif]} boy={12} />
            </span>
            {pozisyon.ad} · {VARLIK_SINIFI_ADI[pozisyon.sinif]}
            {kapali && <Rozet>Pozisyon kapandı</Rozet>}
            {pozisyon.fiyatTarihi ? (
              <Rozet>fiyat {tarih(pozisyon.fiyatTarihi)}</Rozet>
            ) : (
              <Rozet ton="negatif">Bugünkü fiyat yok</Rozet>
            )}
          </p>
          {pozisyon.not && (
            <p className="mt-1 text-footnote text-[var(--label-3)]">{pozisyon.not}</p>
          )}

          <dl
            className={`mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 ${
              hucreSayisi === 7 ? "lg:grid-cols-7" : "lg:grid-cols-6"
            }`}
          >
            <Deger
              etiket="Adet"
              deger={`${pozisyon.adet.toLocaleString("tr-TR")} ${pozisyon.birim}`}
              alt={`${pozisyon.lotSayisi} kayıt`}
            />
            <Deger
              etiket="Ortalama maliyet"
              deger={kapali ? "—" : tlFiyat(pozisyon.ortMaliyet)}
              alt={kapali ? "elde adet yok" : "komisyon dâhil"}
            />
            <Deger
              etiket="Son fiyat"
              deger={pozisyon.sonFiyat === null ? "—" : tlFiyat(pozisyon.sonFiyat)}
              alt={pozisyon.fiyatTarihi ? tarih(pozisyon.fiyatTarihi) : "çekilemedi"}
            />
            <Deger etiket="Toplam maliyet" deger={tl(pozisyon.maliyet)} />
            {!kapali && (
              <Deger
                etiket="Realize olmamış K/Z"
                deger={
                  kzDelta && pozisyon.kz !== null ? `${kzDelta.ok} ${tlIsaretli(pozisyon.kz)}` : "—"
                }
                renk={kzDelta ? DELTA_RENK[kzDelta.yon] : undefined}
                alt={pozisyon.kzOran === null ? "fiyat yok" : yuzde(pozisyon.kzOran)}
              />
            )}
            {realizeDelta && pozisyon.realizeKz !== undefined && (
              <Deger
                etiket="Gerçekleşen K/Z"
                deger={`${realizeDelta.ok} ${tlIsaretli(pozisyon.realizeKz)}`}
                renk={DELTA_RENK[realizeDelta.yon]}
                alt="satışlardan"
              />
            )}
            <Deger
              etiket="Temettü"
              deger={tl(pozisyon.temettu)}
              alt={pozisyon.temettu === 0n ? "hiç alınmadı" : "gelir olarak sayılmaz"}
            />
          </dl>

          {veri ? (
            <>
              <SegmentliKontrol
                etiket="Fiyat geçmişi aralığı"
                secenekler={PORTFOY_PERIYOTLARI}
                deger={periyot}
                degistir={setPeriyot}
                className="mt-5 max-w-sm"
              />
              <p className="mt-3 text-footnote text-[var(--label-2)]">
                Günlük kapanış · {veri.aciklama}.
              </p>
              <div className="mt-2">
                <AlanGrafik
                  veri={veri.seri}
                  seriAdi={`${pozisyon.sembol} birim fiyat`}
                  renk="var(--seri-blue)"
                  etiketUzunlugu={veri.etiketUzunlugu}
                />
              </div>
            </>
          ) : (
            <div className="mt-5 rounded-ios-md bg-[var(--fill-3)]">
              <BosDurum
                ikon={<Ikon ad="triangle-warning" boy={32} />}
                baslik="Fiyat geçmişi çizilemiyor"
                aciklama={
                  pozisyon.sonFiyat === null
                    ? "Bu sembolün güncel fiyatı çekilemedi. Eksik günü elle girersen hem geçmiş hem değerleme yerine oturur — 1:1 varsayılmaz."
                    : "Şimdilik tek kapanış var. Grafik ikinci günün fiyatı geldiğinde çizilir."
                }
              />
            </div>
          )}
        </Kart>

        {/* Lot ledger */}
        <ListeGrup
          baslik="Lotlar"
          baslikYeri="kartta"
          aksiyon={
            <Buton boy="sm" gorunum="renkli" onClick={lotEkle}>
              <Ikon ad="plus" />
              Ekle
            </Buton>
          }
          dipnot="Ağırlıklı ortalama maliyet bu satırlardan hesaplanır: alış maliyeti ve adedi artırır, satış ikisini de oransal düşürür, temettü maliyete dokunmaz. FIFO değil — vergi hesabı yapılmıyor."
          className="md:col-span-12 lg:col-span-6 lg:self-start"
        >
          {lotlar.map((lot) => (
            <ListeSatir
              key={lot.id}
              tiklanabilir
              chevronlu
              onClick={() => setSecilenLot(lot)}
              sag={
                <span className="num text-right text-body font-[590] text-[var(--label)]">
                  {lot.islem === "alis" ? "−" : "+"}
                  {tl(lotTutari(lot))}
                </span>
              }
            >
              <span className="flex min-w-0 items-center gap-2">
                <Rozet ton={LOT_TONU[lot.islem]}>{LOT_ISLEM_ADI[lot.islem]}</Rozet>
                <span className="num min-w-0 truncate text-body">
                  {lot.islem === "temettu"
                    ? tarihUzun(lot.tarih)
                    : `${lot.adet.toLocaleString("tr-TR")} ${pozisyon.birim} × ${tlFiyat(lot.birimFiyat ?? 0n)}`}
                </span>
              </span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                {lot.islem === "temettu" ? "" : `${tarihUzun(lot.tarih)} · `}
                {lot.kurum ?? "—"}
                {lot.komisyon > 0n ? ` · komisyon ${tl(lot.komisyon)}` : ""}
                {lot.not ? ` · ${lot.not}` : ""}
              </span>
            </ListeSatir>
          ))}
        </ListeGrup>

        <div className="flex flex-col gap-6 md:col-span-12 lg:col-span-6 lg:self-start">
          {kurumsalVar && (
            <ListeGrup
              baslik="Kurumsal aksiyonlar"
              baslikYeri="kartta"
              aksiyon={
                <Buton boy="sm" gorunum="renkli" onClick={() => setKurumsalAcik(true)}>
                  <Ikon ad="plus" />
                  Ekle
                </Buton>
              }
              dipnot="Bedelsiz, bedelli ve split adedi değiştirir. Bu kayıtları saklama yakında geliyor; o zamana kadar böyle bir olaydan sonra adet ve değer eksik görünür."
            >
              {aksiyonlar.length === 0 ? (
                <ListeSatir chevronlu={false}>
                  <span className="block text-body text-[var(--label-2)]">Kayıt yok</span>
                  <span className="block text-footnote text-[var(--label-3)]">
                    {pozisyon.sembol} için bedelsiz, bedelli ya da split girilmemiş.
                  </span>
                </ListeSatir>
              ) : (
                aksiyonlar.map((k) => (
                  <ListeSatir
                    key={k.id}
                    chevronlu={false}
                    sag={
                      <span className="num text-subhead text-[var(--label-2)]">
                        {k.oran === null ? "—" : `%${(k.oran * 100).toLocaleString("tr-TR")}`}
                      </span>
                    }
                  >
                    <span className="block text-body font-[590]">{KURUMSAL_ADI[k.tip]}</span>
                    <span className="block truncate text-footnote text-[var(--label-2)]">
                      {tarihUzun(k.tarih)} · {k.aciklama}
                    </span>
                  </ListeSatir>
                ))
              )}
            </ListeGrup>
          )}

          <ListeGrup
            baslik="Fiyat ve kaynak"
            baslikYeri="kartta"
            dipnot="Fiyat yanlış geldiğinde hangi kurumu sorgulayacağını bilmen gerekiyor; 'otomatik' demek yetmiyor."
          >
            <ListeSatir
              href="/ayarlar/enstrumanlar"
              sol={
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                >
                  <Ikon ad="list" boy={16} />
                </span>
              }
            >
              <span className="block text-body">Enstrüman ayarları</span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                {pozisyon.sembol} için fiyat kaynağını gör ve değiştir
              </span>
            </ListeSatir>

            <ListeSatir
              href="/ayarlar/fiyatlar"
              sol={
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                >
                  <Ikon ad="coins" boy={16} />
                </span>
              }
              sag={
                pozisyon.fiyatTarihi === null ? <Rozet ton="negatif">Eksik gün var</Rozet> : null
              }
            >
              <span className="block text-body">Manuel fiyat girişi</span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                Elle girilen fiyat o tarih için otoriterdir, cron ezmez
              </span>
            </ListeSatir>
          </ListeGrup>
        </div>
      </div>

      {kurumsalVar && kurumsalAcik && (
        <KurumsalAksiyonSheet acik kapat={() => setKurumsalAcik(false)} pozisyon={pozisyon} />
      )}

      {sabitEnstruman && lotEkleAcik && (
        <YatirimEkleSheet acik kapat={() => setLotEkleAcik(false)} sabit={sabitEnstruman} />
      )}

      {secilenLot && (
        <LotEylemSheet
          acik
          lot={secilenLot}
          birim={pozisyon.birim}
          sinif={pozisyon.sinif}
          kapat={() => setSecilenLot(null)}
          silindi={() => {
            if (lotlar.length <= 1) router.replace("/portfoy");
          }}
        />
      )}
    </Sayfa>
  );
}
