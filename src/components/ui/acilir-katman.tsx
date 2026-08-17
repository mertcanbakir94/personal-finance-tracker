"use client";

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { kaydirmaKabi, kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";

/** Tetikleyici ile katman arası dikey boşluk. */
const BOSLUK = 8;

/** Katmanın viewport kenarlarına bıraktığı yan pay — projenin standart kenar payı. */
export const KENAR_PAYI = 24;

interface AcilirKatmanProps {
  acik: boolean;
  /** Katman kendi kendine kapandığında (Escape / dışına tıklama) çağrılır. */
  kapat: () => void;
  /** Katmanın çıpalandığı öğe. */
  tetikRef: RefObject<HTMLElement | null>;
  /** `aria-controls` ile eşleşen id. */
  id: string;
  /**
   * Açılışta odaklanacak öğenin CSS seçicisi. Dizi verilirse **sırayla**
   * denenir, ilk eşleşen odaklanır; hiçbiri bulunmazsa odak taşınmıyor.
   *
   * ⚠️ Dizi tek bir virgüllü seçiciyle DEĞİŞTİRİLEMEZ: `querySelector` virgüllü
   * listede önceliği seçici sırasına göre değil **belge sırasına** göre veriyor.
   * `Secme`de bu, "seçili satıra odaklan, yoksa ilk satıra" niyetini sessizce
   * "her zaman ilk satıra"ya çeviriyordu (tarayıcıda ölçüldü).
   */
  odakSecici?: string | readonly string[];
  /**
   * Katmanı **tetikleyiciyle birebir aynı genişlikte** çiz.
   *
   * Kullanıcı kararı 10 Ağu 2026: açılan katmanla alanın farklı genişlikte
   * olması ("şu an farklı boyutlarda hep") hangi katmanın hangi alana ait
   * olduğunu belirsiz bırakıyordu. Viewport'u taşırsa kenar payına kırpılıyor.
   */
  tetikGenisliginde?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Tetikleyicinin **altına** açılan, boşluğu dolduran ve içeriden kayan katman.
 *
 * `TarihGirdi` (takvim) ve `Secme` (pop-up button menüsü) bunu paylaşıyor —
 * konumlandırma matematiği, kaydırma ve state senkronu iki yerde ayrı yazılsaydı
 * er ya da geç ayrışırdı.
 *
 * 🔴 NATIVE POPOVER API, elle kurulmuş overlay DEĞİL. Tüketicilerin çoğu
 * `<dialog>` içindeki Ekle sihirbazlarında ve sheet içeriği kaydırılabilir: bir
 * `absolute` katman o kaydırma kabında KIRPILIRDI, `fixed` katman da sheet'in
 * `transform`u yüzünden kaba göre konumlanıp aynı yere düşerdi. `popover`
 * **top-layer**'a çıkıyor — ata `overflow`u da `transform`u da onu etkilemiyor.
 * Üstüne Escape, light dismiss ve dialog üstünde doğru yığınlanma bedava geliyor.
 *
 * 🔴 YÖN HER ZAMAN AŞAĞI (kullanıcı kararı 10 Ağu 2026). "Altta yer yoksa yukarı
 * çevir" mantığı denendi ve kaldırıldı: çevirmek yönü öngörülemez yapıyor, aynı
 * alan sayfanın neresinde durduğuna göre bir yukarı bir aşağı açılıyor ve
 * kullanıcı katmanı her seferinde arıyor. Yer sorunu iki adımda çözülüyor —
 * önce `yerAc()` tetikleyiciyi yukarı kaydırıyor, kalan taşma `max-height` ile
 * kapatılıyor.
 *
 * ⚠️ KONUMLANDIRMA ELLE. CSS Anchor Positioning henüz Safari'de yok, bu yüzden
 * koordinat `getBoundingClientRect`ten hesaplanıyor ve açıkken kaydırma/yeniden
 * boyutlandırma dinleniyor — katman top-layer'da olduğu için sayfa kayarken
 * tetikleyicinin peşinden gelmesi gerekiyor.
 */
export function AcilirKatman({
  acik,
  kapat,
  tetikRef,
  id,
  odakSecici,
  tetikGenisliginde,
  className,
  children,
}: AcilirKatmanProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  /**
   * Katmanı tetikleyicinin altına yerleştir ve kalan boşluğa sığdır.
   *
   * Yatayda kenetleme şart: sağa yakın bir tetikleyicide katmanın sağ kenarı
   * ekranı taşar ve içeriğin son sütunu kesilir.
   */
  const yerlestir = useCallback(() => {
    const panel = panelRef.current;
    const tetik = tetikRef.current;
    if (!panel || !tetik) return;

    const t = tetik.getBoundingClientRect();

    /* `width`, `minWidth` DEĞİL: birebir eşitlik isteniyor. Kenar payı düşülmüş
       viewport'la sınırlanıyor — tetikleyici ekrandan geniş olsa (geniş
       masaüstünde tam genişlik alan) katman taşardı. */
    if (tetikGenisliginde) {
      /* Önce temizleniyor: fonksiyon kendi önceki çıktısını girdi olarak
         ölçmesin, yani idempotent olsun. */
      panel.style.width = "";
      const genislik = Math.min(t.width, window.innerWidth - 2 * KENAR_PAYI);
      /* Savunma: tetikleyici o an düzen dışındaysa (gizli ata, henüz akmamış
         yerleşim) sıfıra yakın ölçülüyor ve o değeri yazmak katmanı görünmez
         bir şerit yapardı. Doğal genişlikte kalmak daha iyi bir başarısızlık.
         (Not: viewport yeniden boyutlandırılınca tarayıcı popover'ı zaten
         KAPATIYOR — doğrulandı — yani bu dalın gerçek hayatta tetiklendiği bir
         senaryo gözlenmedi; koruma ucuz olduğu için duruyor.) */
      if (genislik >= 2 * KENAR_PAYI) panel.style.width = `${genislik}px`;
    }

    /* 🔴 `offsetWidth`, `getBoundingClientRect().width` DEĞİL. İkisi normalde
       aynı sayıyı verir ama biri TRANSFORM'DAN ETKİLENİR: giriş hareketi
       katmanı `scale(0.94)` ile başlattığı için rect ölçümü genişliği %6 eksik
       okur ve sağ kenara yakın bir tetikleyicide kenetleme yanlış hesaplanır.
       `offsetWidth` düzen genişliğidir, transform onu değiştirmez. */
    const genislik = panel.offsetWidth;
    const sol = Math.max(KENAR_PAYI, Math.min(t.left, window.innerWidth - genislik - KENAR_PAYI));

    panel.style.top = `${t.bottom + BOSLUK}px`;
    panel.style.left = `${sol}px`;

    /* ── Katman TETİKLEYİCİSİNDEN büyür ──────────────────────────────────
     *
     * WWDC'nin kuralı: bir yüzey onu açan şeye çıpalanmalı, yoksa "bu menü
     * neyin menüsü" sorusu her açılışta yeniden soruluyor. Ölçek merkezden
     * başlarsa katman hiçbir yerden gelmiyormuş gibi belirir; tetikleyicinin
     * hizasından başlarsa ondan doğuyormuş gibi.
     *
     * Değer YÜZDE değil piksel: katman yatayda kenetlenebiliyor (`sol`), yani
     * tetikleyicinin ekrandaki x'i ile katmanın x'i her zaman eşit değil. Fark
     * kadar kaydırmak orijini gerçek tetikleyicinin üstünde tutuyor. Dikeyde
     * her zaman `top` — yön sabit aşağı. */
    panel.style.setProperty("--cipa-x", `${t.left + t.width / 2 - sol}px`);

    /* Yön sabit aşağı olduğu için taşma yükseklikle kapatılıyor: katman altta
       kalan yere sığdırılıyor, sığmayan kısmı İÇERİDEN kayıyor. Kullanıcının
       isteği bu — "ne kadar boşluk varsa orayı dolduracak ve o alanda scroll
       olacak". `yerAc()` yer bulabildiği her durumda sınır bağlayıcı olmuyor. */
    panel.style.maxHeight = `${window.innerHeight - t.bottom - BOSLUK - KENAR_PAYI}px`;
  }, [tetikRef, tetikGenisliginde]);

  /**
   * Altta katman için yer yoksa tetikleyiciyi yukarı kaydır.
   *
   * Yönü çevirmek yerine sayfayı kaydırmanın sebebi: yön sabit kalınca
   * tetikleyici ile katman arasındaki mekânsal bağ korunuyor — katman her zaman
   * "tıkladığım şeyin altında". `block: "start"` tetikleyiciyi kabın tepesine
   * alıyor, yani altta açılabilecek en fazla yeri bırakıyor.
   *
   * ⚠️ Kaydırılan kap sayfa da olabilir, sheet'in iç kabı da — `scrollIntoView`
   * hangisi kaydırılabilirse onu buluyor, ayrımı bizim yapmamız gerekmiyor.
   */
  const yerAc = useCallback(() => {
    const panel = panelRef.current;
    const tetik = tetikRef.current;
    if (!panel || !tetik) return;

    /* Önceki açılıştan kalan sınır temizleniyor: ölçüm katmanın DOĞAL yüksekliği
       üzerinden yapılmalı, yoksa kısıtlanmış yüksekliğe bakıp "sığıyor" der ve
       hiç kaydırmaz. */
    panel.style.maxHeight = "";

    const gereken = tetik.getBoundingClientRect().bottom + BOSLUK + panel.offsetHeight + KENAR_PAYI;
    if (gereken > window.innerHeight) tetik.scrollIntoView({ block: "start" });
  }, [tetikRef]);

  /**
   * Katmanın kendi kapanışlarını yukarı bildir — Escape ve dışına tıklama
   * tarayıcının işi, React'in haberi olmuyor.
   *
   * 🔴 NATIVE `addEventListener`, React'in `onToggle` PROP'U DEĞİL. Denendi ve
   * çalışmadı: React `toggle` olayını `<details>`/`<dialog>` için tanıyor, bir
   * `div`in `popover` kapanışı için bağlamıyor. Sonuç sessiz bir state
   * ayrışmasıydı — Escape'ten sonra `acik` hâlâ `true` kalıyor, `aria-expanded`
   * "true" gösteriyor ve kullanıcının SONRAKİ tıklaması katmanı açmak yerine
   * state'i kapatıyor, yani alan iki tıklama istiyordu (tarayıcıda ölçüldü).
   */
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const degisti = () => {
      if (panel.matches(":popover-open")) return;
      kapat();
      /* Odak yalnızca KAYBOLDUYSA tetikleyiciye dön: odaklı öğe top-layer'dan
         kalkınca odak `<body>`ye düşüyor ve Tab kullanıcıyı formun başına
         atıyor. Kullanıcı başka bir denetime tıklayarak kapattıysa
         `activeElement` o denetim olur — orada odağı çalmak yanlış olurdu. */
      if (document.activeElement === document.body) tetikRef.current?.focus();
    };

    panel.addEventListener("toggle", degisti);
    return () => panel.removeEventListener("toggle", degisti);
  }, [kapat, tetikRef]);

  /* `useLayoutEffect`, `useEffect` DEĞİL: katman boyanmadan önce konumlanmak
     zorunda, yoksa ilk karede sol üst köşede görünüp sonra yerine zıplıyor. */
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!acik || !panel) return;

    /* Sıra önemli: katman önce gösterilmeli (ölçülebilir olsun), sonra altta yer
       açılmalı, en son konumlanmalı — `yerAc` kaydırma yapıyorsa tetikleyicinin
       koordinatı değişiyor ve `yerlestir` güncel değeri okumak zorunda. */
    panel.showPopover();
    yerAc();
    yerlestir();

    /* Odak taşınınca tarayıcı öğeyi kaydırılabilir kabın görünür alanına da
       getiriyor — 32 satırlık bir menüde seçili satırın kendiliğinden görünmesi
       bu sayede oluyor, ayrıca `scrollIntoView` çağırmak gerekmiyor. */
    for (const secici of typeof odakSecici === "string" ? [odakSecici] : (odakSecici ?? [])) {
      const hedef = panel.querySelector<HTMLElement>(secici);
      if (hedef) {
        hedef.focus();
        break;
      }
    }

    /*
     * Arka plan kaymasın (kullanıcı kararı 10 Ağu 2026).
     *
     * ⚠️ SIRA KRİTİK: kilit `yerAc()`TEN SONRA alınıyor. `yerAc` tetikleyiciyi
     * görünür alana kaydırıyor; kilit önce alınsa o kaydırma hiç çalışmaz ve
     * katman ekranın dışında kalırdı.
     *
     * 🔴 `body`nin YANINDA sheet'in iç kabı da kilitleniyor. Popover için
     * "arkadaki ekran" sayfa değil sheet içeriğinin ta kendisi ve o ayrı bir
     * kaydırma bağlamı — `body` kilidi onu durdurmuyor. Katmanın KENDİ iç
     * kaydırması etkilenmiyor: panel tetikleyicinin atası değil, top-layer'da.
     */
    const kilidiBirak = kaydirmayiKilitle(tetikRef.current ? kaydirmaKabi(tetikRef.current) : null);

    /* `capture: true` — kaydırma sheet'in iç kabında oluyor ve `window`a
       baloncuklanmıyor; yakalama fazında dinlemek ikisini de kapsıyor. Kilitle
       birlikte artık nadiren tetikleniyor ama kilidin ulaşamadığı durumlar
       (iOS momentum) için duruyor. */
    window.addEventListener("scroll", yerlestir, true);
    window.addEventListener("resize", yerlestir);
    return () => {
      window.removeEventListener("scroll", yerlestir, true);
      window.removeEventListener("resize", yerlestir);
      kilidiBirak();
      if (panel.matches(":popover-open")) panel.hidePopover();
    };
  }, [acik, yerlestir, yerAc, odakSecici, tetikRef]);

  return (
    /*
      İçerik yalnızca açıkken basılıyor: katman önce boş gösterilip sonra
      doldurulsaydı `yerlestir()` sıfır yükseklik ölçer ve konum yanlış çıkardı.
      `useLayoutEffect` içerik render edildikten SONRA çalıştığı için ölçüm doğru.
    */
    <div
      ref={panelRef}
      id={id}
      popover="auto"
      style={{ position: "fixed", margin: 0, inset: "auto" }}
      /* `acilir-giris` orijini `--cipa-x`ten okuyor (globals.css); değişkeni
         `yerlestir()` yazıyor, yani sınıfın tek başına anlamı yok — ikisi
         birlikte çalışıyor. */
      className={sinif("acilir-giris", className)}
    >
      {acik && children}
    </div>
  );
}
