import type { Viewport } from "next";
import { Ikon } from "@/components/ikon";
import { TemaAnahtari } from "@/components/ui/tema-anahtari";
import { site } from "@/config/site";
import { GirisFormu } from "./giris-formu";
import { KlavyeIzleyici } from "./klavye-izleyici";
import { TemaRengi } from "./tema-rengi";

export const metadata = { title: "Giriş" };

/**
 * Giriş sayfasına ÖZEL `theme-color`.
 *
 * Siyah bantların gerçek kaynağı buydu: sayfanın çizebildiği alan zaten
 * doluydu (zemin `fixed inset-0`), siyah kalan yerler Safari'nin KENDİ chrome
 * bölgeleriydi — status bar ve alt çubuk çevresi. Safari o alanları
 * `theme-color` ile boyuyor; kök layout'ta bu değer o tarihte dark için
 * `#000000`di.
 *
 * ⚠️ Kök artık `theme-color` YAYIMLAMIYOR (11 Ağu 2026 — uygulama sayfalarında
 * solid bant istenmiyordu, bkz. `app/layout.tsx`). Buradaki tanım o yüzden
 * artık bir "ezme" değil, TEK kaynak: silinirse giriş sayfası da yarı saydam
 * chrome'a döner ve tam ekran görselin kenarları Safari'nin materyali altında
 * bulanıklaşır. Bu sayfada istenen bunun tersi — chrome görselle tek parça
 * okunmalı, o yüzden burada kalıyor.
 *
 * Değerler görselin EN UÇ piksel satırından örneklendi (ortalama değil —
 * ortalama, bandın görselle birleştiği yerde gözle görülür bir kesinti
 * bırakıyordu):
 *   mobil koyu  → ilk satır #1f1f31 · son satır #202130  (aynı tonda)
 *   mobil açık  → ilk satır #827164 · son satır #3d4053  (üst esas alındı)
 *
 * Açık temada iki uç belirgin farklı; status bar sürekli görünür olduğu ve alt
 * çubuğu Safari yarı saydam materyaliyle örttüğü için üst kenar seçildi.
 *
 * ⚠️ Sayfa seviyesi `viewport` kökü EZER — bu yüzden kökteki alanlar burada
 * yeniden yazılıyor, yoksa `viewport-fit` ve `interactive-widget` kaybolur.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /*
   * Parmakla yakınlaştırma kapalı — giriş ekranı tek ekranlık, kilitli bir
   * yüzey; kaydırma da kapalı olduğu için zoom yalnızca kompozisyonu bozuyor.
   *
   * ⚠️ Erişilebilirlik ödünü bilinçli ve BU SAYFAYA ÖZEL: WCAG 1.4.4 zoom
   * engellemeyi ihlal sayar. Burada kabul edilebilir çünkü metin zaten 17px
   * (iOS'un otomatik yakınlaştırma eşiğinin üstünde) ve sayfada okunacak uzun
   * içerik yok. Uygulamanın geri kalanında zoom AÇIK kalır — kök layout'a
   * dokunulmadı.
   */
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#827164" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1f31" },
  ],
};

/**
 * Giriş — uygulamanın tek public sayfası, kabuk YOK (site-haritasi.md:33).
 * Bu yüzden `(uygulama)` grubunun dışında duruyor: sidebar da tab bar da
 * burada görünmez.
 *
 * İki kadraj, TEK kırılım noktası (768px). Tailwind `md` ile arka planın medya
 * sorgusu bilerek aynı eşiği kullanır; ayrışırlarsa görselle yerleşim
 * uyumsuz kalır (mobil kadrajın üstünde masaüstü ızgarası gibi).
 *
 *   · mobil (<768)   → tek sütun, kenarlarda 24px, kart genişliği doldurur ve
 *                      alta yaslanır. `sticky` + `dvh`: tarayıcının alt çubuğu
 *                      açılıp kapandıkça kart hep onun 24px üstünde kalır.
 *   · tablet (≥768)  → 6 sütun, kart 2–5. sütunları doldurur.
 *   · masaüstü(≥1280)→ 12 sütun, kart 5–8. sütunları doldurur.
 *
 * Kart her iki ızgarada da 4 sütun, ama 4/6 (%67) ile 4/12 (%33) arasında
 * geçiş matematiksel olarak bir sıçrama üretir — kaçınılmaz. Eşik 1280'de
 * çünkü orada iki uç da kullanılabilir kalıyor (549 → 389px). 1024 denendi:
 * kart 631'den 304'e düşüyordu, yani tablette şikâyet edilen darlık geri
 * geliyordu.
 */
export default async function GirisSayfasi({
  searchParams,
}: {
  // Next 16: searchParams bir Promise
  searchParams: Promise<{ donus?: string; durum?: string }>;
}) {
  const { donus, durum } = await searchParams;
  return govde(donus, durum === "pasif" ? PASIF_BILGISI : undefined);
}

