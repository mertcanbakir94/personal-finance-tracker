import type { ButtonHTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

/*
 * `duz` (şeffaf zemin + accent metin) KALDIRILDI — 12 Ağu 2026 kullanıcı
 * kararı: "arkaplanı olmayan butonları da gri versiyonda kullan".
 *
 * Dört kullanımının dördü de vazgeç/ikincil eylemdi ve `renkli`ye taşındı.
 * Varyantı boş bırakmak yerine sildim: kalsaydı biri onu seçip aynı sorunu
 * (yan yana iki mavi, hangisi birincil belli değil) geri getirirdi.
 */
type ButonGorunum = "dolgulu" | "renkli" | "yikici" | "yikici-renkli";
type ButonBoy = "sm" | "md" | "lg";

interface ButonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  gorunum?: ButonGorunum;
  boy?: ButonBoy;
}

/*
 * Renkler aksiyon ailesinden: Apple'ın ham #0088FF'i beyaz metin altında
 * 3,52:1 verir ve AA'dan geçmez. Ölçümler docs/design-system.md §13.3.
 *
 * Hover'da dolgulu ve yıkıcı zemin değiştirir, o da yalnızca light mode'da.
 *
 * 🔴 İKİNCİL BUTONLAR GRİ, SOLUK MAVİ DEĞİL (12 Ağu 2026 kullanıcı kararı).
 *
 * `renkli` eskiden %15 mavi tint + mavi metindi. Yan yana geldiğinde — "Sat"
 * ile "Düzenle", "Vazgeç" ile "Kaydı sil" — iki mavi ton yarışıyor, hangisinin
 * birincil olduğu okunmuyordu. Aksiyon rengi TEK bir eylem için ayrılmalı;
 * ikincil olan geri çekilmeli.
 *
 * Gri uydurulmuş bir renk değil: tasarım sisteminin kendi `Fills/Secondary`
 * token'ı (`--fill-2`, design-system.md §75) — listelerde ve girdilerde zaten
 * kullanılan nötr dolgu.
 *
 * Yan fayda: metin artık `--label` (tam kontrast). Mavi metnin AA sınırında
 * dolaşma sorunu ortadan kalktığı için `renkli` hover'da zemin KOYULAŞABİLİYOR;
 * eski yorumdaki "accent metinli varyantta zemin açılırsa AA altına düşer"
 * kısıtı gri varyant için geçerli değil.
 *
 * Artık şeffaf zeminli varyant yok: her ikincil eylem aynı gri dolguyu
 * kullanıyor, böylece "Vazgeç" bir ekranda düğme bir ekranda metin gibi
 * görünmüyor.
 */
const GORUNUM: Record<ButonGorunum, string> = {
  dolgulu: "bg-[var(--blue-aksiyon)] text-white hover:bg-[var(--blue-aksiyon-hover)]",
  renkli: "bg-[var(--fill-2)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
  yikici: "bg-[var(--red-aksiyon)] text-white hover:bg-[var(--red-aksiyon-hover)]",
  // İkincil + yıkıcı: çıkış, hesap silme gibi geri dönüşü olan ama vurgulu
  // olmaması gereken eylemler. Tint %15'te sabit — %22'ye derinleştirmek
  // metni AA altına düşürüyor (light 4,34 · dark 4,11), o yüzden hover
  // geri bildirimi diğer accent metinli varyantlar gibi hareketten geliyor.
  "yikici-renkli": "bg-[color-mix(in_srgb,var(--red)_15%,transparent)] text-[var(--red-metin)]",
};

