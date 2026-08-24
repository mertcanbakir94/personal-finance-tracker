"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlanGrafik } from "@/components/grafik/alan-grafik";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { useAksiyon } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { Uyari } from "@/components/ui/uyari";
import { GRUP_ADI } from "@/config/taksonomi";
import { hesapArsivle } from "@/features/hesaplar/actions";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import { delta, tarihUzun, tl, tlIsaretli } from "@/lib/bicimle";
import { hesapSerisi, hesapSnapshotlari } from "@/lib/hesap-serisi";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU } from "@/lib/ornek-veri";

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

/**
 * Hesap detayı — bakiye serisi + snapshot geçmişi (site-haritasi §1).
 *
 * 🔴 Ekranın işi tek bir soruyu kapatmak: **"bu rakam doğru mu, en son ne zaman
 * güncelledim?"** Bu yüzden snapshot geçmişi grafiğin altında, tarihleri ve
 * aradaki farklarıyla duruyor. Yalnız grafik gösterilseydi "hangi gün neyi
 * yazdım" sorusu cevapsız kalırdı.
 *
 * 🔴 "Bakiye güncelle" burada, "Ekle" listesinde değil: bakiye düzeltmek ekleme
 * değil **mutabakat** — var olan bir kaydı gerçekle hizalama işi. Sheet'in tek
 * kopyası kabukta yaşıyor (`layout/aksiyon-sheet.tsx`), buradan `ac("bakiye")`
 * ile açılıyor.
 */
