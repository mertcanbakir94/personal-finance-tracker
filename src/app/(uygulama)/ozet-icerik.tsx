"use client";

import { Fragment, type ReactNode, useMemo, useState } from "react";
import { AlanGrafik } from "@/components/grafik/alan-grafik";
import { CiftCizgi } from "@/components/grafik/cift-cizgi";
import { Donut } from "@/components/grafik/donut";
import { GrafikKart } from "@/components/grafik/grafik-kart";
import { Sparkline } from "@/components/grafik/sparkline";
import { YiginBar } from "@/components/grafik/yigin-bar";
import { Ikon } from "@/components/ikon";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { NetServetKart } from "@/components/net-servet/net-servet-kart";
import { PiyasaKart } from "@/components/piyasa/piyasa-kart";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import { type OzetWidgetId, widgetTanimi } from "@/config/ozet-widgetlari";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import type { TazelikSatiri } from "@/features/yatirimlar/tipler";
import { delta, gorelizaman, tarih, tl, tlFiyatKisa, tlIsaretli, yuzde } from "@/lib/bicimle";
import { type DegerNoktasi, degerPeriyotlari } from "@/lib/deger-serisi";
import {
  ayristirma,
  ayristirmaSerileri,
  HESAP_TIPI_IKONU,
  hesaplar,
  reelGetiri,
  tazelik,
} from "@/lib/ornek-veri";
import { topla } from "@/lib/para";
import type { PiyasaSonucu } from "@/lib/piyasa/tipler";
import { PORTFOY_PERIYOTLARI, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
import { DAGILIM_ADI, type Pozisyon, pozisyonlar } from "@/lib/portfoy-veri";

export type OzetDurum = "dolu" | "bos" | "yukleniyor";

/** Skeleton that keeps the layout stable while loading. */
function Iskelet({ yukseklik }: { yukseklik: number }) {
  return (
    <div
      aria-hidden
      className="animate-pulse rounded-ios-lg bg-[var(--bg-card)]"
      style={{ height: yukseklik }}
    />
  );
}

function BosKart({
  id,
  eylem,
  className,
}: {
  id: OzetWidgetId;
  eylem?: ReactNode;
  className?: string;
}) {
  const w = widgetTanimi(id);
  return (
    <GrafikKart baslik={w.ad} className={className}>
      <BosDurum
        ikon={<Ikon ad={w.ikon} boy={40} />}
        baslik={w.bosBaslik}
        aciklama={w.bosAciklama}
        eylem={eylem}
      />
    </GrafikKart>
  );
}

const ROZET_TONU = { taze: "pozitif", bayat: "uyari", eksik: "negatif" } as const;
const ROZET_METNI = { taze: "Güncel", bayat: "Bayat", eksik: "Eksik" } as const;

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

export function OzetIcerik({
  durum,
  piyasa,
  sira,
  hesapKayitlari,
  pozisyonKayitlari,
  tazelikKayitlari,
  netServetNoktalari,
}: {
  durum: OzetDurum;
  piyasa: PiyasaSonucu;
  sira: readonly OzetWidgetId[];
  hesapKayitlari: readonly HesapKaydi[];
  pozisyonKayitlari: readonly Pozisyon[];
  tazelikKayitlari: readonly TazelikSatiri[];
  netServetNoktalari: readonly DegerNoktasi[];
}) {
  const ac = useAksiyon();
  const ornekVeri = useOrnekVeri();

  const [netPeriyot, setNetPeriyot] = useState<PortfoyPeriyot>("aylik");
  const netPeriyotlar = useMemo(() => degerPeriyotlari(netServetNoktalari), [netServetNoktalari]);
  const netVeri = netPeriyotlar[netPeriyot];
  const netEgriVar = netServetNoktalari.length >= 2;

  const gercekHesaplar = hesapKayitlari.map(kayittanHesap);
  const gorunenHesaplar = gercekHesaplar.length > 0 ? gercekHesaplar : ornekVeri ? hesaplar : [];

  const netDegereGirenler = gercekHesaplar.filter((h) => h.netDegereDahil);

  const sonGuncelleme = netDegereGirenler.reduce(
    (enSon, h) => (h.sonSnapshot > enSon ? h.sonSnapshot : enSon),
    netDegereGirenler[0]?.sonSnapshot ?? "",
  );

  const gorunenPozisyonlar =
    pozisyonKayitlari.length > 0 ? pozisyonKayitlari : ornekVeri ? pozisyonlar : [];
  const gorunenTazelik = tazelikKayitlari.length > 0 ? tazelikKayitlari : ornekVeri ? tazelik : [];
  const gorunenDagilim = hesapKayitlari
    .filter((h) => h.grup === "yatirim" && h.netDegereDahil && Number(h.bakiyeKurus) > 0)
    .map((h) => ({ ad: DAGILIM_ADI[h.tip], deger: Number(h.bakiyeKurus) }))
    .sort((a, b) => b.deger - a.deger);
  const dagilimFiyatTarihi = tazelikKayitlari
    .map((t) => t.sonGuncelleme)
    .filter((t): t is string => t !== null)
    .sort()[0];
  const gorunenAyristirma = ornekVeri ? ayristirma : [];
  const gorunenReel = ornekVeri ? reelGetiri : [];

  if (durum === "bos") {
    return (
      <BosDurum
        ikon={<Ikon ad="piggy-bank" boy={44} />}
        baslik="Henüz hesap eklemedin"
        aciklama="İlk hesabını ekle, net servetini görmeye başla."
        eylem={
          <Buton boy="lg" onClick={() => ac("hesap")}>
            <Ikon ad="plus" />
            İlk hesabını ekle
          </Buton>
        }
      />
    );
  }

  if (durum === "yukleniyor") {
    return (
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        <div className="md:col-span-12 lg:col-span-6">
          <Iskelet yukseklik={360} />
        </div>
        <div className="md:col-span-12 lg:col-span-6">
          <Iskelet yukseklik={360} />
        </div>
        <div className="md:col-span-12 lg:col-span-6">
          <Iskelet yukseklik={300} />
        </div>
        <div className="md:col-span-12 lg:col-span-6">
          <Iskelet yukseklik={300} />
        </div>
      </div>
    );
  }

  const kartlar: Record<OzetWidgetId, ReactNode> = {
    "net-servet":
      gorunenHesaplar.length === 0 ? (
        <BosKart
          id="net-servet"
          className="md:col-span-12 lg:col-span-6"
          eylem={
            <Buton boy="lg" onClick={() => ac("hesap")}>
              <Ikon ad="plus" />
              İlk hesabını ekle
            </Buton>
          }
        />
      ) : gercekHesaplar.length > 0 ? (
        <Kart className="flex flex-col md:col-span-12 lg:col-span-6">
          <Metrik
            etiket="Net servet"
            deger={topla(...netDegereGirenler.map((h) => h.bakiye))}
            fark={netEgriVar ? netVeri.fark : topla(...netDegereGirenler.map((h) => h.fark))}
            farkOran={netEgriVar ? netVeri.farkOrani : undefined}
          />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <Ikon ad="clock" boy={12} />
            {netEgriVar
              ? `${netVeri.aciklama} · ${netDegereGirenler.length} hesap`
              : `${netDegereGirenler.length} hesap · son güncelleme ${tarih(sonGuncelleme)}`}
          </p>

          {netEgriVar ? (
            <>
              <SegmentliKontrol
                etiket="Zaman aralığı"
                secenekler={PORTFOY_PERIYOTLARI}
                deger={netPeriyot}
                degistir={setNetPeriyot}
                className="mt-4 max-w-sm"
              />
              <div className="mt-4 flex flex-1 flex-col">
                <AlanGrafik
                  veri={netVeri.seri}
                  seriAdi="Net servet"
                  renk="var(--seri-blue)"
                  esnek
                  etiketUzunlugu={netVeri.etiketUzunlugu}
                />
              </div>
            </>
          ) : (
            <p className="mt-3 text-footnote text-[var(--label-2)]">
              Geçmiş eğri için en az iki günlük kayıt gerekiyor. Yatırım hesabında fiyatlar her
              akşam bir nokta ekliyor; nakit hesapta ikinci noktayı "Bakiye güncelle" ile
              yazabilirsin.
            </p>
          )}
        </Kart>
      ) : (
        <NetServetKart className="md:col-span-12 lg:col-span-6" />
      ),

    piyasa: <PiyasaKart baslangic={piyasa} className="md:col-span-12 lg:col-span-6" />,

    "varlik-dagilimi":
      gorunenDagilim.length === 0 ? (
        <BosKart id="varlik-dagilimi" className="md:col-span-12 lg:col-span-6" />
      ) : (
        <GrafikKart
          baslik="Varlık dağılımı"
          className="md:col-span-12 lg:col-span-6"
          fiyatTarihi={dagilimFiyatTarihi}
        >
          <Donut dilimler={gorunenDagilim} merkezEtiket="Toplam" />
        </GrafikKart>
      ),

    ayristirma:
      gorunenAyristirma.length === 0 ? (
        <BosKart id="ayristirma" className="md:col-span-12 lg:col-span-6" />
      ) : (
        <GrafikKart
          baslik="Bu artış gerçek mi, kur mu?"
          className="md:col-span-12 lg:col-span-6"
          fiyatTarihi="2026-08-07"
        >
          <YiginBar veri={gorunenAyristirma} seriler={ayristirmaSerileri} />
          <p className="mt-3 text-footnote text-[var(--label-2)]">
            Ağustos'taki <span className="num font-[590]">122.450 ₺</span> artışın{" "}
            <span className="num font-[590]">91.000 ₺</span>'si kur etkisi,{" "}
            <span className="num font-[590]">31.450 ₺</span>'si gerçek birikim. Enflasyon aynı
            dönemde <span className="num font-[590]">32.000 ₺</span> aşındırdı — sıfır çizgisinin
            altındaki bant.
          </p>
        </GrafikKart>
      ),

    "reel-getiri":
      gorunenReel.length === 0 ? (
        <BosKart id="reel-getiri" className="md:col-span-12 lg:col-span-6" />
      ) : (
        <GrafikKart
          baslik="Reel getiri"
          className="md:col-span-12 lg:col-span-6"
          fiyatTarihi="2026-08-03"
        >
          <CiftCizgi veri={gorunenReel} />
          <p className="mt-3 text-footnote text-[var(--label-2)]">
            Nominal %43,5 · TÜFE ile düzeltilmiş <span className="num font-[590]">%11,6</span>.
            Bileşik formül: (1+nominal)/(1+enflasyon) − 1.
          </p>
        </GrafikKart>
      ),

    hesaplar:
      gorunenHesaplar.length === 0 ? (
        <BosKart
          id="hesaplar"
          className="md:col-span-12 xl:col-span-6"
          eylem={
            <Buton gorunum="renkli" onClick={() => ac("hesap")}>
              <Ikon ad="plus" />
              Hesap ekle
            </Buton>
          }
        />
      ) : (
        <ListeGrup
          baslik="Hesaplar"
          baslikYeri="kartta"
          dipnot="Rakam gerçekle uyuşmuyorsa mutabakat yap — hesabın satırına dokun."
          className="md:col-span-12 xl:col-span-6"
        >
          {gorunenHesaplar.map((h) => {
            const hd = delta(h.fark);
            return (
              <ListeSatir
                key={h.id}
                href={`/hesap/${h.id}`}
                sol={
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                  >
                    <Ikon ad={HESAP_TIPI_IKONU[h.tip]} boy={16} />
                  </span>
                }
                sag={
                  <span className="flex items-center gap-3">
                    <Sparkline noktalar={h.seri} className="hidden sm:block" />
                    <span className="text-right">
                      <span className="num block text-body font-[590] text-[var(--label)]">
                        {tl(h.bakiye)}
                      </span>
                      <span
                        className="num block text-caption-1"
                        style={{ color: DELTA_RENK[hd.yon] }}
                      >
                        <span aria-hidden>{hd.ok}</span> {tlIsaretli(h.fark)}
                        <span className="sr-only"> {hd.sr}</span>
                      </span>
                    </span>
                  </span>
                }
              >
                <span className="block truncate text-body">{h.ad}</span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {h.kurum} · {tarih(h.sonSnapshot)}
                </span>
              </ListeSatir>
            );
          })}
        </ListeGrup>
      ),

    pozisyonlar:
      gorunenPozisyonlar.length === 0 ? (
        <BosKart
          id="pozisyonlar"
          className="md:col-span-12 xl:col-span-6"
          eylem={
            <Buton gorunum="renkli" onClick={() => ac("yatirim")}>
              <Ikon ad="plus" />
              Yatırım ekle
            </Buton>
          }
        />
      ) : (
        <ListeGrup
          baslik="Pozisyonlar"
          baslikYeri="kartta"
          dipnot="Fiyatı çekilemeyen satır boş bırakılır — 1:1 veya sıfır varsayılmaz."
          className="md:col-span-12 xl:col-span-6"
        >
          {gorunenPozisyonlar.map((p) => {
            const pd = p.kz === null ? null : delta(p.kz);
            return (
              <ListeSatir
                key={p.sembol}
                href={`/portfoy/${p.sembol}`}
                sag={
                  <span className="text-right">
                    {p.deger === null ? (
                      <span className="num block text-body font-[590] text-[var(--label-3)]">
                        —
                      </span>
                    ) : (
                      <span className="num block text-body font-[590] text-[var(--label)]">
                        {tl(p.deger)}
                      </span>
                    )}
                    {pd && p.kz !== null && p.kzOran !== null ? (
                      <span
                        className="num block text-caption-1"
                        style={{ color: DELTA_RENK[pd.yon] }}
                      >
                        {tlIsaretli(p.kz)} · {yuzde(p.kzOran)}
                        <span className="sr-only"> {pd.sr}</span>
                      </span>
                    ) : (
                      <span className="block text-caption-1 text-[var(--label-3)]">fiyat yok</span>
                    )}
                  </span>
                }
              >
                <span className="flex items-center gap-1.5">
                  <span className="num text-body font-[590]">{p.sembol}</span>
                  {p.not && <AracIpucu metin={p.not} ton={p.deger === null ? "hata" : "uyari"} />}
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {p.adet.toLocaleString("tr-TR")} {p.birim}
                  {p.sonFiyat !== null && ` · ${tlFiyatKisa(p.sonFiyat)}`}
                </span>
              </ListeSatir>
            );
          })}
        </ListeGrup>
      ),

    tazelik:
      gorunenTazelik.length === 0 ? (
        <BosKart id="tazelik" className="md:col-span-12" />
      ) : (
        <ListeGrup
          baslik="Veri tazeliği"
          baslikYeri="kartta"
          dipnot="Bayat rakama güvenip yanlış karar vermemek için her varlık sınıfının fiyat tarihi ayrı tutulur."
          className="md:col-span-12"
        >
          {gorunenTazelik.map((t) => (
            <ListeSatir
              key={t.sinif}
              sag={<Rozet ton={ROZET_TONU[t.durum]}>{ROZET_METNI[t.durum]}</Rozet>}
            >
              <span className="block truncate text-body">{t.sinif}</span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                {t.sonGuncelleme ? `${gorelizaman(t.sonGuncelleme)} · ` : ""}
                {t.aciklama}
              </span>
            </ListeSatir>
          ))}
        </ListeGrup>
      ),
  };

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
      {sira.map((id) => (
        <Fragment key={id}>{kartlar[id]}</Fragment>
      ))}
    </div>
  );
}