/*
 * iOS boyları her genişlikte geçerli. Masaüstünde ayrı bir yoğunluk yok.
 *
 * 🔴 `sm` GÖRSELDE 32, DOKUNMA HEDEFİNDE 44. Eskiden düz `h-8`di ve HIG'in
 * 44×44 eşiğini ihlal ediyordu; `docs/design-system.md` §710 ("Button ·
 * sm/md/lg · min 44px") ve §756 ("Touch target | min 44×44") ile de
 * çelişiyordu. Ölçüldü — `elementFromPoint` ile gerçek isabet testi, 320px:
 * "Bakiye güncelle" 158×32, "Güncelle" 111×32, "Hesap ekle" 127×32; yatayda
 * geçiyor, dikeyde kalıyordu.
 *
 * Çözüm görseli büyütmek DEĞİL: `sm` zaten yoğun bağlamlar için var, 44'e
 * çıkarmak `md` ile arasındaki farkı silerdi. Bunun yerine `after` sözde
 * öğesi hedefi dikeyde 6+6 px genişletiyor (32 → 44). Desen projede zaten
 * var ve doğrulandı: `ui/arac-ipucu.tsx` görsel 24×24 kutuyu
 * `after:-inset-2.5` ile 44'e çıkarıyor, dört yönde de isabet testinden
 * geçiyor.
 *
 * Yalnızca DİKEY genişletme (`-inset-y-1.5`): `sm` butonlar yatayda zaten
 * 44'ün üstünde ve yanlara taşmak komşu kontrolün tıklamasını çalardı. 6px'lik
 * dikey taşma kart dolgusuna denk geliyor, altındaki liste satırına değmiyor.
 */
const BOY: Record<ButonBoy, string> = {
  sm: "relative h-8 rounded-ios-sm px-3 text-subhead after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
  md: "h-11 rounded-ios-md px-4 text-body",
  lg: "h-[50px] rounded-ios-md px-5 text-body",
};

/* İkon ölçüsü butonun sorumluluğu, çağıranın değil. */
const IKON = "[&>svg]:size-[18px]";

/** Apple buton — filled / tinted / plain / destructive. */
export function Buton({
  gorunum = "dolgulu",
  boy = "md",
  className,
  type = "button",
  ...rest
}: ButonProps) {
  return (
    <button
      type={type}
      className={sinif(
        "inline-flex shrink-0 select-none items-center justify-center gap-2 font-[590]",
        // transform + background: ikisi de compositor dostu; layout'a dokunmaz
        "transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios",
        /*
         * 🔴 BUTON HOVER'DA HAVALANMIYOR (17 Ağu 2026).
         *
         * Eski hâli `hover:-translate-y-px hover:shadow-[0_2px_8px_rgb(0_0_0/0.16)]`
         * idi: imleç üstüne gelince buton bir piksel yükselip altına gölge
         * bırakıyordu. Bu **Material Design'ın "elevation" idiyomu**, Apple'ın
         * değil — ne iOS'ta ne macOS'ta sıradan bir kontrol imleçle sayfadan
         * kalkar. Apple'da yüzeyin yükselmesi bir HİYERARŞİ ifadesidir (sheet,
         * popover, menü içerikten kopar); onu her düğmeye dağıtmak o dili
         * anlamsızlaştırıyor. Kartın içindeki "Bakiye güncelle" düğmesi kartın
         * üstüne çıkmamalı — kartın parçası.
         *
         * Yerine `scale`: Apple'ın modern platformlarında imleç bir kontrolün
         * üstündeyken kontrol yüzeyden ayrılmaz, olduğu yerde hafifçe büyür.
         *
         * ⚠️ Bu aynı zamanda dark mode'daki hover geri bildirimini KORUYOR.
         * Dolgu renkleri dark'ta değişmiyor (her açılma adayı beyaz metni AA
         * altına düşürüyor — tokens.css) ve oradaki tek geri bildirim
         * hareketti; öteleme yerine bir şey konmasaydı dark mode'da hover
         * tümüyle sessizleşirdi.
         *
         * 1,02 bilinçli olarak küçük: 44px'lik bir düğmede bir pikselin altı
         * — komşusuna değmiyor, metni bulanıklaştırmıyor.
         */
        "hover:scale-[1.02]",
        "active:scale-[0.97] active:opacity-80",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        "disabled:pointer-events-none disabled:opacity-40",
        GORUNUM[gorunum],
        BOY[boy],
        IKON,
        className,
      )}
      {...rest}
    />
  );
}
