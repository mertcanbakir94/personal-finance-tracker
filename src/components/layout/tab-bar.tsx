"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Ikon } from "@/components/ikon";
import { aktifSekmeIndeksi, gorunenTabSekmeleri } from "@/config/navigasyon";
import { sinif } from "@/lib/sinif";

/*
 * Tasarımda ikon çerçevesi 28, içindeki glif 18 — yani çerçevenin %64'ü.
 * Uicons Solid glifleri ise çizim kutusunu %100 doldurur (ölçüldü: 22px'te
 * mürekkep 22px). Aynı mürekkebi elde etmek için 18'de basılıp 28'lik bir
 * kutuya oturtulurlar; kutu düzeni korur, mürekkep tasarımla eşleşir.
 */
const IKON_BOYU = 18;
const IKON_KUTUSU = 28;

/**
 * Kapsülün iç boşluğu (p-1) × 2 — seçim göstergesi bunu düşer.
 * 4px olmak zorunda: kapsül 62 iken sekmelere 62 − 8 = 54 kalır, tasarımdaki
 * sekme yüksekliği bu. 2px'te sekmeler 58'e uzuyordu.
 */
const KAP_BOSLUK = 8;

/*
 * 🔴 NAV'IN KONUMU İLE ARKASINDAKİ GRADYAN AYNI SAYILARDAN TÜRÜYOR.
 *
 * Bildirilen hata (11 Ağu 2026): *"Aşağı almışsın ama arka planındaki
 * bulanıklık eski boyutta kalmış. O yüzden 'güvenlik' yazan yer parlama yapmış
 * ve bulanıklaşmaya başlamış, henüz nav barın altına gelmemişken."*
 *
 * Sebep bağın olmamasıydı: `scroll-edge` yüksekliği `h-28` (112px) diye SABİT
 * yazılıydı. Alt boşluk 25 → 8'e inince kapsül 17px aşağı kaydı ama gradyan
 * yerinde kaldı; kapsülün üstüne taşan pay 25'ten 42px'e çıktı ve bulanıklık
 * içeriğin içine girdi.
 *
 * Artık ikisi de bu sabitlerden hesaplanıyor — nav bir daha taşınırsa gradyan
 * kendiliğinden takip eder.
 */

/** Kapsülün altı ile sistem çubuğu arasındaki mesafe (kullanıcı kararı). */
const ALT_BOSLUK = 8;

/** Kapsül yüksekliği — Figma referansı (node 233:170). */
const KAPSUL_YUKSEKLIGI = 62;

/**
 * Gradyanın kapsülün ÜSTÜNE taştığı pay. İçerik kapsülün altına kayarken
 * geçişin yumuşak olması için gerekli; sıfırlanırsa bulanıklık kapsülün
 * kenarında sert bir çizgiyle biter. 25 orijinal tasarımın değeri: `h-28`
 * (112) eksi o günkü kapsül üstü (25 + 62 = 87).
 */
const GRADYAN_PAYI = 25;

/**
 * Gradyanın toplam yüksekliği. `env()` terimi burada da şart: güvenli alan
 * büyüyünce kapsül yukarı çıkıyor ve gradyanın onu yakalaması gerekiyor.
 */
const GRADYAN_YUKSEKLIGI = `calc(${ALT_BOSLUK + KAPSUL_YUKSEKLIGI + GRADYAN_PAYI}px + env(safe-area-inset-bottom))`;

