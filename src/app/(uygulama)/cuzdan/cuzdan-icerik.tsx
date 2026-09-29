"use client";

import { Ikon } from "@/components/ikon";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, type Hesap, hesaplar } from "@/lib/ornek-veri";
import type { Kurus } from "@/lib/para";

/**
 * Cüzdan — **hesaplardaki toplam nakit ve hangi hesapta ne kadar durduğu.**
 *
 * Kullanıcı kararı 11 Ağu 2026: *"Cüzdan (yani nakit para), bu hesaplardaki
 * toplam nakit miktarını temsil edecek. Hangi hesapta ne kadar."*
 *
 * 🔴 EKRANIN OMURGASI: bir hero toplam, altında hesap satırları. Sıra
 * kullanıcının sorduğu sırayla aynı — önce "ne kadarım var", sonra "nerede".
 * Ters çevrilseydi toplamı kullanıcı kendi kafasında toplamak zorunda kalırdı.
 *
 * 🔴 KART BORCU TOPLAMA KATILMIYOR, AYRI BÖLÜMDE (kullanıcı kararı: *Nakit +
 * kredi kartı*). Hero "harcayabileceğin para"yı söylüyor; borcu oradan düşmek
 * iki farklı soruyu tek sayıda eritirdi. Net servet zaten Özet'in işi ve orada
 * kart borcu negatif giriyor — aynı hesabı ikinci kez yapmıyoruz.
 *
 * 🔴 YATIRIM HESAPLARI BURADA YOK. Döviz, altın, hisse, vadeli mevduat —
 * hiçbiri harcanabilir nakit değil, hepsinin Portföy'de kendi ekranı var. Bu
 * ayrım `ekle-akislari.md` §1'deki modelin ta kendisi: *"Cüzdan boşta duran
 * ₺'dir. Yatırım değer saklayan her şeydir."*
 *
 * İki CTA hero'nun İÇİNDE, nav bar'da değil: mobilde `Sayfa`'nın genel Ekle
 * butonu zaten gizli (ayrık **+** tab bar'da) ve HIG aynı ekranda iki birincil
 * aksiyon butonu istemiyor. Hero içinde "Nakit ekle" dolgulu, "Hesap ekle"
 * ikincil — hangisinin daha sık yapılacağı bu ağırlıktan okunuyor.
 */

/** Grubun toplamı — `bigint`, asla `number` (AGENTS §1). */
const topla = (liste: readonly Hesap[], sec: (h: Hesap) => Kurus): Kurus =>
  liste.reduce<Kurus>((toplam, h) => toplam + sec(h), 0n);

/** Hesap satırının sağ tarafı: tutar + son snapshot günü. */
function TutarSutunu({ tutar, gun }: { tutar: Kurus; gun: string }) {
  return (
    <span className="text-right">
      <span className="num block text-body text-[var(--label)]">{tl(tutar)}</span>
      {/*
        Snapshot tarihi tutarın ALTINDA: "bunu güncellemiş miydim?" sorusu tam
        da tutara bakarken doğuyor, ayrı bir ekranda değil.
      */}
      <span className="block text-caption-1 text-[var(--label-3)]">{tarih(gun)}</span>
    </span>
  );
}

/** Satır ikonu kabı — listeler arasında tek kopya. */
function SatirIkonu({ hesap }: { hesap: Hesap }) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
    >
      <Ikon ad={HESAP_TIPI_IKONU[hesap.tip]} boy={16} />
    </span>
  );
}

