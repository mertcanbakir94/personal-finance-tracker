"use client";

import { CiftCizgi } from "@/components/grafik/cift-cizgi";
import { Donut } from "@/components/grafik/donut";
import { GrafikKart } from "@/components/grafik/grafik-kart";
import { Sparkline } from "@/components/grafik/sparkline";
import { YiginBar } from "@/components/grafik/yigin-bar";
import { Ikon } from "@/components/ikon";
import { useAksiyon } from "@/components/layout/kabuk";
import { NetServetKart } from "@/components/net-servet/net-servet-kart";
import { PiyasaKart } from "@/components/piyasa/piyasa-kart";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { delta, gorelizaman, tarih, tl, tlIsaretli, yuzde } from "@/lib/bicimle";
import {
  ayristirma,
  ayristirmaSerileri,
  HESAP_TIPI_IKONU,
  hesaplar,
  pozisyonlar,
  reelGetiri,
  tazelik,
  varlikDagilimi,
} from "@/lib/ornek-veri";
import type { PiyasaSonucu } from "@/lib/piyasa/tipler";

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

const ROZET_TONU = { taze: "pozitif", bayat: "uyari", eksik: "negatif" } as const;
const ROZET_METNI = { taze: "Güncel", bayat: "Bayat", eksik: "Eksik" } as const;

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

/**
 * Özet — V0'ın 7 widget'ı (feature-listesi §6).
 *
 * 🔴 A3 (günlük kontrol, 30 sn) bu ekranın üst bölgesinde yaşıyor: net servet,
 * delta ve veri tazeliği **kaydırmasız** görünmek zorunda. Kullanıcının tek
 * sorusu "zenginleşiyor muyum, bu rakam güncel mi?" — cevap ilk ekranda.
 *
 * 🔴 Kısmi hata > tam hata: bir fiyat çekilemediyse tüm ekran patlamaz, o satır
 * "—" gösterir ve rozet takar (site-haritasi §7).
 *
 * Masaüstünde 12 kolon grid, mobilde tek sütun dikey akış — aynı rota, farklı
 * yerleşim. Mobil sıra niyete göre: hero → dağılım → "gerçek mi kur mu" →
 * reel getiri → hesaplar → pozisyonlar → tazelik.
 */
