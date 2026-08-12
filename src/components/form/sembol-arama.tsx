"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { AramaGirdi } from "@/components/ui/arama-girdi";
import {
  type KatalogSinifi,
  type KatalogSonucu,
  katalogAra,
} from "@/features/enstrumanlar/katalog-ara";
import { sinif } from "@/lib/sinif";

/**
 * Sembol/fon arama kutusu — hem koda hem isme bakar.
 *
 * "THY" da bulur, "Türk Hava" da; "is bankasi" ile "İŞ BANKASI" aynı sonuca
 * gider (`lib/arama.ts` Türkçe katlaması).
 *
 * 🔴 KATALOGDAN ARAR, ÖRNEK VERİDEN DEĞİL. Önceki hâli kullanıcının kendi
 *    pozisyonlarını süzüyordu; yani henüz sahip olmadığın bir hisseyi
 *    arayamıyordun — ilk alımda arama hep boş dönerdi.
 *
 * ♿ ARIA combobox deseni: girdi `role="combobox"`, liste `role="listbox"`.
 *    Klavyeyle gezinme ok tuşlarıyla, seçim Enter, çıkış Esc.
 *    `aria-activedescendant` sayesinde odak girdide kalır; ekran okuyucu yine
 *    de hangi seçenekte olunduğunu söyler.
 */

/** Tuş vuruşundan sonra sorgu için beklenen süre. */
const GECIKME_MS = 220;

/** Fon tipi rozeti. Hisse için rozet yok — o listede zaten hepsi hisse. */
const TUR_ETIKETI: Record<string, string> = {
  YAT: "Yatırım fonu",
  EMK: "Emeklilik",
  BYF: "ETF",
  GYF: "Gayrimenkul/Girişim",
};

interface SembolAramaProps {
  sinifi: KatalogSinifi;
  etiket: string;
  placeholder: string;
  /** Kullanıcı bir sonuç seçti ya da bilinmeyen bir kodla devam etti. */
  sec: (sembol: string, ad: string) => void;
}

