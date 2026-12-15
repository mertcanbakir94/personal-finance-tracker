"use client";

import { useState } from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { gorelizaman, gorelizamanKisa, kotasyon, yuzde } from "@/lib/bicimle";
import type { PiyasaBicimi, PiyasaKalemi, PiyasaSonucu } from "@/lib/piyasa/tipler";
import { panoTazeligi } from "@/lib/piyasa/tipler";
import { sinif } from "@/lib/sinif";

const SEMBOL: Record<PiyasaBicimi, "₺" | "$" | undefined> = {
  try: "₺",
  usd: "$",
  // Endeks bir para tutarı değil: yanına ₺ koymak onu fiyat sanmaya davet olur
  endeks: undefined,
};

/** Satır ikonu — Hesaplar kartındaki `HESAP_TIPI_IKONU` ile aynı işi görür. */
const KALEM_IKONU: Record<string, IkonAdi> = {
  usdtry: "coins",
  eurtry: "coins",
  gbptry: "coins",
  gramaltin: "gem",
  xauusd: "gem",
  bist100: "chart-histogram",
};

/**
 * Yön işareti — renk TEK BAŞINA sinyal değil (HIG / WCAG 1.4.1).
 *
 * `bicimle.delta()` yeniden kullanılamıyor: o `Kurus` (bigint) alıyor,
 * buradaki değerler ise kotasyon, yani `number`. Aynı sözlük (▲ ▼ —) bilerek
 * korunuyor ki iki kartta aynı glif aynı anlama gelsin.
 */
function yon(oran: number): { ok: "▲" | "▼" | "—"; renk: string; sr: string } {
  if (oran > 0) return { ok: "▲", renk: "text-[var(--green-metin)]", sr: "artış" };
  if (oran < 0) return { ok: "▼", renk: "text-[var(--red-metin)]", sr: "azalış" };
  return { ok: "—", renk: "text-[var(--label-2)]", sr: "değişim yok" };
}

