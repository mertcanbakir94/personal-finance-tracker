"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { sinif } from "@/lib/sinif";

/**
 * Bar'ın dikey dolgusu — üstten ve alttan 24px (kullanıcı kararı).
 * Yükseklik sabit değil, içerikten geliyor: 24 + en uzun öğe + 24.
 * En uzun öğe 44px'lik birincil buton olduğu için pratikte 92px çıkıyor.
 */
const BAR_DOLGU = 24;

/**
 * Bandın içerik alt kenarından taşan, arka plana eriyen kuyruğu.
 *
 * 44 → 28 (kullanıcı kararı, 10 Ağu 2026: "geçişi kısaltarak yumuşat").
 * Solmanın gerçekleştiği mesafe bu. Kısalttığımız hâlde geçiş sertleşmiyor:
 * maske dört duraklı kaldığı için aynı ease-out eğrisi daha kısa mesafeye
 * sığıyor, üstelik zemin %84 opak olduğu için geçiş boyunca kat edilen kontrast
 * da az (bkz. globals.css › scroll-edge-ust).
 */
const BANT_KUYRUK = 28;

/**
 * Çökme eşiğinin ölü bandı. Eşik tam 0'da olsaydı 1px'lik bir trackpad
 * hareketi bile 400 ms'lik çapraz geçişi başlatır, geri gelince tersine
 * çevirirdi — başlık titrerdi. 12px'lik pay bunu susturuyor.
 */
const ESIK_PAYI = 12;

interface UstBarProps {
  baslik: string;
  /**
   * Geri bağlantısı — mobilde başlığın ÜSTÜNDE, `md`den itibaren solunda.
   *
   * iOS'ta geri butonu large title'ın üstünde ayrı satırda durur; mobilde o
   * desene dönüldü. Gerekçe ölçüm: 375px'te "‹ Ayarlar" (~90px) + avatar (44px)
   * başlığa ~150px bırakıyordu ve "Kullanıcılar" kırpılıyordu. Masaüstünde yer
   * bol, orada tek satır korunuyor.
   *
   * ⚠️ Bu bölme, aşağıdaki 🔴 notun yasakladığı şey DEĞİL. Oradaki yasağın
   * gerekçesi yüksekliğin ÇÖKERKEN değişmesi; burada başlık kutusunun boyu iki
   * durumda da aynı (`h1` akışta kalıyor, küçük kopya üstüne bindiriliyor),
   * yani iki satırlı düzende de bar sabit yükseklikte kalıyor.
   */
  geri?: ReactNode;
  /** Sağ aksiyon — profil ikonu vb. Aksiyonun sağında durur. */
  sagAksiyon?: ReactNode;
  /**
   * iOS large title deseni: başlık önce büyük görünür, kaydırınca satır içi
   * boyuta çöker. Kapalıyken başlık doğrudan küçük boyda durur.
   */
  buyukBaslik?: boolean;
  /** Sayfanın birincil eylemi — başlıkla aynı satırda, sağda. */
  buyukBaslikAksiyon?: ReactNode;
  className?: string;
}

/**
 * Navigation bar — large title + scroll edge effect.
 *
 * 🔴 **Yükseklik ÇÖKERKEN değişmez.** Önceki sürümde sticky bar ile büyük
 * başlık ayrı iki katmandı: sayfa tepedeyken bar boş duruyor ama 92px yerini
 * koruyordu, yani üstte kocaman bir boşluk kalıyordu. Yerini korumasa da bu
 * sefer çökerken içerik zıplıyordu. Çözüm katmanları birleştirmek: başlık
 * büyükten küçüğe geçerken `h1` akışta kalıyor, küçük kopya onun üstüne
 * bindiriliyor — kutunun boyu sabit, dolayısıyla atlama matematiksel olarak
 * imkânsız.
 *
 * Korunması gereken değişmez bu; "her şey tek satırda" değil. Mobilde geri
 * butonu varken başlık kendi satırına iniyor (bkz. `geri`) ve bar iki satır
 * oluyor — ama iki satırın da boyu çökmeden etkilenmediği için değişmez ayakta.
 *
 * Çökme tespiti IntersectionObserver ile: scroll handler her karede tetiklenir
 * ve jank üretir; observer yalnızca eşik geçildiğinde uyanır.
 *
 * Zemin bandı ayrı bir katman ve pencereye sabit — içerik kabının içinde
 * kalsaydı sidebar'a varmadan kesilirdi. `z-20` ile sidebar'ın (z-40) altından
 * geçiyor, Apple Music'teki gibi kesintisiz.
 */
