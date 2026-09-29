"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ayinGunuMetni } from "@/components/form/tekrar";
import { AlanGrafik, type AlanNoktasi } from "@/components/grafik/alan-grafik";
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
import { type HesapDetayi, kayittanHesap } from "@/features/hesaplar/tipler";
import { islemSil } from "@/features/islemler/actions";
import type { IslemKaydi } from "@/features/islemler/tipler";
import { type BakiyeNoktasi, gunlukNoktalar, islemEtkisi } from "@/lib/bakiye-defteri";
import { bugunIso, delta, tarih, tarihUzun, tl, tlIsaretli } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, kategoriler } from "@/lib/ornek-veri";

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

/** Bir geçmiş satırı: gerçek gün, değer, bir öncekine göre fark. */
interface GecmisSatiri {
  tarih: string;
  deger: bigint;
  /** İlk nokta açılışla aynıysa `null` — kıyaslanacak bir şey yok. */
  fark: bigint | null;
}

/**
 * Noktalar → en yeni üstte geçmiş listesi. İlk noktanın kıyası açılış:
 * kartın ilk harcaması "−54.066" diye görünmeli, "ilk kayıt" diye değil.
 */
function gecmisSatirlari(noktalar: readonly BakiyeNoktasi[], acilis: bigint): GecmisSatiri[] {
  return noktalar
    .map((n, i) => {
      const onceki = i === 0 ? acilis : (noktalar[i - 1]?.kurus ?? acilis);
      return {
        tarih: n.tarih,
        deger: n.kurus,
        fark: i === 0 && n.kurus === acilis ? null : n.kurus - onceki,
      };
    })
    .reverse();
}

/**
 * Grafik serisi — ilk kayıttan bugüne HER GÜN, gün-ay etiketiyle.
 *
 * Günlük doldurma eksenin zamanla orantılı olması için
 * (`bakiye-defteri.ts › gunlukNoktalar`). İlk nokta açılıştan farklıysa seri
 * bir gün önce "Açılış" ile başlıyor: tek harcamalı bir kartta düşüş
 * görünmezdi.
 */
function grafikSerisi(
  noktalar: readonly BakiyeNoktasi[],
  acilis: bigint,
  bugun: string,
): AlanNoktasi[] {
  const ilk = noktalar[0];
  const son = noktalar.at(-1);
  if (ilk === undefined || son === undefined) return [];
  /* İleri tarihli eski bir kayıt varsa seri onu da kapsıyor, kesilmiyor. */
  const bitis = son.tarih > bugun ? son.tarih : bugun;
  return [
    ...(ilk.kurus !== acilis ? [{ etiket: "Açılış", deger: Number(acilis) }] : []),
    ...gunlukNoktalar(noktalar, acilis, ilk.tarih, bitis).map((n) => ({
      etiket: tarih(n.tarih),
      deger: Number(n.kurus),
    })),
  ];
}

const kategoriAdi = (id: string) => kategoriler.find((k) => k.id === id)?.ad ?? "Diğer";

/** İşlem satırının ikonu: gelir, kartla gider, nakit gider. */
const islemIkonu = (i: IslemKaydi) =>
  i.tip === "gelir"
    ? "arrow-trend-up"
    : i.odemeYontemi === "kredi_karti"
      ? "credit-card"
      : "wallet";

/**
 * Hesap detayı — bakiye serisi, bakiye geçmişi ve işlemler (site-haritasi §1).
 *
 * 🔴 Ekranın işi tek bir soruyu kapatmak: **"bu rakam doğru mu, nereden
 * geldi?"** Bakiye geçmişi rakamın gün gün nasıl oluştuğunu, işlemler listesi
 * her değişimin sebebini gösteriyor. İkisi de gerçek kayıtlardan geliyor
 * (29 Eyl 2026'ya kadar geçmiş listesi örnek veri yardımcısından geçiyor,
 * tarihler uydurulmuş görünüyordu).
 *
 * 🔴 "Bakiye güncelle" burada, "Ekle" listesinde değil: bakiye düzeltmek ekleme
 * değil **mutabakat**. Sheet'in tek kopyası kabukta (`layout/aksiyon-sheet.tsx`).
 * Hisse ve fon hesabında yok: değerleri pozisyonlardan geliyor, sunucu da o
 * hesaplara bakiye yazmayı reddediyor.
 */
