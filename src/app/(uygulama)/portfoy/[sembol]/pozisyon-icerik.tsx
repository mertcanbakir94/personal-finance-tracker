"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { KURUMSAL_TIPLER, KurumsalAksiyonSheet } from "@/components/form/kurumsal-aksiyon-sheet";
import { LotEylemSheet } from "@/components/form/lot-eylem-sheet";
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
import { delta, tarih, tarihUzun, tl, tlIsaretli, yuzde } from "@/lib/bicimle";
import { fiyatPeriyotlari, PORTFOY_PERIYOTLARI, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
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

/** İşlem yönünü METİN taşıyor; ton yalnızca destek (WCAG 1.4.1). */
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

/**
 * Pozisyon detayı — lotlar, ağırlıklı ortalama maliyet, fiyat geçmişi
 * (site-haritasi §1).
 *
 * 🔴 Ekranın kalbi **lot listesi**: pozisyonun her sayısı bu satırlardan
 * türüyor. Kullanıcı "ortalama maliyetim neden bu?" diye sorduğunda cevabı aynı
 * ekranda, satır satır görebilmeli — yoksa rakam sihirli bir sayı olur ve
 * güvenilmez.
 *
 * 🔴 Fiyat geçmişi eğrisi lot fiyatlarının İÇİNDEN geçiyor
 * (`portfoy-serisi.ts`). Bağımsız üretilen bir eğri, hemen altındaki lot
 * satırıyla çelişirdi.
 *
 * ⚠️ Fiyatı çekilemeyen pozisyonda grafik YOK — sıfırdan bir eğri çizmek yerine
 * boş durum ve manuel giriş yolu gösteriliyor (AGENTS §3).
 */
/**
 * 🔴 PROP ARTIK SEMBOL DEĞİL, VERİNİN KENDİSİ.
 *
 * Eskiden yalnızca `sembol` geliyor, istemci onu modül seviyesindeki örnek
 * diziden çözüyordu — gerçek pozisyonlar veritabanında olduğu için o yol
 * çalışmıyordu (kullanıcının kendi THYAO'su 404 veriyordu).
 *
 * Dosyanın eski notu `bigint` alanları RSC sınırından geçirmekten kaçınıyordu;
 * ölçüldü, React 19 payload'ı `bigint`i taşıyor — `/portfoy` listesi zaten
 * aynı şekilde çalışıyor. Serileştirme endişesi geçerliliğini yitirdi.
 */
export function PozisyonIcerik({
  pozisyon,
  lotlar: hamLotlar,
}: {
  pozisyon: Pozisyon;
  lotlar: readonly Lot[];
}) {
  const ac = useAksiyon();
  const router = useRouter();
  const sembol = pozisyon.sembol;

  /*
   * Varsayılan "6 Ay": 1 Ay tek bir lotun bile dışında kalabiliyor ve eğri
   * bağlamsız duruyor; 1 Yıl ise günlük hareketi eziyor. Altı ay ikisinin
   * ortası — çoğu pozisyonda en az iki lot bu pencereye giriyor.
   */
  const [periyot, setPeriyot] = useState<PortfoyPeriyot>("altiAylik");
  const [kurumsalAcik, setKurumsalAcik] = useState(false);
  /** Eylem menüsü açık olan lot — `null` ise sheet kapalı. */
  const [secilenLot, setSecilenLot] = useState<Lot | null>(null);

  /* Üç pencerede ~580 nokta hesaplanıyor; segment değiştikçe yeniden üretmenin
     anlamı yok — girdi yalnızca sembole bağlı. */
  const seriler = useMemo(() => fiyatPeriyotlari(sembol), [sembol]);
  /* En yeni lot üstte: kullanıcı en son ne yaptığını arıyor. Türetim
     kronolojik ilerliyor, gösterim tersi — ikisi farklı işler. */
  const lotlar = useMemo(
    () => [...hamLotlar].sort((a, b) => a.tarih.localeCompare(b.tarih)).reverse(),
    [hamLotlar],
  );

  const aksiyonlar = kurumsalAksiyonlar.filter((k) => k.sembol === pozisyon.sembol);
  const kurumsalVar = KURUMSAL_TIPLER[pozisyon.sinif].length > 0;
  const kzDelta = pozisyon.kz === null ? null : delta(pozisyon.kz);
  const veri = seriler?.[periyot];

  return (
    <Sayfa
      baslik={pozisyon.sembol}
      geri={{ href: "/portfoy", etiket: "Portföy" }}
      ekleButonu={false}
      aksiyon={
        /* "Lot ekle" doğrudan Yatırım akışını açıyor: bu ekranda eklenebilecek
           tek şey bu pozisyona ait bir işlem. */
        <Buton boy="sm" onClick={() => ac("yatirim")}>
          <Ikon ad="plus" />
          Lot ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        {/* ── Künye + fiyat geçmişi ── */}
        <Kart className="flex flex-col md:col-span-12">
          <Metrik
            etiket={pozisyon.deger === null ? "Toplam maliyet" : "Piyasa değeri"}
            deger={pozisyon.deger ?? pozisyon.maliyet}
            fark={pozisyon.kz ?? undefined}
            farkOran={pozisyon.kzOran ?? undefined}
          />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <span
              aria-hidden
              className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-[var(--fill-3)]"
            >
              <Ikon ad={VARLIK_SINIFI_IKONU[pozisyon.sinif]} boy={12} />
            </span>
            {pozisyon.ad} · {VARLIK_SINIFI_ADI[pozisyon.sinif]}
            {pozisyon.fiyatTarihi ? (
              <Rozet>fiyat {tarih(pozisyon.fiyatTarihi)}</Rozet>
            ) : (
              <Rozet ton="negatif">Bugünkü fiyat yok</Rozet>
            )}
          </p>
          {pozisyon.not && (
            <p className="mt-1 text-footnote text-[var(--label-3)]">{pozisyon.not}</p>
          )}

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
            <Deger
              etiket="Adet"
              deger={`${pozisyon.adet.toLocaleString("tr-TR")} ${pozisyon.birim}`}
              alt={`${pozisyon.lotSayisi} kayıt`}
            />
            <Deger etiket="Ortalama maliyet" deger={tl(pozisyon.ortMaliyet)} alt="komisyon dâhil" />
            <Deger
              etiket="Son fiyat"
              deger={pozisyon.sonFiyat === null ? "—" : tl(pozisyon.sonFiyat)}
              alt={pozisyon.fiyatTarihi ? tarih(pozisyon.fiyatTarihi) : "çekilemedi"}
            />
            <Deger etiket="Toplam maliyet" deger={tl(pozisyon.maliyet)} />
            <Deger
              etiket="Realize olmamış K/Z"
              deger={
                kzDelta && pozisyon.kz !== null ? `${kzDelta.ok} ${tlIsaretli(pozisyon.kz)}` : "—"
              }
              renk={kzDelta ? DELTA_RENK[kzDelta.yon] : undefined}
              alt={pozisyon.kzOran === null ? "fiyat yok" : yuzde(pozisyon.kzOran)}
            />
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
                Birim fiyat · {veri.aciklama}. Eğri, aşağıdaki lot fiyatlarının içinden geçer.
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
                aciklama="Bu sembolün güncel fiyatı çekilemedi. Eksik günü elle girersen hem geçmiş hem değerleme yerine oturur — 1:1 varsayılmaz."
              />
            </div>
          )}
        </Kart>

        {/* ── Lot defteri ── */}
        <ListeGrup
          baslik="Lotlar"
          baslikYeri="kartta"
          aksiyon={
            <Buton boy="sm" gorunum="renkli" onClick={() => ac("yatirim")}>
              <Ikon ad="plus" />
              Ekle
            </Buton>
          }
          dipnot="Ağırlıklı ortalama maliyet bu satırlardan hesaplanır: alış maliyeti ve adedi artırır, satış ikisini de oransal düşürür, temettü maliyete dokunmaz. FIFO değil — vergi hesabı yapılmıyor."
          /*
           * 🔴 `self-start` YALNIZCA `lg`den itibaren — ızgara orada bölünüyor.
           * Altında kap düz `flex-col`, çapraz eksen YATAY: `self-start` orada
           * genişliği içeriğe bağlayıp kartı min-content'ine shrink-wrap
           * ediyor, sayfa da yatay taşıyor. Özet ve `/hesap/[id]`de ölçüldü
           * (320px'te 74 ve 87px); tam gerekçe `ozet-icerik.tsx`te.
           */
          className="md:col-span-12 lg:col-span-6 lg:self-start"
        >
          {lotlar.map((lot) => (
            /* Satıra dokunmak Düzenle · Sat · Sil menüsünü açıyor. Lotun kendi
               sayfası yok (site-haritasi §2 seviye sınırı), eylemler sheet'te. */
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
                    : `${lot.adet.toLocaleString("tr-TR")} ${pozisyon.birim} × ${tl(lot.birimFiyat ?? 0n)}`}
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

        {/* `self-start` yine yalnızca `lg`den itibaren — gerekçe yukarıdaki
            lot defteri kartında. */}
        <div className="flex flex-col gap-6 md:col-span-12 lg:col-span-6 lg:self-start">
          {/* ── Kurumsal aksiyonlar — yalnızca mümkün olduğu sınıflarda ── */}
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
              dipnot="Bedelsiz, bedelli ve split adedi değiştirir, cebinden para çıkarmaz. Girişleri burada: yılda bir-iki kez olan bu olaylar 'Yatırım ekle' akışının kritik yolunu şişiriyordu."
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

          {/* ── "Bu rakam nereden geliyor?" — fiyat kaynağına giden yol ── */}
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

      {/* Kapanınca monteden çıkar: seçilen aksiyon tipi ve alanları bir sonraki
          açılışa taşınmasın (gerekçe `layout/aksiyon-sheet.tsx`). */}
      {kurumsalVar && kurumsalAcik && (
        <KurumsalAksiyonSheet acik kapat={() => setKurumsalAcik(false)} pozisyon={pozisyon} />
      )}

      {/* Aynı desen: kapanınca monteden çıkıyor ki bir sonraki lot temiz
          alanlarla açılsın — aksi hâlde önceki lotun adedi ekranda kalırdı. */}
      {secilenLot && (
        <LotEylemSheet
          acik
          lot={secilenLot}
          birim={pozisyon.birim}
          kapat={() => setSecilenLot(null)}
          /*
            🔴 SON LOT SİLİNİNCE SAYFADAN ÇIK. Pozisyon lotlardan türüyor;
            sonuncusu gidince bu sembol artık yok ve sunucu `notFound()`
            veriyor — kullanıcı sildiği anda ölü bir 404'te kalıyordu.

            `replace`, `push` DEĞİL: geri tuşu silinmiş pozisyonun sayfasına
            dönmemeli, orası da 404 olurdu.
          */
          silindi={() => {
            if (lotlar.length <= 1) router.replace("/portfoy");
          }}
        />
      )}
    </Sayfa>
  );
}