export function HesapIcerik({ kayit }: { kayit: HesapKaydi }) {
  const ac = useAksiyon();
  const bildir = useBildirim();
  const router = useRouter();
  const [onayAcik, setOnayAcik] = useState(false);
  const [arsivleniyor, setArsivleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  /*
   * Hesap SUNUCUDAN geliyor, burada aranmıyor. Eskiden `hesaplar.find(id)` ile
   * sentetik listeden çekiliyordu; artık kayıt Supabase'ten okunup prop olarak
   * iniyor (AGENTS §5) ve "bulunamadı" hâli sunucuda `notFound()` ile kapanıyor.
   * Tutarlar sınırdan string kuruş olarak geçip burada bigint'e dönüyor
   * (`features/hesaplar/tipler.ts`).
   */
  const hesap = kayittanHesap(kayit);

  /*
   * 🔴 BAŞARIDAN SONRA LİSTEYE DÖNÜLÜYOR. Arşivlenen hesap sorgudan düşüyor
   * (`aktif = true` süzgeci), yani bu sayfada kalmak kullanıcıyı `notFound()`a
   * ya da bir sonraki yenilemede ölü bir 404'e bırakırdı. Aynı gerekçe
   * `form/lot-eylem-sheet.tsx › silindi` geri çağrısında da yazılı.
   */
  const arsivle = async () => {
    setArsivleniyor(true);
    setHata(null);
    const sonuc = await hesapArsivle(hesap.id, true);
    setArsivleniyor(false);

    /* Hata uyarının İÇİNDE kalıyor — karar burada veriliyor. */
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }

    setOnayAcik(false);
    router.push("/ayarlar/hesaplar");
    /* Ton "uyarı", "başarı" değil: iş istendiği gibi bitti ama sonuç bir kayıp
       değil bir kapanış — ve geri alma yolunu söylemek zorunda. */
    bildir({
      ton: "uyari",
      baslik: "Hesap arşivlendi",
      aciklama: `${hesap.ad} listelerden düştü. Arşiv bölümünden geri alabilirsin.`,
    });
  };

  const seri = hesapSerisi(hesap);
  /* En yeni üstte: kullanıcı "son ne yazdım" diye bakıyor. Türetim kronolojik,
     gösterim tersi — ikisi farklı işler. */
  const snapshotlar = [...hesapSnapshotlari(hesap)].reverse();

  const oncekiBakiye = hesap.bakiye - hesap.fark;
  /* Oran veriden türetilir. Önceki bakiye sıfırsa yüzde tanımsız — sabit bir
     "%100" yazmak yeni açılmış hesabı roket gibi gösterirdi. */
  const farkOran = oncekiBakiye === 0n ? undefined : Number(hesap.fark) / Number(oncekiBakiye);

  return (
    <Sayfa
      baslik={hesap.ad}
      geri={{ href: "/ayarlar/hesaplar", etiket: "Hesaplar" }}
      ekleButonu={false}
      aksiyon={
        <Buton boy="sm" onClick={() => ac("bakiye")}>
          <Ikon ad="refresh" />
          Bakiye güncelle
        </Buton>
      }
    >
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        {/* ── Bakiye + snapshot serisi ── */}
        <Kart className="flex flex-col md:col-span-12">
          <Metrik etiket="Bakiye" deger={hesap.bakiye} fark={hesap.fark} farkOran={farkOran} />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <span
              aria-hidden
              className="grid size-5 shrink-0 place-items-center rounded-[6px] bg-[var(--fill-3)]"
            >
              <Ikon ad={HESAP_TIPI_IKONU[hesap.tip]} boy={12} />
            </span>
            {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum} · son güncelleme{" "}
            {tarihUzun(hesap.sonSnapshot)}
            {!hesap.netDegereDahil && <Rozet ton="uyari">Net servete girmiyor</Rozet>}
          </p>

          <p className="mt-3 text-footnote text-[var(--label-2)]">
            Delta son 30 günün değişimi; eğri aylık snapshot serisi.
            {hesap.paraBirimi !== "TRY" &&
              ` Tutarlar ${hesap.paraBirimi} bakiyenin TL karşılığı — kur işlem anında dondurulur, sonradan yeniden hesaplanmaz.`}
          </p>

          <div className="mt-2">
            <AlanGrafik veri={seri} seriAdi="Bakiye" renk="var(--seri-blue)" etiketUzunlugu={3} />
          </div>
        </Kart>

        {/* ── Snapshot geçmişi ── */}
        <ListeGrup
          baslik="Snapshot geçmişi"
          baslikYeri="kartta"
          aksiyon={
            <Buton boy="sm" gorunum="renkli" onClick={() => ac("bakiye")}>
              <Ikon ad="refresh" />
              Güncelle
            </Buton>
          }
          dipnot="Her güncelleme bakiyeyi EZMEZ, tarihli yeni bir satır yazar. Geçmiş net servet eğrisinin geriye doğru doğru kalmasının tek yolu bu."
          /*
           * 🔴 `self-start` YALNIZCA `lg`den itibaren — ızgara orada ikiye
           * bölünüyor. `lg` altında kap düz `flex-col`, yani çapraz eksen
           * YATAY: `self-start` orada dikey germeyi değil GENİŞLİĞİ kapatıyor
           * ve kart min-content'ine shrink-wrap ediyor. Ölçüldü: 320px'te
           * sayfa 87px yatay taşıyordu. Tam gerekçe `ozet-icerik.tsx` ve
           * `components/piyasa/piyasa-kart.tsx`te.
           */
          className="md:col-span-12 lg:col-span-6 lg:self-start"
        >
          {snapshotlar.map((s) => {
            const sd = s.fark === null ? null : delta(s.fark);
            return (
              <ListeSatir
                key={s.tarih}
                chevronlu={false}
                sag={
                  <span className="text-right">
                    <span className="num block text-body font-[590] text-[var(--label)]">
                      {tl(s.deger)}
                    </span>
                    {sd && s.fark !== null ? (
                      <span
                        className="num block text-caption-1"
                        style={{ color: DELTA_RENK[sd.yon] }}
                      >
                        <span aria-hidden>{sd.ok}</span> {tlIsaretli(s.fark)}
                        <span className="sr-only"> {sd.sr}</span>
                      </span>
                    ) : (
                      <span className="block text-caption-1 text-[var(--label-3)]">ilk kayıt</span>
                    )}
                  </span>
                }
              >
                <span className="block truncate text-body">{tarihUzun(s.tarih)}</span>
              </ListeSatir>
            );
          })}
        </ListeGrup>

        {/* ── Künye ve ilgili ekranlar ── */}
        {/* `self-start` yine yalnızca `lg`den itibaren — gerekçe yukarıdaki
            "Snapshot geçmişi" kartında. */}
        <div className="flex flex-col gap-6 md:col-span-12 lg:col-span-6 lg:self-start">
          <ListeGrup baslik="Hesap bilgileri" baslikYeri="kartta">
            <ListeSatir
              chevronlu={false}
              sag={<span className="text-body">{GRUP_ADI[hesap.grup]}</span>}
            >
              <span className="block text-body text-[var(--label-2)]">Grup</span>
            </ListeSatir>
            <ListeSatir
              chevronlu={false}
              sag={<span className="text-body">{HESAP_TIPI_ADI[hesap.tip]}</span>}
            >
              <span className="block text-body text-[var(--label-2)]">Tip</span>
            </ListeSatir>
            <ListeSatir
              chevronlu={false}
              sag={<span className="num text-body">{hesap.paraBirimi}</span>}
            >
              <span className="block text-body text-[var(--label-2)]">Para birimi</span>
            </ListeSatir>
            <ListeSatir
              chevronlu={false}
              sag={
                hesap.netDegereDahil ? (
                  <Rozet ton="pozitif">Dahil</Rozet>
                ) : (
                  <Rozet ton="uyari">Hariç</Rozet>
                )
              }
            >
              <span className="block text-body text-[var(--label-2)]">Net servete</span>
            </ListeSatir>
          </ListeGrup>

          <ListeGrup
            baslik="İlgili"
            baslikYeri="kartta"
            dipnot="Bakiye bu ekranda, maliyet ve kâr-zarar Portföy'de tutulur: biri hesabın bugünkü değerini, diğeri kaça alındığını anlatır."
          >
            {/* Yatırım hesabının pozisyon defteri Portföy'de: iki ekran aynı
                varlığın iki farklı sorusuna cevap veriyor, aralarında yol olmalı. */}
            {hesap.grup === "yatirim" && (
              <ListeSatir
                href="/portfoy"
                sol={
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                  >
                    <Ikon ad="chart-pie" boy={16} />
                  </span>
                }
              >
                <span className="block text-body">Portföy</span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  Bu varlığın lotları, ortalama maliyeti ve K/Z'si
                </span>
              </ListeSatir>
            )}

            <ListeSatir
              href="/ayarlar/hesaplar"
              sol={
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                >
                  <Ikon ad="bank" boy={16} />
                </span>
              }
            >
              <span className="block text-body">Hesap ayarları</span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                Tüm hesapları gör, yenisini ekle
              </span>
            </ListeSatir>

            <ListeSatir
              href="/ayarlar/veri"
              sol={
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                >
                  <Ikon ad="database" boy={16} />
                </span>
              }
            >
              <span className="block text-body">Veri ve export</span>
              <span className="block truncate text-footnote text-[var(--label-2)]">
                Snapshot geçmişini CSV ya da JSON olarak indir
              </span>
            </ListeSatir>
          </ListeGrup>

          {/*
            🔴 ARŞİVLE, SİL DEĞİL (kullanıcı kararı 10 Ağu 2026 — gerekçe
            `features/hesaplar/actions.ts › hesapArsivle`). Hesap listelerden ve
            net servetten düşüyor, `bakiye_snapshotlari` satırları duruyor;
            geçmiş net servet eğrisi bozulmuyor.

            Yeri hesabın KENDİ sayfası: bir hesabı kapatma kararı o hesaba
            bakarken veriliyor, ayarlar listesinde gezerken değil. Geri alma
            ayarlardaki Arşiv bölümünde — yıkıcı yön burada, kurtarma orada.
          */}
          <ListeGrup
            baslik="Hesabı kapat"
            dipnot="Arşivlenen hesap listelerden ve net servetten düşer. Bakiye geçmişi silinmez, istediğin zaman geri alırsın."
          >
            {/* İKON YOK ve bu kasıtlı: ölçekte arşivi anlatan bir glif
                bulunmuyor, `trash` ise düpedüz yanlış olurdu — çöp kutusu
                "sil" demek ve arşivleme tam olarak silmemek. Yanlış metafor,
                metaforsuzluktan pahalı. */}
            <div className="px-5 py-4">
              <Buton gorunum="yikici" disabled={arsivleniyor} onClick={() => setOnayAcik(true)}>
                Arşivle
              </Buton>
            </div>
          </ListeGrup>
        </div>
      </div>

      <Uyari
        acik={onayAcik}
        kapat={() => {
          setHata(null);
          setOnayAcik(false);
        }}
        yikici
        /* Somut sonuç, "emin misin?" değil — projedeki bütün onayların kuralı. */
        baslik={`${hesap.ad} arşivlensin mi?`}
        mesaj="Hesap listelerden ve net servetten düşer. Bakiye geçmişi silinmez; Ayarlar › Hesaplar'dan geri alabilirsin."
        onayEtiketi="Arşivle"
        calisiyorEtiketi="Arşivleniyor…"
        calisiyor={arsivleniyor}
        hata={hata}
        onayla={() => void arsivle()}
      />
    </Sayfa>
  );
}