export function HesapIcerik({ detay }: { detay: HesapDetayi }) {
  const ac = useAksiyon();
  const bildir = useBildirim();
  const router = useRouter();
  const [onayAcik, setOnayAcik] = useState(false);
  const [arsivleniyor, setArsivleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [silinecek, setSilinecek] = useState<IslemKaydi | null>(null);
  const [siliniyor, setSiliniyor] = useState(false);
  const [silmeHatasi, setSilmeHatasi] = useState<string | null>(null);

  /* Tutarlar sınırdan string kuruş olarak geçip burada bigint'e dönüyor
     (`features/hesaplar/tipler.ts`). */
  const hesap = kayittanHesap(detay.kayit);
  const acilis = BigInt(detay.kayit.acilisKurus);
  const noktalar = detay.noktalar.map((n) => ({ tarih: n.tarih, kurus: BigInt(n.kurus) }));
  const borcHesabi = hesap.grup === "gider";
  const pozisyondan = hesap.tip === "hisse" || hesap.tip === "yatirim_fonu";

  /*
   * 🔴 BAŞARIDAN SONRA LİSTEYE DÖNÜLÜYOR. Arşivlenen hesap sorgudan düşüyor
   * (`aktif = true` süzgeci), yani bu sayfada kalmak kullanıcıyı `notFound()`a
   * bırakırdı.
   */
  const arsivle = async () => {
    setArsivleniyor(true);
    setHata(null);
    const sonuc = await hesapArsivle(hesap.id, true).catch(() => ({
      hata: "Bağlantı kurulamadı. Tekrar dene.",
    }));
    setArsivleniyor(false);

    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }

    setOnayAcik(false);
    router.push("/ayarlar/hesaplar");
    /* Ton "uyarı": iş bitti ama sonuç bir kapanış — ve geri alma yolunu
       söylemek zorunda. */
    bildir({
      ton: "uyari",
      baslik: "Hesap arşivlendi",
      aciklama: `${hesap.ad} listelerden düştü. Arşiv bölümünden geri alabilirsin.`,
    });
  };

  /* Silme bakiyeyi geri alıyor; sunucu `revalidatePath` ile sayfayı tazeliyor,
     liste ve rakamlar kendiliğinden güncelleniyor. */
  const sil = async () => {
    if (silinecek === null) return;
    setSiliniyor(true);
    setSilmeHatasi(null);
    const sonuc = await islemSil(silinecek.id).catch(() => ({
      hata: "Bağlantı kurulamadı. Tekrar dene.",
    }));
    setSiliniyor(false);

    if (sonuc.hata !== undefined) {
      setSilmeHatasi(sonuc.hata);
      return;
    }

    bildir({
      ton: "basari",
      baslik: "İşlem silindi",
      aciklama: `${kategoriAdi(silinecek.kategoriId)} · ${tl(BigInt(silinecek.tutarKurus))} bakiyeden geri alındı.`,
    });
    setSilinecek(null);
  };

  const seri = grafikSerisi(noktalar, acilis, bugunIso());
  const gecmis = gecmisSatirlari(noktalar, acilis);

  /* Oran yalnızca pozitif bir başlangıçtan anlamlı. Borçta (eksi taban) ya da
     sıfırdan başlayan hesapta yüzde işaretiyle birlikte yalan söylüyordu:
     borç −10.000 → −12.000 "(+%20)" gösteriyordu. */
  const oncekiBakiye = hesap.bakiye - hesap.fark;
  const farkOran = oncekiBakiye > 0n ? Number(hesap.fark) / Number(oncekiBakiye) : undefined;

  return (
    <Sayfa
      baslik={hesap.ad}
      geri={{ href: "/ayarlar/hesaplar", etiket: "Hesaplar" }}
      ekleButonu={false}
      aksiyon={
        pozisyondan ? undefined : (
          <Buton boy="sm" onClick={() => ac("bakiye")}>
            <Ikon ad="refresh" />
            Bakiye güncelle
          </Buton>
        )
      }
    >
      <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:gap-6">
        {/* ── Bakiye + seri ── */}
        <Kart className="flex flex-col md:col-span-12">
          <Metrik
            etiket={borcHesabi ? "Bakiye (borç)" : "Bakiye"}
            deger={hesap.bakiye}
            fark={hesap.fark}
            farkOran={farkOran}
          />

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
            {pozisyondan
              ? "Değer pozisyonlardan hesaplanıyor; lotları Portföy'de."
              : "Değişim son 30 günün farkı; eğri günlük bakiye, kayıt olmayan gün bir öncekini taşır."}
            {borcHesabi && " Eksi bakiye borç demek: harcama eksiyi büyütür."}
          </p>

          {seri.length >= 2 ? (
            <div className="mt-2">
              <AlanGrafik veri={seri} seriAdi="Bakiye" renk="var(--seri-blue)" etiketUzunlugu={6} />
            </div>
          ) : (
            !pozisyondan && (
              <p className="mt-2 text-footnote text-[var(--label-2)]">
                Eğri için en az iki kayıt gerekiyor: bir işlem ya da bakiye güncellemesi ikinci
                noktayı yazar.
              </p>
            )
          )}
        </Kart>

        {/* ── İşlemler ── */}
        {!pozisyondan && (
          <ListeGrup
            baslik="İşlemler"
            baslikYeri="kartta"
            dipnot={
              detay.islemSayisi > detay.islemler.length
                ? `Son ${detay.islemler.length} işlem gösteriliyor (toplam ${detay.islemSayisi}). Tamamı Ayarlar › Veri'deki dışa aktarımda.`
                : "Bir işlemi silmek etkisini bakiyeden de geri alır."
            }
            /* `self-start` yalnızca `lg`den itibaren — gerekçe aşağıdaki
               "Bakiye geçmişi" kartında. */
            className="md:col-span-12 lg:col-span-6 lg:self-start"
          >
            {detay.islemler.length === 0 ? (
              <ListeSatir chevronlu={false}>
                <span className="block text-body text-[var(--label-2)]">Henüz işlem yok</span>
                <span className="block text-footnote text-[var(--label-3)]">
                  Gelir ve giderler "Ekle"den girilir ve burada listelenir.
                </span>
              </ListeSatir>
            ) : (
              detay.islemler.map((i) => {
                const etki = islemEtkisi(i.tip, BigInt(i.tutarKurus));
                const d = delta(etki);
                const ek = [
                  i.tekrarGunu !== null ? `her ayın ${ayinGunuMetni(i.tekrarGunu)}` : null,
                  i.not,
                ]
                  .filter((p): p is string => p !== null && p !== "")
                  .join(" · ");
                return (
                  <ListeSatir
                    key={i.id}
                    chevronlu={false}
                    sol={
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
                      >
                        <Ikon ad={islemIkonu(i)} boy={16} />
                      </span>
                    }
                    sag={
                      <span className="flex items-center gap-1">
                        <span
                          className="num text-body font-[590]"
                          style={{ color: DELTA_RENK[d.yon] }}
                        >
                          {tlIsaretli(etki)}
                          <span className="sr-only"> {i.tip === "gelir" ? "gelir" : "gider"}</span>
                        </span>
                        {/* 44×44 dokunma hedefi; görsel 16px ikon. Satırın
                            kendisi tıklanabilir değil — yanlışlıkla silme
                            ihtimali yalnızca bu düğmede. */}
                        <button
                          type="button"
                          onClick={() => {
                            setSilmeHatasi(null);
                            setSilinecek(i);
                          }}
                          aria-label={`${kategoriAdi(i.kategoriId)} işlemini sil`}
                          className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-[var(--label-3)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)] hover:text-[var(--red-metin)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
                        >
                          <Ikon ad="trash" boy={16} />
                        </button>
                      </span>
                    }
                  >
                    <span className="block truncate text-body">{kategoriAdi(i.kategoriId)}</span>
                    <span className="num block truncate text-footnote text-[var(--label-2)]">
                      {tarihUzun(i.tarih)}
                      {ek !== "" && ` · ${ek}`}
                    </span>
                  </ListeSatir>
                );
              })
            )}
          </ListeGrup>
        )}

        {/* ── Bakiye geçmişi ── */}
        {gecmis.length > 0 && (
          <ListeGrup
            baslik="Bakiye geçmişi"
            baslikYeri="kartta"
            aksiyon={
              pozisyondan ? undefined : (
                <Buton boy="sm" gorunum="renkli" onClick={() => ac("bakiye")}>
                  <Ikon ad="refresh" />
                  Güncelle
                </Buton>
              )
            }
            dipnot="Bakiye ezilmez, her gün için tarihli bir satır tutulur. Geçmiş tarihli bir işlem o günden sonraki satırları da aynı tutarda kaydırır."
            /*
             * 🔴 `self-start` YALNIZCA `lg`den itibaren — ızgara orada ikiye
             * bölünüyor. `lg` altında kap düz `flex-col`, yani çapraz eksen
             * YATAY: `self-start` orada dikey germeyi değil GENİŞLİĞİ kapatıyor
             * ve kart min-content'ine shrink-wrap ediyor (320px'te 87px yatay
             * taşma ölçülmüştü).
             */
            className="md:col-span-12 lg:col-span-6 lg:self-start"
          >
            {gecmis.map((s) => {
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
                        <span className="block text-caption-1 text-[var(--label-3)]">
                          ilk kayıt
                        </span>
                      )}
                    </span>
                  }
                >
                  <span className="block truncate text-body">{tarihUzun(s.tarih)}</span>
                </ListeSatir>
              );
            })}
          </ListeGrup>
        )}

        {/* ── Künye ve ilgili ekranlar ── */}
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
                Bakiye geçmişini ve işlemleri dışa aktar
              </span>
            </ListeSatir>
          </ListeGrup>

          {/*
            🔴 ARŞİVLE, SİL DEĞİL (kullanıcı kararı 10 Ağu 2026 — gerekçe
            `features/hesaplar/actions.ts › hesapArsivle`). Hesap listelerden ve
            net servetten düşüyor, `bakiye_snapshotlari` satırları duruyor.
          */}
          <ListeGrup
            baslik="Hesabı kapat"
            dipnot="Arşivlenen hesap listelerden ve net servetten düşer. Bakiye geçmişi silinmez, istediğin zaman geri alırsın."
          >
            {/* İKON YOK ve bu kasıtlı: `trash` "sil" demek ve arşivleme tam
                olarak silmemek. Yanlış metafor, metaforsuzluktan pahalı. */}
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

      <Uyari
        acik={silinecek !== null}
        kapat={() => {
          setSilmeHatasi(null);
          setSilinecek(null);
        }}
        yikici
        baslik={
          silinecek === null
            ? "İşlem silinsin mi?"
            : `${kategoriAdi(silinecek.kategoriId)} · ${tl(BigInt(silinecek.tutarKurus))} silinsin mi?`
        }
        mesaj={
          silinecek === null
            ? undefined
            : /* Tekrar kuralı en son örnekte yaşıyor (`scripts/tekrar-uret.ts`):
                 onu silmek sonraki ayları da durdurur — kullanıcı bunu bilmeli. */
              `${tarihUzun(silinecek.tarih)} tarihli kayıt silinir ve etkisi bakiyeden geri alınır.${
                silinecek.tekrarGunu !== null ? " Aylık tekrar da durur." : ""
              } Geri alınamaz.`
        }
        onayEtiketi="Sil"
        calisiyorEtiketi="Siliniyor…"
        calisiyor={siliniyor}
        hata={silmeHatasi}
        onayla={() => void sil()}
      />
    </Sayfa>
  );
}