export function CuzdanIcerik({ kayitlar }: { kayitlar: readonly HesapKaydi[] }) {
  const ac = useAksiyon();
  /* Örnek hesaplar yalnızca yöneticiye ve yalnızca gerçek hesap yokken —
     `lib/ornek-veri-kapisi.ts`. İki küme hiçbir zaman aynı listede görünmüyor. */
  const ornekVeri = useOrnekVeri();
  const gorunenHesaplar =
    kayitlar.length > 0 ? kayitlar.map(kayittanHesap) : ornekVeri ? hesaplar : [];

  const nakitHesaplar = gorunenHesaplar.filter((h) => h.grup === "cuzdan");
  const kartlar = gorunenHesaplar.filter((h) => h.tip === "kredi_karti");

  /* 🔴 Toplam, satırlardan değil NET SERVETE GİRENLERDEN (29 Eyl 2026, grafik
     testi). "Net servete girmiyor" rozetli hesap listede duruyor ama Özet'teki
     net servet onu saymıyor; burada sayılınca aynı nakit iki ekranda iki ayrı
     toplam veriyordu. Kural `ozet-icerik.tsx › netDegereGirenler` ile aynı. */
  const toplanacakNakit = nakitHesaplar.filter((h) => h.netDegereDahil);
  const toplamNakit = topla(toplanacakNakit, (h) => h.bakiye);
  const toplamFark = topla(toplanacakNakit, (h) => h.fark);

  /*
   * Kart bakiyesi borçken NEGATİF (`negatif_bakiye_izinli`, `actions.ts ›
   * krediKartiOlustur`). İşareti çevirip "borç" olarak okuyoruz. Fazla ödenmiş
   * bir kart toplamı eksiye düşürebilir; `tl()` işareti gösteriyor, mutlak
   * değer alıp gerçeği gizlemiyoruz.
   */
  const toplanacakKartlar = kartlar.filter((h) => h.netDegereDahil);
  const kartBorcu = topla(toplanacakKartlar, (h) => -h.bakiye);

  /* En taze snapshot günü. ISO `YYYY-MM-DD` sabit genişlikte, o yüzden
     sözlüksel sıra kronolojik sırayla aynı — tarih ayrıştırmaya gerek yok. */
  const sonGuncelleme = toplanacakNakit.reduce(
    (enSon, h) => (h.sonSnapshot > enSon ? h.sonSnapshot : enSon),
    toplanacakNakit[0]?.sonSnapshot ?? "",
  );

  if (gorunenHesaplar.length === 0) {
    return (
      <Sayfa baslik="Cüzdan" ekleButonu={false}>
        <BosDurum
          ikon={<Ikon ad="wallet" boy={44} />}
          baslik="Henüz hesap yok"
          aciklama="Banka hesabını ekle; nakitin hangi hesapta ne kadar durduğu buradan izlenir."
          eylem={
            <Buton boy="lg" onClick={() => ac("hesap")}>
              <Ikon ad="plus" />
              Hesap ekle
            </Buton>
          }
        />
      </Sayfa>
    );
  }

  return (
    <Sayfa baslik="Cüzdan" ekleButonu={false}>
      <div className="flex flex-col gap-6">
        {/* ── 1 · Hero: toplam nakit + iki CTA ── */}
        <Kart className="flex flex-col">
          {/*
            `farkOran` VERİLMİYOR. Oran, önceki toplama bölmek demek ve o toplam
            sıfır olabiliyor (ilk hesap bugün açıldıysa) — "%∞" yazan bir satır
            uydurma bir kesinlik olurdu. Mutlak delta zaten okunuyor.
          */}
          <Metrik etiket="Toplam nakit" deger={toplamNakit} fark={toplamFark} />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <Ikon ad="clock" boy={12} />
            {toplanacakNakit.length} hesap
            {toplanacakNakit.length < nakitHesaplar.length && (
              <> · {nakitHesaplar.length - toplanacakNakit.length} hesap toplama girmiyor</>
            )}
            {sonGuncelleme !== "" && <> · son güncelleme {tarih(sonGuncelleme)}</>}
            {toplanacakKartlar.length > 0 && <Rozet ton="uyari">Kart borcu {tl(kartBorcu)}</Rozet>}
          </p>

          {/*
            🔴 İKİ TEMEL CTA (kullanıcı kararı). Ağırlıkları eşit değil: nakit
            girişi ayda bir tekrarlanan iş, hesap açmak kurulumda bir kez olan.
            Dolgulu buton sık olana ait.
          */}
          {/*
            DAR EKRANDA ALT ALTA VE TAM GENİŞLİK, `sm`den itibaren yan yana.
            Önce `flex-wrap` vardı ve 375px'te sarıyordu: iki buton 141 + 8 +
            150 = 299px, kartın iç genişliği 287px (ölçüldü). Sarınca ikisi de
            kendi içeriği kadar kalıyor — sola yaslı, farklı genişlikte, bir
            hizasızlık gibi okunuyordu. Tam genişlik yığın bilinçli görünüyor
            ve dokunma hedefini de büyütüyor.
          */}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Buton boy="lg" className="w-full sm:w-auto" onClick={() => ac("nakit")}>
              <Ikon ad="plus" />
              Nakit ekle
            </Buton>
            <Buton
              boy="lg"
              gorunum="renkli"
              className="w-full sm:w-auto"
              onClick={() => ac("hesap")}
            >
              <Ikon ad="bank" />
              Hesap ekle
            </Buton>
          </div>
        </Kart>

        {/* ── 2 · Hangi hesapta ne kadar ── */}
        {nakitHesaplar.length > 0 && (
          <ListeGrup
            baslik="Hesaplar"
            dipnot="Tutarlar en son kaydettiğin değer. Değişince Nakit ekle ile güncelle — eski değer silinmez, tarihli seriye yeni bir nokta eklenir."
          >
            {nakitHesaplar.map((hesap) => (
              <ListeSatir
                key={hesap.id}
                href={`/hesap/${hesap.id}`}
                sol={<SatirIkonu hesap={hesap} />}
                sag={<TutarSutunu tutar={hesap.bakiye} gun={hesap.sonSnapshot} />}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-body">{hesap.ad}</span>
                  {/* Net servete girmeyen hesap sessizce saklanmıyor,
                      işaretleniyor — süzgeç olmadığı için tek ayırt edici bu. */}
                  {!hesap.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                </span>
              </ListeSatir>
            ))}
          </ListeGrup>
        )}

        {/* ── 3 · Kredi kartları — borç tarafı, toplamın dışında ── */}
        {kartlar.length > 0 && (
          <ListeGrup
            baslik="Kredi kartları"
            dipnot="Borç. Yukarıdaki toplam nakde katılmaz; net servete negatif girer."
          >
            {kartlar.map((kart) => (
              <ListeSatir
                key={kart.id}
                href={`/hesap/${kart.id}`}
                sol={<SatirIkonu hesap={kart} />}
                sag={<TutarSutunu tutar={kart.bakiye} gun={kart.sonSnapshot} />}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-body">{kart.ad}</span>
                  {/* Rozetteki borç toplamına girmeyen kart da işaretleniyor —
                      nakit listesindeki kuralın aynısı. */}
                  {!kart.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {HESAP_TIPI_ADI[kart.tip]} · {kart.kurum}
                </span>
              </ListeSatir>
            ))}
          </ListeGrup>
        )}

        {/* Hesap tanımlarını yönetmek ayrı bir iş: bu sayfa okuma yüzeyi,
            düzenleme ve arşivleme Ayarlar'da yaşıyor (kullanıcı kararı:
            *"Ayarlardaki Hesaplar kısmı kalacak yine."*). Yol buradan da
            görünüyor ki kullanıcı onu aramak zorunda kalmasın. */}
        <ListeGrup>
          <ListeSatir
            href="/ayarlar/hesaplar"
            sol={
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
              >
                <Ikon ad="settings" boy={16} />
              </span>
            }
          >
            <span className="block text-body text-[var(--blue-metin)]">Hesapları yönet</span>
            <span className="block text-footnote text-[var(--label-2)]">
              Ayarlar → Hesaplar · yatırım hesapları ve arşiv de orada
            </span>
          </ListeSatir>
        </ListeGrup>
      </div>
    </Sayfa>
  );
}