/**
 * 🔴 KAYDIRMA KENARI: DİKEYDE GEÇİŞLİ BLUR — üstte 0, altta 12px.
 * Kullanıcı kararı 11 Ağu 2026, bu değerlerle.
 *
 * İki önceki deneme neden tutmadı:
 *
 * 1. **Maskeli tek katman.** `mask-image` + `backdrop-filter` aynı elemanda;
 *    iOS Safari'de blur sessizce düşüyordu, nav'ın altındaki içerik net
 *    okunuyordu.
 * 2. **Maskesiz ama ÜST ÜSTE binen üç katman.** Blur çalıştı ama her katman
 *    altındakinin çıktısını yeniden bulanıklaştırdı: en alt bölgede 2 + 6 + 14
 *    birikip efektif yarıçap 20px'i aştı. Bildirilen sonuç *"solid renk oldu"*.
 *    Üstteki katman da tam yükseklikte olduğu için tepede bile 2px blur vardı —
 *    *"blur yukarı çıktı"* şikâyeti buydu.
 *
 * Şimdi şeritler ÖRTÜŞMÜYOR: alan `flex-col` ile sekiz eşit parçaya bölünüyor,
 * her şerit kendi değerini TEK BAŞINA uyguluyor. Birikim yok, bir noktadaki
 * bulanıklık tam olarak o şeridin değeri.
 *
 * Sekiz şerit: adım 12/7 ≈ 1,7px. Blur yarıçapı şerit yüksekliğinden büyük
 * olduğu için komşu şeritlerin etkisi doğal olarak birbirine karışıyor ve
 * sınırlar bant olarak okunmuyor. Daha az şerit bantlar, daha fazlası boşuna
 * compositing katmanı açar.
 *
 * İlk şerit (0px) filtresiz bırakılıyor: `backdrop-filter: blur(0)` görsel
 * olarak no-op ama yine de bir compositing katmanı kurardı.
 */
const BLUR_EN_FAZLA = 12;
const BLUR_SERIT_SAYISI = 8;
const BLUR_SERITLERI = Array.from(
  { length: BLUR_SERIT_SAYISI },
  (_, sira) => (sira / (BLUR_SERIT_SAYISI - 1)) * BLUR_EN_FAZLA,
);

/**
 * Sekme başına ALT SINIR — genişliği artık bu değil, `auto-cols-fr` belirliyor.
 *
 * Kapsül 11 Ağu 2026'dan beri yatayda doluyor (`flex-1`), yani sütunlar
 * kalan alanı eşit paylaşıyor. 375px'te kapsüle kalan:
 * `375 − 2×24 (nav dolgusu) − 8 (boşluk) − 54 (aksiyon butonu) − 8 (p-1) = 257px`.
 * Sekme başına düşen:
 *
 *   3 sekme → 85px   4 sekme → 64px   5 sekme → 51px
 *
 * 🔴 `min-w-11` (44px) HIG dokunma hedefi zemini. Eskiden 4+ sekmede
 * `min-w-[76px]` vardı ve kapsül taşıyordu; 44'e inince taşma bitti.
 *
 * ⚠️ Zemin, kapsül gerildikten sonra bile bağlayıcı: sütunların toplam min
 * genişliği kapsülü aşarsa yine taşar. Bugün güvenli — 320px'te kapsüle 210px
 * kalıyor, 4 sekme 4×44 + 8 = 184. Ama **320px + 5 sekme** (Bütçe V2'de
 * gelince) 228px ister ve taşar; o tur geldiğinde ya zemin düşer ya etiketler
 * kısalır. 375px ve üstünde 5 sekme sorunsuz.
 *
 * İki kademe var çünkü az sekmede geniş dolgu kapsüle nefes aldırıyor;
 * kalabalıkta aynı dolgu etiketleri kırpar.
 */
const SEKME_OLCUSU = gorunenTabSekmeleri.length <= 3 ? "min-w-[76px] px-5" : "min-w-11 px-1.5";

