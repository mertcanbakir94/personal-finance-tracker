"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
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
 * ⛔ KAYDIRMA KENARI GRADYANI TAMAMEN KALDIRILDI (11 Ağu 2026, kullanıcı
 * kararı: *"Hala aynı sorun var. Eski haline geri getir ve bluru kaldır."*).
 *
 * Nav'ın arkasında artık hiçbir blur/gradyan katmanı yok; içerik kapsülün
 * altından olduğu gibi geçiyor. Kapsülün kendi `glass-nav` materyali duruyor —
 * kaldırılan yalnızca onun ARKASINDAKİ kenar efekti.
 *
 * Üç deneme yapıldı, üçü de iOS Safari'de tatmin etmedi:
 *
 * 1. **Maskeli tek katman** (`mask-image` + `backdrop-filter` aynı elemanda).
 *    iOS'ta blur sessizce düşüyordu; nav'ın altındaki içerik net okunuyordu.
 * 2. **Maskesiz, ÜST ÜSTE binen üç katman.** Blur çalıştı ama `backdrop-filter`
 *    zincirleniyor: her katman altındakinin çıktısını yeniden bulanıklaştırdı,
 *    en altta 2 + 6 + 14 birikip efektif yarıçap 20px'i aştı — *"solid renk
 *    oldu"*. Üst katman tam yükseklikte olduğu için tepede bile 2px vardı.
 * 3. **Örtüşmeyen sekiz şerit**, 0 → 12px geçişli. Chrome'da ölçümler istenen
 *    değerleri verdi (şerit başına 11,9px, birikim yok) ama cihazda sorun
 *    sürdü.
 *
 * Dördüncü denemeye girilmedi: kullanıcı efektten vazgeçti. Geri getirilecekse
 * bilinmesi gereken şey, kalan bilinmeyenin iOS'un `backdrop-filter`ı kaydırma
 * sırasında nasıl rasterize ettiği — ölçmeden dokunulmamalı.
 *
 * `KAPSUL_YUKSEKLIGI` (62) ve `GRADYAN_PAYI` (25) sabitleri de kalktı; yalnızca
 * gradyanın yüksekliğini hesaplamak için vardılar. Kapsülün 62px'i sınıf olarak
 * (`h-[62px]`) yerinde duruyor.
 */

/** Kapsülün altı ile sistem çubuğu arasındaki mesafe (kullanıcı kararı). */
const ALT_BOSLUK = 8;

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
 * ⚠️ SSR'da ve `visualViewport` desteklenmiyorsa değişken hiç yazılmıyor; kap
 * `var()`in yedeğine, yani `100dvh`ye düşüyor. İlk boyama önceki davranışla
 * birebir aynı, ölçüm ilk effect'te devreye giriyor.
 *
 * ⚠️ `offsetTop` bilerek yok sayılıyor. Klavye açılınca visual viewport hem
 * küçülüyor hem kayabiliyor; kap `fixed top-0` olduğu için yalnızca yükseklik
 * anlamlı. Klavye zaten sheet içinde açılıyor ve sheet tab bar'ı örtüyor.
 *
 * 🔴 DEĞER REACT STATE'İNDE DEĞİL, CSS DEĞİŞKENİNDE (11 Ağu 2026, bildirilen
 * hata: *"Scroll yaparken nav bar da kasma (düşük fps) problemi var."*).
 *
 * Önceki kurgu `useState`ti ve ölçümü her `resize`da state'e yazıyordu. iOS
 * Safari'de araç çubuğu kaydırma boyunca genişleyip daraldığı için o olay
 * scroll'un tam ortasında art arda tetikleniyor — ve her tetiklemede TabBar'ın
 * TAMAMI yeniden render oluyordu: 4 `Link`, 5 `Ikon` (her biri kendi path
 * dizisini map'liyor), kayan seçim göstergesi ve her satırda yeniden kurulan
 * inline style objeleri. Yani kaydırmanın en kritik anında ana thread'de React
 * reconciliation çalışıyordu.
 *
 * CSS değişkenine yazınca React ağacı HİÇ render edilmiyor: değeri doğrudan
 * `documentElement`in style'ına koyuyoruz, kap onu `var()` ile okuyor.
 * Kaydırma başına React işi sıfır.
 *
 * rAF ile ayrıca birleştiriliyor: aynı karede birden çok `resize` gelirse tek
 * yazıya iniyor. `kare === 0` koruması yeni bir rAF kuyruğa almayı engelliyor,
 * yoksa her olay ayrı bir geri çağırma bırakırdı.
 */
function useGorunenYukseklik(): void {
  useEffect(() => {
    const gorunen = window.visualViewport;
    if (!gorunen) return;

    const kok = document.documentElement;
    let kare = 0;

    const yaz = () => {
      kare = 0;
      kok.style.setProperty("--gorunen-yukseklik", `${gorunen.height}px`);
    };
    const guncelle = () => {
      if (kare === 0) kare = requestAnimationFrame(yaz);
    };

    yaz();
    gorunen.addEventListener("resize", guncelle);
    return () => {
      if (kare !== 0) cancelAnimationFrame(kare);
      gorunen.removeEventListener("resize", guncelle);
      // Bileşen inince değişken kalmasın — masaüstüne geçişte (md:) kap zaten
      // gizli ama artık güncellenmeyen bir değeri geride bırakmak yanıltıcı.
      kok.style.removeProperty("--gorunen-yukseklik");
    };
  }, []);
}

/**
 * Kap yüksekliği — obje modül seviyesinde sabit, her render'da yeniden
 * kurulmuyor. `var()`in yedeği `100dvh`: `visualViewport` yoksa ya da effect
 * henüz çalışmadıysa eski davranış geçerli.
 */
const KAP_STILI = { height: "var(--gorunen-yukseklik, 100dvh)" } as const;

export function TabBar({ aksiyonAc }: { aksiyonAc: () => void }) {
  const yol = usePathname();
  /* Liste açıkça geçiliyor: `aktifSekmeIndeksi`'nin varsayılanı sidebar
     listesi (`gorunenSekmeler`) ve orada Ayarlar yok — varsayılana bırakılsa
     /ayarlar'da hiçbir sekme aktif görünmezdi. */
  const aktifIndeks = aktifSekmeIndeksi(yol, gorunenTabSekmeleri);
  // Değer döndürmüyor — ölçümü CSS değişkenine yazıyor, gerekçe hook'un başlığında.
  useGorunenYukseklik();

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
     * gerekçe hook'un başlığında. Kabın alt kenarı gerçek alt kenar olunca nav
     * doğru yere oturuyor; buraya `absolute` yaslı.
     */
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 md:hidden" style={KAP_STILI}>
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
                  /* 🔴 Basma geri bildirimi (17 Ağu 2026). Sekmeler bugüne
                     kadar yalnızca RENK değiştiriyordu, o da rota değiştikten
                     sonra — yani parmak değdiği an ile ekranda bir şey olduğu
                     an arasında navigasyonun tamamı vardı. Ayrık aksiyon
                     butonunun `active:scale-95`i bu işi zaten yapıyor;
                     sekmelerin ondan farklı davranması için sebep yok.
                     `transform` compositor'da, düzene dokunmuyor. */
                  "transition-[color,transform] duration-[var(--sure-hizli)] ease-ios",
                  "active:scale-95",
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