/**
 * Hesabı kapatılmış kullanıcının oturumu kapatıldığında (`proxy.ts`,
 * `eylemler.ts`) gösterilen açıklama.
 *
 * Ton nötr: ne suçluyor ne kaygılandırıyor. Ne olduğunu ve kime başvurulacağını
 * söylüyor; kayıt ol / şifremi unuttum yolu olmadığı için tek yol yönetici.
 * Kullanıcı adı sayımına kapı açmıyor — metin URL'den geliyor, hiçbir hesap
 * hakkında bilgi taşımıyor.
 */
const PASIF_BILGISI =
  "Hesabın şu an kapalı, oturumun sonlandırıldı. Yeniden açılması için yöneticiyle görüş.";

function govde(donus?: string, bilgi?: string) {
  return (
    <main className="giris-zemin relative min-h-dvh">
      <KlavyeIzleyici />
      {/* Aşağıdaki statik `themeColor` sistem temasına bakar; kullanıcı temayı
          zorladığında status bar yanlış renkte kalıyordu. Bu bileşen efektif
          temaya göre düzeltir — renkler oradaki değerlerle aynı. */}
      <TemaRengi acik="#827164" koyu="#1f1f31" />
      {/* Sağ üst köşe — çentiğin ve tarayıcı çubuğunun altına düşmemesi için
          güvenli alan kadar içeri alınıyor.

          Cam, anahtarın ETRAFINDA değil KENDİSİNDE: track `glass` materyali
          (`cam` prop'u). Sarmalayıcı kapsül denenmişti, fazladan bir kutu
          olarak duruyordu. Düz dolgulu track ise çıplak fotoğrafın üstünde
          1,03:1'de kayboluyor, yani yuva okunmuyordu; cam materyalin rim ışığı
          ve bulanıklığı yuvayı kutu eklemeden geri getiriyor. */}
      <div className="giris-tema fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10">
        <TemaAnahtari cam />
      </div>

      <div
        className={[
          // Mobil: tek sütun, 24px kenar, alta yaslı
          "mx-auto flex min-h-dvh flex-col justify-end px-6",
          "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
          // Tablet: 6 sütun. Kapsayıcı 900'de duruyor, yoksa 4/6'lık kart
          // 1279px'te 800px'e kadar şişiyor.
          "md:grid md:max-w-[900px] md:grid-cols-6 md:content-center md:justify-center md:gap-6 md:px-8 md:pb-0",
          // Masaüstü: 12 sütun
          "xl:max-w-[1280px] xl:grid-cols-12",
        ].join(" ")}
      >
        <section
          aria-labelledby="giris-baslik"
          className={[
            // `giris-kart`: dikey alan darken (klavye açık ya da küçük ekran)
            // yoğunluğu azaltan kuralların tutunma noktası — globals.css
            "giris-kart glass w-full rounded-ios-xl p-6",
            /* Kart KİLİTLİ: sayfa kaydırılmıyor (body overflow:hidden), kartın
               tek hareketi klavye açılınca yukarı çıkması.

               `sticky` kaldırıldı — kaydırma payı zaten sıfır olduğu için hiç
               devreye girmiyordu (ölçülmüştü) ve artık kaydırma tümüyle kapalı.
               Konum `justify-end` + alt boşluktan geliyor; hareket yalnızca
               `transform` ile, compositor'da. */
            "translate-y-[calc(-1*var(--klavye,0px))]",
            "transition-transform duration-[var(--sure-normal)] ease-ios motion-reduce:transition-none",
            // Her iki ızgarada da 4 sütun dolu, yalnızca başlangıç değişiyor:
            // 6 sütunun ortadaki 4'ü (2–5) · 12 sütunun ortadaki 4'ü (5–8)
            "md:col-span-4 md:col-start-2 md:p-8",
            "xl:col-start-5",
          ].join(" ")}
        >
          <div className="giris-baslik-kap mb-6 flex flex-col items-center text-center">
            {/* Uygulama işareti — sidebar'daki tile diliyle aynı: renkli
                yuvarlak kare, içinde beyaz glif. */}
            <span
              aria-hidden
              className="giris-marka mb-4 grid size-14 place-items-center rounded-[14px] bg-[var(--blue-aksiyon)] text-white shadow-[0_4px_12px_rgb(0_0_0/0.18)]"
            >
              <Ikon ad="coins" boy={28} />
            </span>
            <h1 id="giris-baslik" className="text-title-2 font-bold tracking-[-0.0173em]">
              {site.ad}
            </h1>
            <p className="giris-alt-baslik mt-1 text-subhead text-[var(--label-2)]">
              Hesabına giriş yap
            </p>
          </div>

          <GirisFormu donus={donus} bilgi={bilgi} />
        </section>
      </div>
    </main>
  );
}