/**
 * iOS 26/27 tab bar — kenardan kenara bar DEĞİL, yüzen kapsül.
 * HIG: "Floats above content at bottom of screen. Liquid Glass material."
 *
 * Ölçüler Figma referansından birinci el (dosya 9TShd3O9Ef9jnGJVOzSQY5,
 * node 233:170): kapsül 62 yüksek · sekme 54 · ikon 28 · etiket 10/12 (590) ·
 * kapsül–buton arası 8 · aksiyon butonu dolu daire. Kenar boşluğu referansta
 * 25'ti, 11 Ağu 2026'da **24**'e çekildi (kullanıcı kararı).
 *
 * 🔴 KAPSÜL YATAYDA DOLAR — 11 Ağu 2026'da tersine çevrildi (kullanıcı kararı:
 * *"Nav bar fazla sıkışık duruyor. Yatayda filled yap ve 24px margin bırak."*).
 * Önceki kural "kapsül içeriği kadar geniştir, sabit sekme sayısı varsaymaz"dı
 * ve grup ortalanıyordu; sonuç, 4 sekmede 47px'lik sıkışık sekmeler ve
 * kenarlarda 58px ölü boşluktu (ölçüldü). Artık kapsül `flex-1` ile kalan
 * genişliği alıyor, sütunlar `auto-cols-fr` ile eşit bölüşüyor: marj tam 24px,
 * sekme ~64px.
 *
 * Sekme sayısından bağımsızlık KORUNDU, yalnızca yönü değişti: eskiden kapsül
 * içeriğe göre daralıyordu, şimdi sütunlar kapsüle göre genişliyor. V0'da 4
 * sekme görünür (Özet · Portföy · Cüzdan · Ayarlar); Bütçe V2'de kendi rezerve
 * yerine oturup toplam 5 olur. Gelmemiş sekme gizlenir, pasifleştirilmez —
 * HIG pasif sekmeyi yasaklıyor.
 *
 * Ayarlar 10 Ağu 2026'da sekme oldu (kullanıcı kararı); son slotta duruyor,
 * gerekçe `config/navigasyon.ts › SEKMELER`. Liste `gorunenTabSekmeleri`'nden
 * geliyor — sidebar'ın kullandığı `gorunenSekmeler` Ayarlar'ı içermez, çünkü
 * masaüstünde o satır gezinmenin altındaki ayrı bölümde yaşıyor.
 *
 * Seçili sekme rengi tek başına taşımaz; arkasında %12 mavi bir kapsül var ve
 * bu kapsül sekmeler arasında KAYAR (translateX). Renk körlüğünde konum da
 * sinyal olur, ayrıca geçiş compositor'da kalır.
 *
 * Aksiyon butonu kapsülün İÇİNDE değil, ayrık.
 * HIG: "Don't use tab bars for actions."
 *
 * Minimize-on-scroll bilinçli olarak YAPILMADI — finansal tablo tararken
 * navigasyonun kaybolması maliyetli. Karar günlüğüne bakınız.
 */
/**
 * Görünen alanın yüksekliği — `100dvh` DEĞİL, tarayıcının ÖLÇTÜĞÜ değer.
 *
 * 🔴 Bildirilen hata (11 Ağu 2026, iOS Safari): *"En altta blur kesiliyor."*
 * Kapsülün çevresi bulanıklaşıyor ama gradyanın alt kenarı ekranın gerçek
 * altına ulaşmıyor; araç çubuğunun hemen üstünde net bir şerit kalıyor.
 *
 * Sebep gradyanda değil KAPTA: gradyan da nav da kabın altına yaslı, kap ise
 * `100dvh` ile boyutlanıyordu. `dvh` bir YAKLAŞIM — iOS Safari'de araç çubuğu
 * genişleyip daralırken güncellemesi gecikiyor ve kabın altı görünen alanın
 * altıyla örtüşmüyor. Aynı kök, daha önce konuşulan "nav olması gerekenden
 * yukarıda duruyor" belirtisini de üretiyor: iki şikâyet, tek sebep.
 *
 * `visualViewport.height` yaklaşım değil ÖLÇÜM: tarayıcı görünen alanın o anki
 * yüksekliğini bildiriyor ve araç çubuğu her hareket ettiğinde `resize` ile
 * haber veriyor.
 *
 * ⚠️ SSR'da ve `visualViewport` desteklenmiyorsa `null` dönüyor; çağıran
 * `100dvh`'ye düşüyor. İlk boyama bugünkü davranışla birebir aynı, ölçüm ilk
 * effect'te devreye giriyor.
 *
 * ⚠️ `offsetTop` bilerek yok sayılıyor. Klavye açılınca visual viewport hem
 * küçülüyor hem kayabiliyor; kap `fixed top-0` olduğu için yalnızca yükseklik
 * anlamlı. Klavye zaten sheet içinde açılıyor ve sheet tab bar'ı örtüyor.
 */