function Satir({ kalem }: { kalem: PiyasaKalemi }) {
  const isaret = kalem.degisimOrani === null ? null : yon(kalem.degisimOrani);

  return (
    <ListeSatir
      sol={
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
        >
          <Ikon ad={KALEM_IKONU[kalem.anahtar] ?? "coins"} boy={16} />
        </span>
      }
      sag={
        <span className="text-right">
          {/*
            Fiyat yoksa "—". 🔴 0 YAZILMAZ ve bu teorik değil: Truncgil'in
            `ONS` alanı canlıda `0` dönüyor, adaptör onu `null`'a çeviriyor
            (`kaynaklar.ts`). Ekran okuyucuya tam cümle gidiyor — tire tek
            başına "eksi" diye okunurdu.
          */}
          <span className="num block text-body font-[590] text-[var(--label)]">
            {kalem.deger === null ? (
              <>
                <span aria-hidden>—</span>
                <span className="sr-only">{kalem.ad} fiyatı alınamadı</span>
              </>
            ) : (
              kotasyon(kalem.deger, SEMBOL[kalem.bicim])
            )}
          </span>

          {/*
            🔴 Üç ayrı durum, üçünün de KENDİ metni var:
            · değer yok            → "fiyat yok"
            · değer var, delta yok → "günlük değişim yok"
            · ikisi de var         → ok + yüzde

            İkinci durum önce BOŞ bırakılmıştı; satır diğerlerinden sessizce
            farklı görünüyor ve "spot altın mı çalışmıyor?" diye sorduruyordu.
            Eksik veriyi göstermemek, eksik olduğunu söylememekle aynı şey
            değil — kartın geri kalanı da bu ayrımın üstüne kurulu.
            "%0" yazmak ise "sabit kaldı" yalanı olurdu.
          */}
          {kalem.deger === null ? (
            <span className="block text-caption-1 text-[var(--label-3)]">fiyat yok</span>
          ) : isaret !== null && kalem.degisimOrani !== null ? (
            <span className={sinif("num block text-caption-1", isaret.renk)}>
              {/* İki hane: piyasada günlük değişim böyle kote edilir */}
              <span aria-hidden>{isaret.ok}</span> {yuzde(kalem.degisimOrani, 2)}
              <span className="sr-only"> {isaret.sr}</span>
            </span>
          ) : (
            <span className="block text-caption-1 text-[var(--label-3)]">günlük değişim yok</span>
          )}
        </span>
      }
    >
      <span className="flex items-center gap-1.5">
        <span className="truncate text-body">{kalem.sembol}</span>
        {/*
          Açıklama alt satıra sığmaz; ikon + ipucu taşıyor.

          🔴 Ton kartta TAHMİN EDİLMİYOR, adaptörden geliyor. Değerin boş olup
          olmamasından çıkarılsaydı, fiyatı da değişimi de gayet yerinde olan
          spot altın satırı (notu yalnızca "türetildi" diyor) sarı ünlemle
          çıkardı — çalışan bir şeyi arızalı göstermek, arızayı gizlemek kadar
          yanlış. Notun neden yazıldığını yalnızca onu yazan yer bilir.
        */}
        {kalem.not !== undefined && <AracIpucu ton={kalem.notTonu ?? "uyari"} metin={kalem.not} />}
      </span>
      {/*
        🔴 Zaman damgası dar kapta KISALIYOR, kırpılmıyor.
        327px'lik kartta alt metne ~150px kalıyor; "Amerikan doları · 1 dakika
        önce" ≈ 175px olduğu için `truncate` devreye girip zamanı "…" ile
        kesiyordu (ölçüldü). Kesilmiş bir zaman damgası hiçbir şey söylemez —
        "1 dk" ise tam bilgiyi veriyor. Eşik kabın kendi genişliği: aynı kart
        masaüstünde 546px, mobilde 327px.
      */}
      {/*
        🔴 Kırpma ADI yiyor, zamanı DEĞİL. Tek bir `truncate` metnin SONUNU
        keser; zaman damgası sonda olduğu için "Borsa İstanbul 100 endeksi"
        gibi uzun bir adda tam korumak istediğimiz parça gidiyordu (ölçüldü:
        gereken 186px, kullanılabilir ~150px). Ad kendi `truncate`'ini alıyor,
        zaman `shrink-0` ile her koşulda ayakta kalıyor.
      */}
      <span className="flex items-baseline gap-1 text-footnote text-[var(--label-2)]">
        <span className="truncate">{kalem.ad}</span>
        {kalem.fiyatZamani !== null && (
          <span className="shrink-0 whitespace-nowrap">
            · <span className="@sm:hidden">{gorelizamanKisa(kalem.fiyatZamani)}</span>
            <span className="hidden @sm:inline">{gorelizaman(kalem.fiyatZamani)}</span>
          </span>
        )}
      </span>
    </ListeSatir>
  );
}

/** Yenile — 44×44 dokunma hedefi, görsel glif 16px (HIG). */
function YenileButonu({ yukleniyor, bas }: { yukleniyor: boolean; bas: () => void }) {
  return (
    <button
      type="button"
      onClick={bas}
      disabled={yukleniyor}
      aria-label={yukleniyor ? "Piyasa verisi yenileniyor" : "Piyasa verisini yenile"}
      // aria-live yok: durum zaten butonun etiketinde ve satırlardaki
      // zaman damgalarında; ayrıca duyurmak ekran okuyucuyu tekrara sokardı
      className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] disabled:text-[var(--label-3)]"
    >
      {/*
        Dönme SADECE geri bildirim değil: buton aynı anda pasifleşiyor ve
        etiketi değişiyor. Hareket tek sinyal olsaydı `prefers-reduced-motion`
        açık kullanıcıda hiçbir şey olmamış gibi görünürdü.
      */}
      <Ikon ad="refresh" boy={16} className={yukleniyor ? "animate-spin" : undefined} />
    </button>
  );
}

/**
 * Piyasa panosu — **canlı** kur, altın ve endeks.
 *
 * Hesaplar ve Pozisyonlar kartlarıyla aynı liste iskeleti: sol ikon karesi,
 * sembol + alt satırda uzun ad ve tazelik, sağda değer + günlük değişim.
 *
 * 🔴 İlk veri PROP'tan geliyor, `useEffect`'ten değil. Sayfa sunucuda
 * çizilirken kaynaklara gidiliyor (AGENTS §5), böylece kart ilk boyamada dolu
 * geliyor — istemcide çekseydik her açılışta boş bir iskelet ve ardından
 * içerik zıplaması olurdu. Buton yalnızca TAZELEME için ağa çıkıyor.
 *
 * ⚠️ Sparkline YOK: canlı kaynaklar geçmiş seri vermiyor. Faz 2'de `fiyatlar`
 * tablosu dolunca geri gelecek — o zamana kadar hiç çizilmeyecek bir bileşeni
 * kodda tutmanın anlamı yok.
 */
