"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlanGrafik } from "@/components/grafik/alan-grafik";
import { Donut } from "@/components/grafik/donut";
import { GrafikKart } from "@/components/grafik/grafik-kart";
import { Sparkline } from "@/components/grafik/sparkline";
import { YiginBar } from "@/components/grafik/yigin-bar";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { useAksiyon } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import { delta, tarih, tarihUzun, tl, tlFiyat, tlIsaretli, yuzde } from "@/lib/bicimle";
import { type DegerNoktasi, degerPeriyotlari } from "@/lib/deger-serisi";
import { PORTFOY_PERIYOTLARI, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
import { portfoyTuret } from "@/lib/portfoy-turet";
import {
  HAREKET_SERILERI,
  KZ_SERILERI,
  LOT_ISLEM_ADI,
  type Lot,
  lotTutari,
  type Pozisyon,
  VARLIK_SINIFI_ADI,
  VARLIK_SINIFI_IKONU,
} from "@/lib/portfoy-veri";

/** Values of `?gorunum=`; the default is `pozisyonlar`. */
export type PortfoyGorunum = "pozisyonlar" | "lotlar";
export type PortfoyDurum = "dolu" | "bos" | "yukleniyor";

const GORUNUMLER = [
  { deger: "pozisyonlar" as const, etiket: "Pozisyonlar" },
  { deger: "lotlar" as const, etiket: "Lotlar" },
];

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

const LOT_TONU = { alis: "notr", satis: "uyari", temettu: "pozitif" } as const;

function BosGrafik({
  baslik,
  ikon,
  bosBaslik,
  aciklama,
  className,
}: {
  baslik: string;
  ikon: IkonAdi;
  bosBaslik: string;
  aciklama: string;
  className?: string;
}) {
  return (
    <GrafikKart baslik={baslik} className={className}>
      <BosDurum ikon={<Ikon ad={ikon} boy={40} />} baslik={bosBaslik} aciklama={aciklama} />
    </GrafikKart>
  );
}

function Iskelet({ yukseklik }: { yukseklik: number }) {
  return (
    <div
      aria-hidden
      className="animate-pulse rounded-ios-lg bg-[var(--bg-card)]"
      style={{ height: yukseklik }}
    />
  );
}

function DefterDegeri({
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
      <dd className="num text-title-3 font-[590]" style={renk ? { color: renk } : undefined}>
        {deger}
      </dd>
      {alt && <dd className="text-caption-1 text-[var(--label-3)]">{alt}</dd>}
    </div>
  );
}

function lotAltMetni(lot: Lot, birim: string): string {
  if (lot.islem === "temettu") return `${tarihUzun(lot.tarih)} · ${lot.kurum ?? "—"}`;

  const parcalar = [
    tarihUzun(lot.tarih),
    `${lot.adet.toLocaleString("tr-TR")} ${birim} × ${tlFiyat(lot.birimFiyat ?? 0n)}`,
  ];
  if (lot.komisyon > 0n) parcalar.push(`komisyon ${tl(lot.komisyon)}`);
  return parcalar.join(" · ");
}

export function PortfoyIcerik({
  gorunum,
  durum,
  pozisyonlar,
  lotlar,
  degerNoktalari,
  sparklineler,
}: {
  gorunum: PortfoyGorunum;
  durum: PortfoyDurum;
  pozisyonlar: readonly Pozisyon[];
  lotlar: readonly Lot[];
  degerNoktalari: readonly DegerNoktasi[];
  sparklineler: Readonly<Record<string, readonly number[]>>;
}) {
  const ac = useAksiyon();
  const router = useRouter();

  const {
    fiyatliPozisyonlar,
    fiyatsizPozisyonlar,
    kzKatkisi,
    portfoyKz,
    portfoyKzOran,
    portfoyMaliyeti,
    portfoyPiyasaDegeri,
    sinifOzetleri,
    toplamTemettu,
    toplamYatirimDegeri,
    yatirimDagilimi,
    yillikHareket,
  } = useMemo(() => portfoyTuret(pozisyonlar, lotlar), [pozisyonlar, lotlar]);

  const pozisyonBul = (sembol: string) =>
    pozisyonlar.find((p) => p.sembol === sembol.toLocaleUpperCase("tr"));

  const gorunenPozisyonlar = pozisyonlar;

  const [periyot, setPeriyot] = useState<PortfoyPeriyot>("aylik");

  const periyotlar = useMemo(() => degerPeriyotlari(degerNoktalari), [degerNoktalari]);
  const veri = periyotlar[periyot];
  const sonDeger = degerNoktalari.at(-1);

  const sonFiyatTarihi = fiyatliPozisyonlar
    .map((p) => p.fiyatTarihi)
    .filter((t): t is string => t !== null)
    .sort()
    .at(-1);

  const gorunumDegistir = (yeni: PortfoyGorunum) => {
    router.replace(yeni === "pozisyonlar" ? "/portfoy" : "/portfoy?gorunum=lotlar", {
      scroll: false,
    });
  };

  const sayfaAksiyonu = (
    <Buton boy="sm" onClick={() => ac("yatirim")}>
      <Ikon ad="plus" />
      Yatırım ekle
    </Buton>
  );

  const gecmisVar = lotlar.length > 0;
  if (
    durum === "bos" ||
    (gorunenPozisyonlar.length === 0 && !(gecmisVar && gorunum === "lotlar"))
  ) {
    return (
      <Sayfa baslik="Portföy" ekleButonu={false}>
        <BosDurum
          ikon={<Ikon ad="chart-pie" boy={44} />}
          baslik={gecmisVar && durum !== "bos" ? "Açık pozisyon yok" : "Henüz pozisyon yok"}
          aciklama={
            gecmisVar && durum !== "bos"
              ? "Tuttuğun her şey satılmış görünüyor. Geçmiş işlemlerin lot geçmişinde duruyor."
              : "İlk yatırımını ekle; maliyetini, kâr-zararını ve dağılımını buradan izle."
          }
          eylem={
            <span className="flex flex-col items-center gap-2">
              <Buton boy="lg" onClick={() => ac("yatirim")}>
                <Ikon ad="plus" />
                {gecmisVar ? "Yatırım ekle" : "İlk yatırımını ekle"}
              </Buton>
              {gecmisVar && durum !== "bos" && (
                <Buton gorunum="renkli" boy="md" onClick={() => gorunumDegistir("lotlar")}>
                  Lot geçmişini gör
                </Buton>
              )}
            </span>
          }
        />
      </Sayfa>
    );
  }

  if (durum === "yukleniyor") {
    return (
      <Sayfa baslik="Portföy" ekleButonu={false} aksiyon={sayfaAksiyonu}>
        <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
          <div className="md:col-span-12 lg:col-span-6">
            <Iskelet yukseklik={380} />
          </div>
          <div className="md:col-span-12 lg:col-span-6">
            <Iskelet yukseklik={380} />
          </div>
          <div className="md:col-span-12">
            <Iskelet yukseklik={148} />
          </div>
          <div className="md:col-span-12">
            <Iskelet yukseklik={320} />
          </div>
        </div>
      </Sayfa>
    );
  }

  const kzDelta = delta(portfoyKz);
  const enIyi = kzKatkisi.find((k) => k.kazanc > 0);
  const enKotu = [...kzKatkisi].reverse().find((k) => k.kayip < 0);

  return (
    <Sayfa baslik="Portföy" ekleButonu={false} aksiyon={sayfaAksiyonu}>
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        <Kart className="flex flex-col md:col-span-12 lg:col-span-6">
          <Metrik
            etiket="Portföy değeri"
            deger={toplamYatirimDegeri}
            fark={veri.fark}
            farkOran={veri.farkOrani}
          />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <Ikon ad="clock" boy={12} />
            {veri.aciklama}
            {sonDeger !== undefined && ` · ${tarih(sonDeger.tarih)} itibarıyla`}
            {fiyatsizPozisyonlar.length > 0 && (
              <Rozet ton="uyari">{fiyatsizPozisyonlar.length} pozisyon fiyatsız</Rozet>
            )}
          </p>
          <p className="mt-0.5 text-caption-1 text-[var(--label-3)]">
            Fark yeni alım ve satışları saymaz; fiyat hareketini ve temettüyü gösterir.
          </p>

          <SegmentliKontrol
            etiket="Zaman aralığı"
            secenekler={PORTFOY_PERIYOTLARI}
            deger={periyot}
            degistir={setPeriyot}
            className="mt-4 max-w-sm"
          />

          <div className="mt-4 flex flex-1 flex-col">
            <AlanGrafik
              veri={veri.seri}
              seriAdi="Portföy değeri"
              renk="var(--seri-purple)"
              esnek
              etiketUzunlugu={veri.etiketUzunlugu}
            />
          </div>
        </Kart>

        {yatirimDagilimi.length === 0 ? (
          <BosGrafik
            baslik="Varlık dağılımı"
            ikon="chart-pie"
            bosBaslik="Dağılım için varlık gerekiyor"
            aciklama="Yatırım hesaplarını ekledikçe hangi sepette ne kadar durduğun buraya çıkar."
            className="md:col-span-12 lg:col-span-6"
          />
        ) : (
          <GrafikKart
            baslik="Varlık dağılımı"
            className="md:col-span-12 lg:col-span-6"
            fiyatTarihi={sonFiyatTarihi}
          >
            <Donut dilimler={yatirimDagilimi} merkezEtiket="Yatırım" />
          </GrafikKart>
        )}

        {kzKatkisi.length === 0 ? (
          <BosGrafik
            baslik="Kâr ve zarar katkısı"
            ikon="chart-histogram"
            bosBaslik="Fiyatlanan pozisyon yok"
            aciklama="Kâr-zarar katkısı için en az bir pozisyonun güncel fiyatı gerekiyor. Eksik fiyatı Ayarlar → Fiyatlar'dan elle girebilirsin."
            className="md:col-span-12 lg:col-span-6"
          />
        ) : (
          <GrafikKart
            baslik="Kâr ve zarar katkısı"
            className="md:col-span-12 lg:col-span-6"
            fiyatTarihi={sonFiyatTarihi}
          >
            <YiginBar veri={kzKatkisi} seriler={KZ_SERILERI} />
            <p className="mt-3 text-footnote text-[var(--label-2)]">
              Sıfır çizgisinin üstü kâr, altı zarar; hepsi{" "}
              <span className="font-[590]">realize olmamış</span> — pozisyonlar duruyor.
              {enIyi && (
                <>
                  {" "}
                  En çok katkı <span className="num font-[590]">{enIyi.etiket}</span> (
                  <span className="num">{tlIsaretli(BigInt(enIyi.kazanc))}</span>)
                </>
              )}
              {enKotu && (
                <>
                  , en çok aşağı çeken <span className="num font-[590]">{enKotu.etiket}</span> (
                  <span className="num">{tlIsaretli(BigInt(enKotu.kayip))}</span>)
                </>
              )}
              .
            </p>
          </GrafikKart>
        )}

        {yillikHareket.length === 0 ? (
          <BosGrafik
            baslik="Yıllara göre alım ve satım"
            ikon="exchange"
            bosBaslik="Kayıtlı işlem yok"
            aciklama="Alış, satış ve temettü girdikçe hangi yıl ne kadar para girip çıktığı burada özetlenir."
            className="md:col-span-12 lg:col-span-6"
          />
        ) : (
          <GrafikKart baslik="Yıllara göre alım ve satım" className="md:col-span-12 lg:col-span-6">
            <YiginBar veri={yillikHareket} seriler={HAREKET_SERILERI} />
            <p className="mt-3 text-footnote text-[var(--label-2)]">
              Sıfırın üstü portföye giren para, altı çıkan. Komisyon alışta tutara eklenir, satışta
              ele geçenden düşülür — iki ekranda aynı sayının çıkması için hesap tek yerde.
            </p>
          </GrafikKart>
        )}

        <Kart className="md:col-span-12">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="min-w-0 flex-1 text-headline">Pozisyon defteri</h2>
            <Rozet>
              {fiyatliPozisyonlar.length}/{pozisyonlar.length} pozisyon fiyatlandı
            </Rozet>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            <DefterDegeri etiket="Maliyet" deger={tl(portfoyMaliyeti)} alt="komisyon dâhil" />
            <DefterDegeri etiket="Piyasa değeri" deger={tl(portfoyPiyasaDegeri)} />
            <DefterDegeri
              etiket="Realize olmamış K/Z"
              deger={`${kzDelta.ok} ${tlIsaretli(portfoyKz)}`}
              renk={DELTA_RENK[kzDelta.yon]}
              alt={yuzde(portfoyKzOran)}
            />
            <DefterDegeri
              etiket="Tahsil edilen temettü"
              deger={tl(toplamTemettu)}
              alt="gelir olarak sayılmaz"
            />
          </dl>

          <p className="mt-4 text-footnote text-[var(--label-2)]">
            Bu blok yalnızca <span className="font-[590]">fiyatlanan enstrümanları</span> kapsıyor.
            Vadeli mevduatın piyasa fiyatı yok, dolayısıyla K/Z'si de yok; yukarıdaki portföy değeri
            onu bakiyesinden okuyor. Maliyet ağırlıklı ortalamayla tutulur, FIFO değil — vergi
            hesabı yapılmıyor.
          </p>
        </Kart>

        {fiyatsizPozisyonlar.length > 0 && (
          <ListeGrup
            baslik="Fiyatı eksik pozisyonlar"
            baslikYeri="kartta"
            dipnot="Eksik fiyat sıfır ya da 1:1 varsayılmaz. Bu satırlar defter toplamlarının dışında tutulur; miktar ve maliyet kaydı yerinde duruyor."
            className="md:col-span-12"
          >
            {fiyatsizPozisyonlar.map((p) => (
              <ListeSatir
                key={p.sembol}
                href={`/portfoy/${p.sembol}`}
                sol={
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                  >
                    <Ikon ad={VARLIK_SINIFI_IKONU[p.sinif]} boy={16} />
                  </span>
                }
                sag={<Rozet ton="negatif">Fiyat yok</Rozet>}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="num text-body font-[590]">{p.sembol}</span>
                  <span className="min-w-0 truncate text-body text-[var(--label-2)]">{p.ad}</span>
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {p.adet.toLocaleString("tr-TR")} {p.birim} · maliyet {tl(p.maliyet)}
                  {p.not ? ` · ${p.not}` : ""}
                </span>
              </ListeSatir>
            ))}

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
            >
              <span className="block text-body text-[var(--blue-metin)]">
                Eksik günün fiyatını elle gir
              </span>
              <span className="block text-footnote text-[var(--label-2)]">
                Ayarlar → Fiyatlar · manuel giriş o tarih için otoriter, cron ezmez
              </span>
            </ListeSatir>
          </ListeGrup>
        )}

        <section className="flex flex-col gap-4 md:col-span-12">
          <div className="flex flex-wrap items-center gap-3 px-5">
            <h2 className="min-w-0 flex-1 text-headline">
              {gorunum === "pozisyonlar" ? "Pozisyonlar" : "Lot geçmişi"}
            </h2>
            <SegmentliKontrol
              etiket="Görünüm"
              secenekler={GORUNUMLER}
              deger={gorunum}
              degistir={gorunumDegistir}
              className="w-[212px]"
            />
          </div>

          {gorunum === "pozisyonlar" ? (
            <div className="flex flex-col gap-6">
              {sinifOzetleri.map((ozet) => {
                const od = ozet.kz === null ? null : delta(ozet.kz);
                return (
                  <ListeGrup
                    key={ozet.sinif}
                    baslik={VARLIK_SINIFI_ADI[ozet.sinif]}
                    aksiyon={
                      ozet.deger === null ? (
                        <span className="text-footnote text-[var(--label-3)]">fiyat yok</span>
                      ) : (
                        <span className="block text-right">
                          <span className="num block text-subhead font-[590]">
                            {tl(ozet.deger)}
                          </span>
                          {od && ozet.kz !== null && (
                            <span
                              className="num block text-caption-1"
                              style={{ color: DELTA_RENK[od.yon] }}
                            >
                              <span aria-hidden>{od.ok}</span> {tlIsaretli(ozet.kz)}
                              <span className="sr-only"> {od.sr}</span>
                            </span>
                          )}
                        </span>
                      )
                    }
                  >
                    {ozet.pozisyonlar.map((p) => {
                      const pd = p.kz === null ? null : delta(p.kz);
                      return (
                        <ListeSatir
                          key={p.sembol}
                          href={`/portfoy/${p.sembol}`}
                          sol={
                            <span
                              aria-hidden
                              className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                            >
                              <Ikon ad={VARLIK_SINIFI_IKONU[p.sinif]} boy={16} />
                            </span>
                          }
                          sag={
                            <span className="flex items-center gap-3">
                              <Sparkline
                                noktalar={sparklineler[p.sembol] ?? []}
                                className="hidden sm:block"
                              />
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
                                {pd && p.kzOran !== null ? (
                                  <span
                                    className="num block text-caption-1"
                                    style={{ color: DELTA_RENK[pd.yon] }}
                                  >
                                    <span aria-hidden>{pd.ok}</span> {yuzde(p.kzOran)}
                                    <span className="sr-only"> {pd.sr}</span>
                                  </span>
                                ) : (
                                  <span className="block text-caption-1 text-[var(--label-3)]">
                                    fiyat yok
                                  </span>
                                )}
                              </span>
                            </span>
                          }
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="num text-body font-[590]">{p.sembol}</span>
                            <span className="min-w-0 truncate text-body text-[var(--label-2)]">
                              {p.ad}
                            </span>
                            {p.not && (
                              <AracIpucu metin={p.not} ton={p.deger === null ? "hata" : "uyari"} />
                            )}
                          </span>
                          <span className="block truncate text-footnote text-[var(--label-2)]">
                            {p.adet.toLocaleString("tr-TR")} {p.birim} · ort.{" "}
                            {tlFiyat(p.ortMaliyet)}
                            {p.fiyatTarihi ? ` · fiyat ${tarih(p.fiyatTarihi)}` : ""}
                          </span>
                        </ListeSatir>
                      );
                    })}
                  </ListeGrup>
                );
              })}
            </div>
          ) : (
            <ListeGrup dipnot="Her satır tek bir işlem; işaret paranın yönünü gösterir. Ağırlıklı ortalama maliyet bu satırlardan hesaplanır — bir lotu düzeltmek pozisyonun tamamını yeniden hesaplatır.">
              {[...lotlar]
                .sort((a, b) => b.tarih.localeCompare(a.tarih))
                .map((lot) => (
                  <ListeSatir
                    key={lot.id}
                    href={`/portfoy/${lot.sembol}`}
                    sag={
                      <span className="num text-right text-body font-[590] text-[var(--label)]">
                        {lot.islem === "alis" ? "−" : "+"}
                        {tl(lotTutari(lot))}
                      </span>
                    }
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="num text-body font-[590]">{lot.sembol}</span>
                      <Rozet ton={LOT_TONU[lot.islem]}>{LOT_ISLEM_ADI[lot.islem]}</Rozet>
                      {lot.not && <AracIpucu metin={lot.not} />}
                    </span>
                    <span className="block truncate text-footnote text-[var(--label-2)]">
                      {lotAltMetni(lot, pozisyonBul(lot.sembol)?.birim ?? "adet")}
                    </span>
                  </ListeSatir>
                ))}
            </ListeGrup>
          )}
        </section>
      </div>
    </Sayfa>
  );
}