function useGorunenYukseklik(): number | null {
  const [yukseklik, setYukseklik] = useState<number | null>(null);

  useEffect(() => {
    const gorunen = window.visualViewport;
    if (!gorunen) return;

    const guncelle = () => setYukseklik(gorunen.height);
    guncelle();
    gorunen.addEventListener("resize", guncelle);
    return () => gorunen.removeEventListener("resize", guncelle);
  }, []);

  return yukseklik;
}

export function TabBar({ aksiyonAc }: { aksiyonAc: () => void }) {
  const yol = usePathname();
  /* Liste açıkça geçiliyor: `aktifSekmeIndeksi`'nin varsayılanı sidebar
     listesi (`gorunenSekmeler`) ve orada Ayarlar yok — varsayılana bırakılsa
     /ayarlar'da hiçbir sekme aktif görünmezdi. */
  const aktifIndeks = aktifSekmeIndeksi(yol, gorunenTabSekmeleri);
  const gorunenYukseklik = useGorunenYukseklik();

  return (
    /*
     * 🔴 Alta yaslı her şey ÜSTTEN sabitlenmiş bir sarmalayıcının içinde
     * duruyor — doğrudan `fixed bottom-0` DEĞİL.
     *
     * `position: fixed; bottom: 0` LAYOUT viewport'a yaslanır. Mobil tarayıcıda
     * adres çubuğu açıkken layout viewport görünen alandan uzun oluyor
     * (ölçüldü: layout 953, görünen 812) ve tab bar görünenin 141px ALTINDA
     * kalıyor. Kullanıcı kaydırıp çubuğu toplayana kadar bar ortada yok,
     * toplanırken de yerine sıçrayarak geliyor.
     *
     * Yükseklik `useGorunenYukseklik()`ten geliyor, `100dvh` yalnızca yedek —
     * gerekçe hook'un başlığında. Kabın alt kenarı gerçek alt kenar olunca hem
     * nav hem arkasındaki gradyan doğru yere oturuyor; ikisi de buraya
     * `absolute` yaslı.
     */
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-40 md:hidden"
      style={{ height: gorunenYukseklik === null ? "100dvh" : `${gorunenYukseklik}px` }}
    >
      {/* scroll edge effect — içerik kapsülün altına kayınca */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col"
        style={{ height: GRADYAN_YUKSEKLIGI }}
      >
        {BLUR_SERITLERI.map((bulaniklik) => (
          <div
            key={bulaniklik}
            className="flex-1"
            style={
              bulaniklik === 0
                ? undefined
                : {
                    backdropFilter: `blur(${bulaniklik}px)`,
                    WebkitBackdropFilter: `blur(${bulaniklik}px)`,
                  }
            }
          />
        ))}
      </div>

      <nav
        aria-label="Ana gezinme"
        /*
         * YATAY 24px (kullanıcı kararı 11 Ağu 2026: *"nav bar ınki … 24px'e
         * düşür"*). Kapsül `flex-1` ile kalan alanı doldurduğu için bu değer
         * + butonunun sağındaki görsel boşluğun TAMAMI (ölçüldü).
         *
         * 🔴 ALT BOŞLUK 8px — YATAYLA KASITLI OLARAK ASİMETRİK.
         *
         * Kullanıcı kararı: *"Nav bar ı biraz daha aşağı taşı. Çünkü Safari nin
         * veya Chrome un toolbar ı oluyor orada. Sistem toolbar la 8px boşluk
         * kalacak şekilde ayarla."* İki kenar aynı şeye komşu değil: yanlar
         * ekranın kenarına bakıyor, alt ise **sistem çubuğuna**. 24px orada
         * boşluk değil, tarayıcı toolbar'ının hemen üstünde bir yığılma
         * üretiyordu.
         *
         * `env(safe-area-inset-bottom)` terimi duruyor ve iki hâli birden
         * çözüyor: Safari'nin alt toolbar'ı AÇIKKEN inset 0 döner, yani
         * toolbar'la aramızda tam 8px kalır; kullanıcı kaydırıp toolbar'ı
         * toplayınca inset 34'e çıkar ve bu kez home indicator'dan 8px yukarıda
         * dururuz. Sabit bir sayı yazsaydık iki durumdan biri mutlaka yanlış
         * olurdu.
         *
         * ⚠️ Toolbar'ın kapladığı alan `env()`ten OKUNMUYOR — onu saran kabın
         * `100dvh` yüksekliği izliyor (gerekçe aşağıdaki `div`de). İkisi
         * birlikte çalışıyor: `dvh` görünen alanın nerede bittiğini, `env()`
         * o alanın içindeki dokunulmaz şeridi söylüyor.
         */
        className="pointer-events-none absolute inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 px-6"
        style={{ paddingBottom: `calc(${ALT_BOSLUK}px + env(safe-area-inset-bottom))` }}
      >
        {/*
          🔴 KAPSÜL YATAYDA DOLDURUR (`flex-1`) — içeriği kadar daralmaz.
          Kullanıcı kararı 11 Ağu 2026: *"Nav bar fazla sıkışık duruyor.
          Yatayda filled yap ve 24px margin bırak."*

          Önceki davranış `shrink`ti: kapsül içeriği kadar kalıyor, grup
          `justify-center` ile ortalanıyor ve kenarlarda ölü boşluk birikiyordu.
          375px'te ölçüldü — kapsül 197px, sekme başına 47px, + butonunun
          sağında 58px boşluk. `flex-1` ile kapsül 265px, sekme ~64px ve marj
          tam olarak istenen 24px.

          Seçim göstergesinin genişliği yüzdelik (`calc((100% − 8px) / n)`),
          o yüzden bu değişiklikten etkilenmiyor.
        */}
        <div className="glass-nav pointer-events-auto relative grid h-[62px] min-w-0 flex-1 auto-cols-fr grid-flow-col rounded-full p-1">
          {aktifIndeks >= 0 && (
            <span
              aria-hidden
              // inset-1: kapsülün iç boşluğuyla hizalı → seçim 54 yüksekliğinde
              className="pointer-events-none absolute inset-y-1 left-1 rounded-full bg-[var(--tab-secim)] transition-transform duration-[var(--sure-normal)] ease-ios"
              style={{
                width: `calc((100% - ${KAP_BOSLUK}px) / ${gorunenTabSekmeleri.length})`,
                transform: `translateX(${aktifIndeks * 100}%)`,
              }}
            />
          )}

          {gorunenTabSekmeleri.map(({ href, etiket, ikon }, i) => {
            const aktif = i === aktifIndeks;
            return (
              <Link
                key={href}
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={sinif(
                  "relative z-10 flex flex-col items-center justify-center gap-px rounded-full pb-[7px] pt-1.5 text-[10px] leading-[12px] font-[590]",
                  "transition-colors duration-[var(--sure-hizli)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  // Genişlik ve dolgu sekme sayısına bağlı — gerekçe SEKME_OLCUSU'nde
                  SEKME_OLCUSU,
                )}
                style={{ color: aktif ? "var(--blue-metin-tint)" : "var(--label-2)" }}
              >
                <span
                  className="grid place-items-center"
                  style={{ height: IKON_KUTUSU }}
                  aria-hidden
                >
                  <Ikon ad={ikon} boy={IKON_BOYU} />
                </span>
                {etiket}
              </Link>
            );
          })}
        </div>

        {/*
          Ayrık aksiyon butonu. V0'da tek bir birincil aksiyon yok — bakiye
          güncelleme, yatırım işlemi ve hesap ekleme yarışıyor — bu yüzden
          seçim sheet'i açar (site-haritasi §2.3). V1'den sonra işlem girişi
          ezici çoğunluk olacağı için ara adım kalkar.
        */}
        <button
          type="button"
          onClick={aksiyonAc}
          aria-label="Ekle"
          className="pointer-events-auto grid size-[54px] shrink-0 place-items-center rounded-full bg-[var(--blue-aksiyon)] text-white shadow-[0_8px_15px_rgb(0_0_0/0.16)] transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios hover:bg-[var(--blue-aksiyon-hover)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
        >
          <Ikon ad="plus" boy={IKON_BOYU} />
        </button>
      </nav>
    </div>
  );
}