export function PiyasaKart({
  baslangic,
  className,
}: {
  baslangic: PiyasaSonucu;
  className?: string;
}) {
  const [sonuc, setSonuc] = useState(baslangic);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /*
   * 🔴 Sunucudan YENİ başlangıç gelince onu al. `useState(baslangic)` yalnızca
   * ilk mount'ta okunuyor; çekip-yenile `router.refresh()` ile sayfayı yerinde
   * tazeliyor ve kart bu olmadan eski fiyatları göstermeye devam ederdi.
   * React'in "prop değişince durumu ayarla" deseni — effect'siz, ek render'sız.
   */
  const [oncekiBaslangic, setOncekiBaslangic] = useState(baslangic);
  if (baslangic !== oncekiBaslangic) {
    setOncekiBaslangic(baslangic);
    setSonuc(baslangic);
    setHata(null);
  }

  const yenile = async () => {
    setYukleniyor(true);
    setHata(null);
    try {
      const yanit = await fetch("/api/piyasa?taze=1");
      const govde = await yanit.json();
      if (!yanit.ok) {
        // Sunucunun kullanıcıya dönük mesajı varsa onu göster; yoksa nötr metin
        setHata(typeof govde?.hata === "string" ? govde.hata : "Piyasa verisi alınamadı.");
        return;
      }
      setSonuc(govde as PiyasaSonucu);
    } catch {
      setHata("Bağlantı kurulamadı. İnternetini kontrol et.");
    } finally {
      setYukleniyor(false);
    }
  };

  const tazelik = panoTazeligi(sonuc.kalemler);

  /*
   * 🔴 Tazelik panonun EN ESKİ kalemine göre. En yenisini yazmak panoyu
   * olduğundan taze gösterirdi (gerekçe `tipler.ts`).
   */
  const dipnot =
    hata ??
    (tazelik === null
      ? "Hiçbir kotasyon alınamadı. Yenilemeyi dene ya da Fiyatlar ekranından elle gir."
      : `Serbest piyasa · en eski kotasyon ${gorelizaman(tazelik)}. Alınamayan satır boş bırakılır — sıfır ya da 1:1 varsayılmaz.`);

  return (
    <ListeGrup
      baslik="Piyasa"
      // Pano kartı: başlık ve yenileme butonu kartın içinde (bkz. ListeGrup)
      baslikYeri="kartta"
      dipnot={dipnot}
      aksiyon={<YenileButonu yukleniyor={yukleniyor} bas={yenile} />}
      /*
       * `@container` ŞART: satırdaki zaman damgası kısaltması `@sm:` ile kartın
       * kendi genişliğine bakıyor. Bu sınıf olmadan kap hiç kurulmuyor, `@sm:`
       * hiçbir zaman eşleşmiyor ve 418px'lik kartta bile kısa biçim çıkıyordu
       * (ölçüldü: `container-type: normal`).
       *
       * 🔴 `self-start` KALDIRILDI — kart ızgarada yanındaki kadar uzuyor,
       * fazlalığı `ListeGrup` kendi içinde yutuyor (`ozet-icerik.tsx`teki
       * karar). Geri konulacaksa `md:` öneki ŞART: mobilde kap `flex-col`,
       * çapraz eksen YATAY, orada `self-start` genişliği içeriğe bağlıyor;
       * `container-type: inline-size` ise içeriği tam da o hesaptan çıkarıyor —
       * ikisi birlikte kartı SIFIR genişliğe çökertmişti (ölçüldü: kart 0px,
       * satırlar 60–186px taşıyor).
       */
      className={sinif("@container", className)}
    >
      {sonuc.kalemler.map((kalem) => (
        <Satir key={kalem.anahtar} kalem={kalem} />
      ))}
    </ListeGrup>
  );
}
