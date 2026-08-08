import { Ikon } from "@/components/ikon";
import { TemaAnahtari } from "@/components/ui/tema-anahtari";
import { site } from "@/config/site";
import { GirisFormu } from "./giris-formu";

export const metadata = { title: "Giriş" };

/**
 * Giriş — uygulamanın tek public sayfası, kabuk YOK (site-haritasi.md:33).
 * Bu yüzden `(uygulama)` grubunun dışında duruyor: sidebar da tab bar da
 * burada görünmez.
 *
 * Masaüstü ve mobil AYRI kadrajlar. Fark yalnızca arka plan görseli değil,
 * kompozisyon da:
 *   · mobil    → kart alta yaslı, sanat eseri üstte kalır. Alanlar başparmak
 *                menzilinde; ortaya koymak 6,9"lik bir telefonda uzanma
 *                gerektiriyor.
 *   · masaüstü → kart ortada, yüzen bir panel. Yatay kadraj ortada sakin,
 *                kenarlarda hareketli; kart oraya oturuyor.
 */
export default function GirisSayfasi() {
  return (
    <main
      className={[
        "giris-zemin relative flex min-h-dvh flex-col items-center px-4",
        // Mobil: alta yaslı · Masaüstü: dikey ortalı
        "justify-end md:justify-center",
        "pb-[max(2rem,env(safe-area-inset-bottom))] md:pb-4",
      ].join(" ")}
    >
      {/* Sağ üst köşe — çentiğin ve tarayıcı çubuğunun altına düşmesin diye
          güvenli alan kadar içeri alınıyor.

          ⚠️ Anahtar cam bir kapsülün içinde. Doğrudan fotoğrafın üstündeyken
          ölçüldü: beyaz knob 9,57:1 ile görünüyordu ama TRACK 1,03:1'de
          kayboluyordu — yani iOS 26/27 geometrisinin "yuva"sı yok oluyor,
          geriye havada duran bir kapsül kalıyordu. Anahtar kart/cam yüzeyler
          için tasarlandı; çıplak duvar kağıdının üstünde altına materyal
          gerekiyor. Apple da kontrolü duvar kağıdına doğrudan koymaz. */}
      <div className="glass fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10 rounded-full p-1.5">
        <TemaAnahtari />
      </div>

      <section
        aria-labelledby="giris-baslik"
        className="glass w-full max-w-[400px] rounded-ios-xl p-6 md:p-8"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          {/* Uygulama işareti — sidebar'daki tile diliyle aynı: renkli yuvarlak
              kare, içinde beyaz glif. */}
          <span
            aria-hidden
            className="mb-4 grid size-14 place-items-center rounded-[14px] bg-[var(--blue-aksiyon)] text-white shadow-[0_4px_12px_rgb(0_0_0/0.18)]"
          >
            <Ikon ad="coins" boy={28} />
          </span>
          <h1 id="giris-baslik" className="text-title-2 font-bold tracking-[-0.0173em]">
            {site.ad}
          </h1>
          <p className="mt-1 text-subhead text-[var(--label-2)]">Hesabına giriş yap</p>
        </div>

        <GirisFormu />

        {/* Kayıt ol / şifremi unuttum bağlantısı YOK — hesabı yalnızca admin
            açar (AGENTS). Yerine tek satırlık yönlendirme.

            ⚠️ Kartın İÇİNDE duruyor. Dışarıda, doğrudan fotoğrafın üstündeyken
            ölçüldü: 1,25:1. Sebebi `--label-vib-*` ailesini yanlış yerde
            kullanmaktı — o aile cam yüzey ÜSTÜNDEKİ içerik için tanımlı,
            çıplak görsel için değil. Camın arkasında `--label-2` 6,66:1. */}
        <p className="mt-5 text-center text-footnote text-[var(--label-2)]">
          Hesabın yoksa yöneticinle görüş.
        </p>
      </section>
    </main>
  );
}