export function OzetIcerik({ durum, piyasa }: { durum: OzetDurum; piyasa: PiyasaSonucu }) {
  const ac = useAksiyon();

  if (durum === "bos") {
    return (
      <BosDurum
        ikon={<Ikon ad="piggy-bank" boy={44} />}
        baslik="Henüz hesap eklemedin"
        aciklama="İlk hesabını ekle, net servetini görmeye başla."
        eylem={
          // Kritik yolda ilk eklenen şey neredeyse her zaman bir cüzdan
          // hesabı — kategori listesini atlayıp doğrudan oraya gidiyor.
          <Buton boy="lg" onClick={() => ac("cuzdan")}>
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

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
      {/* ── 1 · Net Servet — hero, kaydırmasız bölge ── */}
      {/*
        🔴 TEK KOLON MODÜLÜ: her satır 6/6. Önce hero satırı 8/4, altındakiler
        6/6 idi; dikey dikişler x=1035 ve x=845'e düşüyor, hiçbiri hizalanmıyordu
        (ölçüldü). Dashboard ızgarasında sütun kenarı satırdan satıra kaymaz —
        kayınca düzen keyfi görünür. Tam genişlik isteyen tek kart tazelik
        listesi, o da 12.

        Kırılım `md`de değil `lg`/`xl`de: sidebar 284px yiyor, 1029px'lik
        pencerede 6 kolonluk kart 330px'e düşüyor ve hesap adları "Ga…" diye
        kırpılıyordu. Yoğun liste kartları xl'e, grafikler lg'ye kadar tam
        genişlikte kalıyor.
      */}
      <NetServetKart className="md:col-span-12 lg:col-span-6" />

      {/*
        ── Piyasa ──
        Hero'nun hemen yanında, ilk satırda: A3 (günlük kontrol) kaydırmadan
        görünmeyi şart koşuyor ve kuru/gram altını her gün açan kullanıcı için
        bu kart tam olarak o akışın yemi. Aşağı alınsaydı günlük bakış her
        seferinde fazladan bir kaydırma isterdi.

        Satır böylece "benim durumum | piyasanın durumu" diye okunuyor.
      */}
      <PiyasaKart baslangic={piyasa} className="md:col-span-12 lg:col-span-6" />

      {/* ── 3 · Varlık Dağılımı ── */}
      <GrafikKart
        baslik="Varlık dağılımı"
        className="md:col-span-12 lg:col-span-6"
        fiyatTarihi="2026-08-07"
      >
        <Donut dilimler={varlikDagilimi} merkezEtiket="Toplam" />
      </GrafikKart>

      {/* ── 2 · Kur/Enflasyon Ayrıştırması ── */}
      <GrafikKart
        baslik="Bu artış gerçek mi, kur mu?"
        className="md:col-span-12 lg:col-span-6"
        fiyatTarihi="2026-08-07"
      >
        <YiginBar veri={ayristirma} seriler={ayristirmaSerileri} />
        <p className="mt-3 text-footnote text-[var(--label-2)]">
          Ağustos'taki <span className="num font-[590]">122.450 ₺</span> artışın{" "}
          <span className="num font-[590]">91.000 ₺</span>'si kur etkisi,{" "}
          <span className="num font-[590]">31.450 ₺</span>'si gerçek birikim. Enflasyon aynı dönemde{" "}
          <span className="num font-[590]">32.000 ₺</span> aşındırdı — sıfır çizgisinin altındaki
          bant.
        </p>
      </GrafikKart>

      {/* ── 5 · Reel Getiri ── */}
      <GrafikKart
        baslik="Reel getiri"
        className="md:col-span-12 lg:col-span-6"
        fiyatTarihi="2026-08-03"
      >
        <CiftCizgi veri={reelGetiri} />
        <p className="mt-3 text-footnote text-[var(--label-2)]">
          Nominal %43,5 · TÜFE ile düzeltilmiş <span className="num font-[590]">%11,6</span>.
          Bileşik formül: (1+nominal)/(1+enflasyon) − 1.
        </p>
      </GrafikKart>

      {/* ── 4 · Hesap Listesi ── */}
      {/*
        Liste kartları `self-start`: 5 satırlık Pozisyonlar'ı 8 satırlık
        Hesaplar'a kadar uzatmak altında kocaman bir ölü alan bırakırdı, listeyi
        dikeyde ortalamak da yanlış olurdu. Grafik kartları uzuyor (fazlalığı
        gövdelerinde ortalıyorlar), listeler hug ediyor.
      */}
      <ListeGrup
        baslik="Hesaplar"
        // Pano kartı: başlık içeride kalıyor, yanındaki `GrafikKart` ile aynı hizada
        baslikYeri="kartta"
        dipnot="Rakam gerçekle uyuşmuyorsa mutabakat yap — hesabın satırına dokun."
        className="self-start md:col-span-12 xl:col-span-6"
      >
        {hesaplar.map((h) => {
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

      {/* ── 6 · Portföy Pozisyonları ──
          HIG: "If you simply need to provide data… consider offering the data
          in a list or table" — pozisyonlar grafik değil tablo. */}
      <ListeGrup
        baslik="Pozisyonlar"
        baslikYeri="kartta"
        dipnot="Fiyatı çekilemeyen satır boş bırakılır — 1:1 veya sıfır varsayılmaz."
        className="self-start md:col-span-12 xl:col-span-6"
      >
        {pozisyonlar.map((p) => {
          const pd = p.kz === null ? null : delta(p.kz);
          return (
            <ListeSatir
              key={p.sembol}
              href={`/portfoy/${p.sembol}`}
              sag={
                <span className="text-right">
                  {p.deger === null ? (
                    <span className="num block text-body font-[590] text-[var(--label-3)]">—</span>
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
              <span className="block truncate text-footnote text-[var(--label-2)]">
                {p.adet.toLocaleString("tr-TR")} {p.birim} · ort. {tl(p.ortMaliyet)}
              </span>
            </ListeSatir>
          );
        })}
      </ListeGrup>

      {/* ── 7 · Veri Tazeliği ── */}
      <ListeGrup
        baslik="Veri tazeliği"
        baslikYeri="kartta"
        dipnot="Bayat rakama güvenip yanlış karar vermemek için her varlık sınıfının fiyat tarihi ayrı tutulur."
        className="md:col-span-12"
      >
        {tazelik.map((t) => (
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
    </div>
  );
}
