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

/** Skeleton — spinner değil: yükleme sırasında düzen kaymasın (CLS < 0,1). */
function Iskelet({ yukseklik }: { yukseklik: number }) {
  return (
    <div
      aria-hidden
      className="animate-pulse rounded-ios-lg bg-[var(--bg-card)]"
      style={{ height: yukseklik }}
    />
  );
}

/**
 * Bir widget'ın veri yokken çizdiği hâl.
 *
 * 🔴 Kart KABUĞU duruyor, yalnızca gövdesi değişiyor. Kartı tümden gizlemek iki
 * şeyi birden bozardı: kullanıcı o widget'ın var olduğunu hiç öğrenemez ve
 * ızgara veri geldikçe yeniden dizilir. Başlık yerinde kalınca boşluğun neye
 * ait olduğu da belli oluyor.
 *
 * 🔴 Metin kartın KENDİ boşluğunu anlatıyor (`config/ozet-widgetlari.ts ›
 * bosBaslik/bosAciklama`), genel bir "veri yok" değil — HIG: içerik yoksa
 * nedenini açıkla. Ton sakin ve nötr, buton pasifleştirilmiyor
 * (`docs/components.html › Boş Durum`).
 */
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

/**
 * Özet — V0'ın widget'ları (feature-listesi §6).
 *
 * 🔴 A3 (günlük kontrol, 30 sn) bu ekranın üst bölgesinde yaşıyor: net servet,
 * delta ve veri tazeliği **kaydırmasız** görünmek zorunda. Kullanıcının tek
 * sorusu "zenginleşiyor muyum, bu rakam güncel mi?" — cevap ilk ekranda.
 *
 * 🔴 SIRA ARTIK PROP. Widget'lar bu dosyada sabit sırayla yazılıydı; sıra
 * `/ayarlar/ozet`ten geliyor ve sunucuda çerezden okunuyor (`sira` prop'u).
 * Bu dosyanın işi "hangi kimlik hangi düğüm" eşlemesini kurmak; sırayı
 * `config/ozet-widgetlari.ts` söylüyor. Varsayılan sıra hâlâ A3'e göre: hero →
 * piyasa → dağılım → "gerçek mi kur mu" → reel getiri → listeler.
 *
 * 🔴 Her düğüm KENDİ `col-span` sınıfını taşıyor. Izgara payı kartın doğasına
 * ait, sırasına değil: tazelik listesi nereye giderse gitsin 12 kolon kaplar.
 *
 * 🔴 Kısmi hata > tam hata: bir fiyat çekilemediyse tüm ekran patlamaz, o satır
 * "—" gösterir ve rozet takar (site-haritasi §7).
 *
 * Masaüstünde 12 kolon grid, mobilde tek sütun dikey akış — aynı rota, farklı
 * yerleşim.
 */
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
  /** Kullanıcının Supabase'deki aktif hesapları — sunucuda okunuyor */
  hesapKayitlari: readonly HesapKaydi[];
  /** Lotlardan türetilmiş gerçek pozisyonlar — aynı şekilde sunucuda */
  pozisyonKayitlari: readonly Pozisyon[];
  /** Kullanıcının sahip olduğu sınıfların fiyat tazeliği — `fiyatTazeligi()` */
  tazelikKayitlari: readonly TazelikSatiri[];
  /** Net servetin günlük serisi — `netServetSerisi()` */
  netServetNoktalari: readonly DegerNoktasi[];
}) {
  const ac = useAksiyon();
  const ornekVeri = useOrnekVeri();

  /*
   * Hero eğrisi Portföy'ünkiyle AYNI motordan geçiyor (`degerPeriyotlari`):
   * pencere tanımları, etiket biçimi ve "pencere dolmadı" açıklaması tek yerde.
   * İki ekranda iki ayrı hesap olsaydı aynı "Aylık" düğmesi farklı aralıklar
   * gösterebilirdi.
   */
  const [netPeriyot, setNetPeriyot] = useState<PortfoyPeriyot>("aylik");
  const netPeriyotlar = useMemo(() => degerPeriyotlari(netServetNoktalari), [netServetNoktalari]);
  const netVeri = netPeriyotlar[netPeriyot];
  /* İki noktadan azı eğri değil, tek bir işaret — `AlanGrafik` zaten çizmiyor.
     O durumda uydurma bir trend yerine ne eksik olduğunu yazan metin kalıyor. */
  const netEgriVar = netServetNoktalari.length >= 2;

  /*
   * 🔴 ÖNCE GERÇEK, SONRA ÖRNEK. Hesaplar artık Supabase'e yazılıyor
   * (`features/hesaplar`); kullanıcının kendi kaydı varsa ekran onu gösteriyor.
   * İkisi karışmıyor: örnek veri kapısı gerçek hesap varken zaten kapalı
   * (`lib/ornek-veri-kapisi.ts`) — karışsalardı net servet sentetik ve gerçek
   * rakamların toplamı olurdu.
   *
   * 🔴 Örnek veri ayrıca yalnızca YÖNETİCİYE görünüyor. Alt kullanıcı
   * uygulamayı açtığında kendisine ait olmayan sekiz hesap ve beş pozisyon
   * görüyor, hangi rakamın kendi verisi olduğunu ayırt edemiyordu. Diğer
   * herkeste kümeler boş ve her kart kendi boş durumunu çiziyor.
   *
   * Piyasa kartı bu kapının DIŞINDA: kotasyon kişisel veri değil, canlı
   * kaynaktan gelen halka açık veri — herkese aynı şekilde geçerli.
   */
  const gercekHesaplar = hesapKayitlari.map(kayittanHesap);
  const gorunenHesaplar = gercekHesaplar.length > 0 ? gercekHesaplar : ornekVeri ? hesaplar : [];

  /* Net servete girmeyen hesaplar toplamdan ÇIKIYOR — `net_degere_dahil`
     "takip et ama toplama katma" demek (`20260806090000_v0_sema.sql`). */
  const netDegereGirenler = gercekHesaplar.filter((h) => h.netDegereDahil);

  /* En taze snapshot günü. ISO `YYYY-MM-DD` sabit genişlikte, o yüzden
     sözlüksel sıra kronolojik sırayla aynı — tarih ayrıştırmaya gerek yok. */
  const sonGuncelleme = netDegereGirenler.reduce(
    (enSon, h) => (h.sonSnapshot > enSon ? h.sonSnapshot : enSon),
    netDegereGirenler[0]?.sonSnapshot ?? "",
  );

  /*
   * 🔴 POZİSYONLAR ARTIK GERÇEK. `gorunenHesaplar` ile aynı desen: önce
   * kullanıcının kendi kaydı, yoksa (ve yalnızca yöneticide) örnek veri.
   *
   * Eskiden düz `ornekVeri ? pozisyonlar : []` idi; alt kullanıcıda portföyde
   * THYAO ve AFA dururken Özet'teki kart "Henüz pozisyon yok" gösteriyordu
   * (12 Ağu 2026'da ölçüldü). Kart boş değil, YANLIŞTI.
   */
  const gorunenPozisyonlar =
    pozisyonKayitlari.length > 0 ? pozisyonKayitlari : ornekVeri ? pozisyonlar : [];
  /* Aynı desen: kullanıcının kendi sınıfları varsa onlar, yoksa örnek. Gerçek
     satırlar `fiyatlar` tablosundan geliyor — kart artık portföyü olan bir
     kullanıcıda "İzlenen fiyat yok" demiyor. */
  const gorunenTazelik = tazelikKayitlari.length > 0 ? tazelikKayitlari : ornekVeri ? tazelik : [];
  /*
   * 🔴 DAĞILIM GERÇEK HESAPLARDAN. Eskiden örnek dizi `ornekVeri` kapısının
   * arkasındaydı; alt kullanıcıda hep boş kalıyordu — portföyünde 11.395 ₺
   * dururken "Dağılım için varlık gerekiyor" yazıyordu (12 Ağu 2026'da ölçüldü).
   *
   * Yatırım hesabının bakiyesi artık pozisyonlardan türüyor
   * (`hesaplar/sorgular.ts`), yani donut da doğru besleniyor. Bakiyesi sıfır
   * olan hesap dilim almıyor: sıfır genişlikte dilim lejantı kalabalıklaştırır,
   * bilgi eklemez.
   */
  const gorunenDagilim = hesapKayitlari
    .filter((h) => h.grup === "yatirim" && h.netDegereDahil && Number(h.bakiyeKurus) > 0)
    .map((h) => ({ ad: DAGILIM_ADI[h.tip], deger: Number(h.bakiyeKurus) }))
    .sort((a, b) => b.deger - a.deger);
  /* Dağılımın rozeti EN ESKİ fiyat tarihi — zincirin en zayıf halkası. Eskiden
     sabit "2026-08-07" yazıyordu ve kart her gün daha bayat görünüyordu
     (29 Eyl'de "53 gün önce"). Gerçek tarih yoksa rozet hiç çizilmiyor. */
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
          // Kritik yolda ilk eklenen şey neredeyse her zaman bir banka
          // hesabı — kategori listesini atlayıp doğrudan oraya gidiyor.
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

  /*
   * 🔴 TEK KOLON MODÜLÜ: her satır 6/6. Önce hero satırı 8/4, altındakiler 6/6
   * idi; dikey dikişler x=1035 ve x=845'e düşüyor, hiçbiri hizalanmıyordu
   * (ölçüldü). Dashboard ızgarasında sütun kenarı satırdan satıra kaymaz —
   * kayınca düzen keyfi görünür. Tam genişlik isteyen tek kart tazelik listesi,
   * o da 12.
   *
   * Kırılım `md`de değil `lg`/`xl`de: sidebar 284px yiyor, 1029px'lik pencerede
   * 6 kolonluk kart 330px'e düşüyor ve hesap adları "Ga…" diye kırpılıyordu.
   * Yoğun liste kartları xl'e, grafikler lg'ye kadar tam genişlikte kalıyor.
   */
  const kartlar: Record<OzetWidgetId, ReactNode> = {
    /* Net Servet — hero, kaydırmasız bölge */
    "net-servet":
      gorunenHesaplar.length === 0 ? (
        <BosKart
          id="net-servet"
          className="md:col-span-12 lg:col-span-6"
          /* Ekranın TEK dolgulu butonu burada: hesap eklemek her boşluğun
             çözümü, sekiz kartta sekiz birincil buton olması gerekmiyor. */
          eylem={
            <Buton boy="lg" onClick={() => ac("hesap")}>
              <Ikon ad="plus" />
              İlk hesabını ekle
            </Buton>
          }
        />
      ) : gercekHesaplar.length > 0 ? (
        /*
         * 🔴 GERÇEK HESAP VARKEN `NetServetKart` KULLANILMIYOR. O kart dört
         * periyotluk eğrisini `lib/net-servet-serisi.ts`teki sentetik seriden
         * çiziyor ve rakamı `ornek-veri.ts › netServet`ten alıyor. Gerçek
         * hesapların üstüne konsaydı kullanıcı kendi 87.420 ₺'si yerine
         * kimseye ait olmayan bir milyonluk eğri görürdü.
         *
         * Onun yerine sorulmamış hiçbir şeyi uydurmayan bir kart: gerçek
         * toplam, gerçek delta, eğri yok. Eğri en az iki snapshot ister; yeni
         * açılan hesapta tek nokta var. İkincisi mutabakatla gelince
         * `net-servet-serisi.ts` gerçek veriye bağlanacak (Faz 2).
         */
        <Kart className="flex flex-col md:col-span-12 lg:col-span-6">
          <Metrik
            etiket="Net servet"
            deger={topla(...netDegereGirenler.map((h) => h.bakiye))}
            /* Eğri varken delta SEÇİLİ PENCEREDEN geliyor. Sabit bir hesap
               farkı yazmak, kullanıcı Yıllık'a geçtiğinde hero'yu yalancı
               yapardı — `net-servet-kart.tsx`teki aynı kural. */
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

    /*
     * Piyasa — varsayılan sırada hero'nun hemen yanında: A3 (günlük kontrol)
     * kaydırmadan görünmeyi şart koşuyor ve kuru/gram altını her gün açan
     * kullanıcı için bu kart tam olarak o akışın yemi. Satır böylece "benim
     * durumum | piyasanın durumu" diye okunuyor.
     */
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

    /*
     * 🔴 HİÇBİR KART `self-start` DEĞİL — satırdaki iki kart aynı yerde bitiyor.
     * Liste kartları eskiden hug ediyordu: 3 satırlık Hesaplar yanındaki boş
     * Pozisyonlar kartından kısa kalınca satırın altında ızgara boşluğu
     * görünüyordu (canlıda ölçüldü). Izgaranın varsayılanı `stretch`; fazlalık
     * artık kartın İÇİNDE değerlendiriliyor: `ListeGrup` gövdeyi `flex-1` yapıp
     * dipnotu dibe yapıştırıyor, `GrafikKart` fazlalığı gövdenin üstüne ve
     * altına eşit dağıtıyor. İkisi de altında ölü alan bırakmıyor.
     *
     * ⚠️ `self-start` geri konulacaksa `md:` önekiyle konulmak zorunda: mobilde
     * kap `md:grid` değil düz `flex-col`, çapraz eksen **yatay** — orada
     * `self-start` dikey germeyi değil GENİŞLİĞİ kapatıyor ve kart
     * min-content'ine shrink-wrap ediyor. `truncate` (`white-space: nowrap`)
     * yüzünden min-content metnin tam genişliği: 320px'lik sayfada 74px yatay
     * taşma ölçülmüştü ve taşma `fixed` sheet'lere de sıçrıyordu.
     */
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
          // Pano kartı: başlık içeride kalıyor, yanındaki `GrafikKart` ile aynı hizada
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

    /* HIG: "If you simply need to provide data… consider offering the data in a
       list or table" — pozisyonlar grafik değil tablo. */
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
                    {/* 🔴 TUTAR + YÜZDE, yalnız yüzde değil. Tek başına "+%3,4"
                        cebe giren parayı söylemiyor; kullanıcı her seferinde
                        değerle çarpmak zorunda kalıyordu. Midas da ikisini yan
                        yana veriyor.

                        🔴 OK İŞARETİ YOK — bu satırda gereksiz. WCAG 1.4.1
                        yönü rengin dışında bir şeyin taşımasını istiyor;
                        `tlIsaretli` zaten "+"/"−" basıyor, ok üçüncü kez aynı
                        şeyi söylüyordu. 320px'te AFA satırı `3.000 pay · 1,…`
                        diye kırpılıyordu (101px gerekiyor, 89px vardı); oku
                        düşürmek sağ sütunu daraltıp soldaki metni kurtarıyor.
                        Ekran okuyucu yönü `sr-only` metinden almaya devam
                        ediyor. */}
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
                {/*
                Uzun açıklama satırda etiket olarak durunca üç satıra sarıp
                düzeni bozuyordu. Bilgi ikon olarak duruyor, metin üzerine
                gelince açılıyor; eksik veri uyarı ikonuyla ayrışıyor.
              */}
                <span className="flex items-center gap-1.5">
                  <span className="num text-body font-[590]">{p.sembol}</span>
                  {p.not && <AracIpucu metin={p.not} ton={p.deger === null ? "hata" : "uyari"} />}
                </span>
                {/* 🔴 SON FİYAT, ORTALAMA MALİYET DEĞİL. Özet'in sorusu "şu an
                    ne durumda"; ortalama maliyet onu değil "ne ödedim"i
                    cevaplıyor ve zaten Portföy listesinde ve pozisyon
                    detayında duruyor. Midas da satır altında güncel birim
                    fiyatı gösteriyor. Fiyat çekilemediyse sayı hiç yazılmıyor —
                    eski fiyatı güncelmiş gibi göstermek yanıltırdı. */}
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
      {/*
        `Fragment` DOM düğümü üretmiyor: ızgara doğrudan kartların kendisini
        çocuk olarak görüyor. Sarmalayıcı bir `div` konsaydı `col-span`
        sınıfları bir seviye içeride kalır ve hepsi 1 kolonluk hücrelere
        düşerdi.
      */}
      {sira.map((id) => (
        <Fragment key={id}>{kartlar[id]}</Fragment>
      ))}
    </div>
  );
}