export function UstBar({
  baslik,
  geri,
  sagAksiyon,
  buyukBaslik = true,
  buyukBaslikAksiyon,
  className,
}: UstBarProps) {
  /* `geri` bir ReactNode; doğrudan `&&` ile sınıf seçmek 0/"" gibi düşen
     değerleri sınıf listesine sızdırabiliyor. Niyet zaten "geri butonu var mı",
     yani bir boolean. */
  const ikiSatir = Boolean(geri);

  const [cokmus, setCokmus] = useState(false);
  const [barYuksekligi, setBarYuksekligi] = useState(0);
  const nirengiRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);

  /* Yükseklik içerikten geliyor; buton boyu değişirse eşik de onunla değişsin. */
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const olc = () => {
      setBarYuksekligi(bar.offsetHeight);
      /*
       * 🔴 ÖLÇÜM DIŞARIYA DA AÇILIYOR. Bildirim yığını bar'ın ALTINDAN başlamak
       * zorunda: üstten inen kart "Ekle" butonunun üstüne biniyordu (kullanıcı
       * bildirdi, 12 Ağu 2026). Sabit bir sayı yazmak yetmezdi — bar tek
       * satırda ~92px, geri butonuyla iki satıra çıkınca ~130px.
       *
       * Değişken kökte: yığın `Kabuk` ağacında bar'ın kardeşi değil, uzak bir
       * yerde duruyor; prop olarak taşımak `Sayfa` → `Kabuk` yönünde ters bir
       * bağımlılık kurardı.
       */
      document.documentElement.style.setProperty("--ust-bar-yuksekligi", `${bar.offsetHeight}px`);
    };
    olc();
    const gozlemci = new ResizeObserver(olc);
    gozlemci.observe(bar);
    return () => gozlemci.disconnect();
  }, []);

  useEffect(() => {
    const nirengi = nirengiRef.current;
    // Ölçüm gelmeden eşik kurulmaz: 0px'lik rootMargin bar daha yerine
    // oturmadan çökme tetikler ve bant bir kare yanıp söner.
    if (!nirengi || barYuksekligi === 0) return;

    const gozlemci = new IntersectionObserver(
      (girisler) => {
        // Giriş yoksa nirengi hâlâ görünür kabul edilir — bar açılmasın
        const gorunur = girisler[0]?.isIntersecting ?? true;
        setCokmus(!gorunur);
      },
      { rootMargin: `-${barYuksekligi - ESIK_PAYI}px 0px 0px 0px` },
    );
    gozlemci.observe(nirengi);
    return () => gozlemci.disconnect();
  }, [barYuksekligi]);

  return (
    <>
      <div
        aria-hidden
        /* Kuyruk hem yüksekliğe hem maskeye giriyor: maske duraklarını bu paya
           bağlamak, bar iki satıra çıktığında opak bölgenin başlığı örtmeye
           devam etmesini garanti ediyor (bkz. globals.css).

           🔴 Yükseklik bar'ın TAMAMI değil, İÇERİK ALT KENARI + kuyruk.
           `- BAR_DOLGU` ile bar'ın alt dolgusu bandın opak bölgesinden çıkıyor;
           böylece `100% - kuyruk` durağı tam içeriğin bittiği yere düşüyor.
           Kullanıcı kararı (10 Ağu 2026): band "Ekle" butonu ve avatarın
           hizasında bitsin.

           Ölçüldü, iki düzende de doğru yere denk geliyor:
             tek satır → bar 92,  içerik altı 68  = buton/avatarın alt kenarı
             iki satır → bar 130, içerik altı 106 = başlığın alt kenarı
           Yani hizalama başlığı solma bölgesine düşürmüyor; solma her iki
           durumda da bar'ın alt dolgusunda, yani boş payda başlıyor.

           `Math.max` koruması: ölçüm gelmeden `barYuksekligi` 0 oluyor ve
           çıkarma negatif yükseklik üretirdi. */
        style={
          {
            height: Math.max(0, barYuksekligi - BAR_DOLGU) + BANT_KUYRUK,
            "--bant-kuyruk": `${BANT_KUYRUK}px`,
          } as CSSProperties
        }
        className={sinif(
          "scroll-edge-ust pointer-events-none fixed inset-x-0 top-0 z-20",
          "transition-opacity duration-[400ms] ease-ios",
          cokmus ? "opacity-100" : "opacity-0",
        )}
      />

      <header
        ref={barRef}
        style={{ paddingTop: BAR_DOLGU, paddingBottom: BAR_DOLGU }}
        className={sinif(
          // Yatay dolgu YOK: bar 24px dolgulu içerik kabının içinde yaşıyor,
          // kendi dolgusunu da eklerse başlık kartlardan içeride kalır.
          "sticky top-0 z-30 flex items-center gap-x-4",
          /*
           * Mobilde iki satır: `w-full` alan başlık sarmalıyor, geri butonu ile
           * aksiyonlar üst satırda kalıyor. `order-*` ile başlık görsel olarak
           * ALTA iniyor ama DOM sırası değişmiyor — h1 tek kopya, klavye ve
           * ekran okuyucu sırası bozulmuyor.
           */
          ikiSatir && "flex-wrap gap-y-1 md:flex-nowrap",
          className,
        )}
      >
        {geri && <div className="order-1 shrink-0">{geri}</div>}

        {/*
          İki başlık üst üste, çapraz geçişle. `h1` akışta kalıp kutunun boyunu
          veriyor, küçük kopya `absolute inset-0` ile üstüne biniyor: geçişte
          yalnızca opaklık değişiyor, yükseklik hiç oynamıyor. Ekran okuyucuya
          yalnızca <h1> gidiyor; küçük kopya görsel bir eş.
        */}
        <div
          className={sinif(
            "relative min-w-0",
            ikiSatir ? "order-3 w-full md:order-2 md:w-auto md:flex-1" : "flex-1",
          )}
        >
          <h1
            className={sinif(
              "truncate transition-opacity duration-[400ms] ease-ios",
              /*
               * Mobilde bir kademe küçük: 34 → 28 (`title-1`). Ağırlık elle
               * 700'de tutuluyor çünkü `--text-title-1` bir ağırlık token'ı
               * taşımıyor ve gövdenin 400'ünü miras alırdı — bu bir boy adımı,
               * karakter değişikliği değil.
               */
              buyukBaslik
                ? "text-title-1 font-bold md:text-large-title"
                : "text-headline text-[var(--label-vib)]",
              buyukBaslik && cokmus && "opacity-0",
            )}
          >
            {baslik}
          </h1>
          {buyukBaslik && (
            <span
              aria-hidden
              className={sinif(
                "absolute inset-0 flex items-center truncate text-headline text-[var(--label-vib)]",
                "transition-opacity duration-[400ms] ease-ios",
                cokmus ? "opacity-100" : "opacity-0",
              )}
            >
              {baslik}
            </span>
          )}
        </div>

        {/* Aksiyonlar tek kopya: satır sabit kaldığı için ikiye bölmeye,
            dolayısıyla `inert` ikizine de gerek kalmadı.
            `ml-auto`: başlık alt satıra indiğinde üst satırda onları sağa
            itecek esneyen bir komşu kalmıyor. */}
        {(buyukBaslikAksiyon || sagAksiyon) && (
          <div
            className={sinif(
              "flex shrink-0 items-center gap-2",
              ikiSatir && "order-2 ml-auto md:order-3 md:ml-0",
            )}
          >
            {buyukBaslikAksiyon}
            {sagAksiyon}
          </div>
        )}
      </header>

      {/* Nirengi bar'ın DIŞINDA: bar sticky olduğu için içindeki bir nokta hiç
          kaybolmaz ve çökme asla tetiklenmezdi. */}
      <div ref={nirengiRef} aria-hidden className="h-px" />
    </>
  );
}