export function SembolArama({ sinifi, etiket, placeholder, sec }: SembolAramaProps) {
  const [metin, setMetin] = useState("");
  const [sonuclar, setSonuclar] = useState<KatalogSonucu[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [imlec, setImlec] = useState(-1);

  const girdiId = useId();
  const listeId = `${girdiId}-liste`;
  /* Seçimden sonra gelen yanıtın listeyi yeniden açmasını engeller. */
  const secildi = useRef(false);

  useEffect(() => {
    if (secildi.current) {
      secildi.current = false;
      return;
    }
    if (metin.trim() === "") {
      setSonuclar([]);
      setHata(null);
      setYukleniyor(false);
      return;
    }

    const kontrol = new AbortController();
    const zaman = setTimeout(async () => {
      setYukleniyor(true);
      try {
        setSonuclar(await katalogAra(metin, sinifi, kontrol.signal));
        setHata(null);
        setImlec(-1);
      } catch (e) {
        if (kontrol.signal.aborted) return;
        setSonuclar([]);
        setHata(e instanceof Error ? e.message : "Arama yapılamadı");
      } finally {
        if (!kontrol.signal.aborted) setYukleniyor(false);
      }
    }, GECIKME_MS);

    return () => {
      clearTimeout(zaman);
      kontrol.abort();
    };
  }, [metin, sinifi]);

  const seciliyiUygula = (s: KatalogSonucu) => {
    secildi.current = true;
    setMetin(s.sembol);
    setSonuclar([]);
    setImlec(-1);
    sec(s.sembol, `${s.sembol} · ${s.ad}`);
  };

  const temizle = () => {
    setMetin("");
    setSonuclar([]);
    setImlec(-1);
    setHata(null);
  };

  /**
   * İKİ AŞAMALI ESCAPE — Safari'nin arama alanı davranışı.
   *
   * Liste açıkken ilk Escape yalnızca listeyi kapatır, yazdığın metin durur.
   * Kapalıyken ikinci Escape metni siler. Tek aşamalı olsaydı listeyi kapatmak
   * isteyen kullanıcı sorgusunu da kaybederdi.
   */
  const tusa = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key === "Escape") {
      o.preventDefault(); // Sheet'in <dialog>'unu kapatmasın
      if (sonuclar.length > 0) {
        setSonuclar([]);
        setImlec(-1);
      } else {
        temizle();
      }
      return;
    }
    if (sonuclar.length === 0) return;

    if (o.key === "ArrowDown" || o.key === "ArrowUp") {
      o.preventDefault();
      const yon = o.key === "ArrowDown" ? 1 : -1;
      setImlec((i) => (i + yon + sonuclar.length) % sonuclar.length);
      return;
    }
    if (o.key === "Enter" && imlec >= 0) {
      o.preventDefault();
      const secilen = sonuclar[imlec];
      if (secilen) seciliyiUygula(secilen);
    }
  };

  const bilinmeyen = metin.trim() !== "" && !yukleniyor && hata === null && sonuclar.length === 0;

  return (
    <div>
      <AramaGirdi
        id={girdiId}
        etiket={etiket}
        placeholder={placeholder}
        value={metin}
        onChange={(o) => setMetin(o.target.value)}
        onKeyDown={tusa}
        yukleniyor={yukleniyor}
        temizle={temizle}
        role="combobox"
        aria-expanded={sonuclar.length > 0}
        aria-controls={listeId}
        aria-autocomplete="list"
        aria-activedescendant={imlec >= 0 ? `${listeId}-${imlec}` : undefined}
      />

      {/* Sessiz bekleme kullanıcıya "hiçbir şey olmadı" hissi verir; durum
          ekran okuyucuya da gidiyor. */}
      <p aria-live="polite" className="sr-only">
        {yukleniyor ? "Aranıyor" : `${sonuclar.length} sonuç`}
      </p>

      {hata !== null && (
        <p className="mt-2 text-footnote text-[var(--red-metin)]">
          Arama yapılamadı. Bağlantını kontrol edip tekrar dene.
        </p>
      )}

      {/* 🔴 `<div role="listbox">`, `<ul>` DEĞİL. Listbox semantik olarak bir
          liste değil bir seçim denetimidir; `ul`'a bu rolü vermek
          "etkileşimsiz elemana etkileşimli rol" oluyor ve erişilebilirlik
          ağacında listitem katmanı option'ları listbox'ın doğrudan çocuğu
          olmaktan çıkarıyor. Ara `<li>` bu yüzden tamamen kaldırıldı. */}
      {sonuclar.length > 0 && (
        <div
          id={listeId}
          role="listbox"
          aria-label={etiket}
          /*
            Sonuç paneli YÜKSELTİLMİŞ bir yüzey. Girdiyle aynı `--fill-3`
            dolgusunu taşısaydı formun kalıcı bir parçası gibi görünürdü; oysa
            geçici bir katman — seçim yapılınca kayboluyor.

            Gölge + hairline `ring` ikilisi projedeki POPOVER DESENİ:
            `ui/secme.tsx` açılır listesi ve `ui/tarih-girdi.tsx` takvimi
            birebir aynısını kullanıyor. Kendi gölge değerimi uydurmak üç ayrı
            "üstte duran panel" görünümü yaratırdı. Ayrıca `ring` koyu temada
            şart: orada gölge neredeyse görünmez, paneli karttan ayıran tek şey
            o saç teli kenar.

            Liquid Glass DEĞİL — tasarım sistemi §3 camı yalnızca gezinme ve
            denetim katmanına ayırıyor, içerik alanına asla.
          */
          className="mt-2 overflow-hidden rounded-ios-md bg-[var(--bg-card)] shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)]"
        >
          {sonuclar.map((s, i) => (
            <button
              key={`${s.sembol}-${s.tur}`}
              type="button"
              id={`${listeId}-${i}`}
              // option rolü butona bilerek biniyor: tıklama ve odak semantiği
              // button'dan gelsin, seçenek semantiği ARIA'dan. aria-selected
              // ancak bu rolle geçerli.
              role="option"
              aria-selected={i === imlec}
              onClick={() => seciliyiUygula(s)}
              onMouseEnter={() => setImlec(i)}
              className={sinif(
                "relative flex min-h-11 w-full items-center gap-3 px-3.5 text-left",
                "transition-colors duration-[var(--sure-hizli)]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                /*
                  Ayırıcı SOLDAN 14px İÇERİDE — sembol metniyle hizalı. Apple'ın
                  liste deseni bu: çizgi içeriğin başladığı yerden başlar, kenara
                  dayanmaz. Tam genişlikte olsaydı satırlar tek bir tablo gibi
                  okunurdu; inset çizgi "aynı grubun ayrı öğeleri" der.
                  `border-b` yerine `after:` — son satırda çizgiyi kaldırmak için
                  ek sınıf gerekmiyor ve panelin yuvarlak köşesini kesmiyor.
                */
                "after:absolute after:right-0 after:bottom-0 after:left-3.5 after:h-px",
                "after:bg-[var(--separator-v)] last:after:hidden",
                i === imlec && "bg-[var(--hover-guclu)]",
              )}
            >
              <span className="num shrink-0 text-subhead font-[590]">{s.sembol}</span>
              <span className="min-w-0 flex-1 truncate text-footnote text-[var(--label-2)]">
                {s.ad}
              </span>
              {TUR_ETIKETI[s.tur] !== undefined && (
                <span className="shrink-0 text-caption-1 text-[var(--label-3)]">
                  {TUR_ETIKETI[s.tur]}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/*
        🔴 KATALOG DIŞI KOD KABUL EDİLMEZ — "… ile devam et" kaçış yolu
        BİLEREK kaldırıldı (12 Ağu 2026 kullanıcı kararı).

        Serbest metinle pozisyon açılabilseydi "THYAOO" ya da "türk hava" gibi
        bir kayıt oluşur, fiyat cron'u o sembolü hiçbir kaynakta bulamaz ve
        pozisyon sonsuza kadar fiyatsız kalırdı — üstelik hata vermeden.
        Katalogda olmayan bir sembolü eklemenin doğru yolu önce katalogu
        tazelemek (`npm run katalog:guncelle`), yeni halka arzlar oradan gelir.
      */}
      {bilinmeyen && (
        <p className="mt-2 text-footnote text-[var(--label-2)]">
          Bu kod katalogda yok. Yazımı farklı olabilir — şirket adıyla da arayabilirsin. Yeni işlem
          görmeye başlamış bir hisseyse katalog haftalık güncelleniyor.
        </p>
      )}
    </div>
  );
}
