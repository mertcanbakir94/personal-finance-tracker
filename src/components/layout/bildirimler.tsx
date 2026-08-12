"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { Bildirim, type BildirimTonu } from "@/components/ui/bildirim";

/**
 * Bildirim kuyruğu — sağ üstten düşen, kendiliğinden kapanan onay katmanı.
 *
 * 🔴 KABUK SEVİYESİNDE, SAYFA SEVİYESİNDE DEĞİL. Sağlayıcı `Kabuk` içinde
 * duruyor; rota değişince mount'ta kalıyor. Sayfaya konsaydı kayıt sonrası
 * `router.push()` bileşeni söker ve bildirim doğduğu anda kaybolurdu — tam da
 * gösterilmesi gereken anda.
 *
 * 🔴 SÜRE TONA GÖRE. Başarı 4 sn, hata/uyarı 7 sn. Apple'ın banner'ı ~5 sn
 * duruyor ama hepsi aynı aciliyette değil: "eklendi" onayı okunmasa da bir şey
 * kaybedilmiyor, "silinemedi" okunmazsa kullanıcı işin bittiğini sanıyor.
 *
 * 🔴 İMLEÇ ÜSTÜNDEYKEN VE ODAKTAYKEN SAYAÇ DURUYOR (WCAG 2.2.1, *Timing
 * Adjustable*) — kural CSS'te (`globals.css › .bildirim-yigin:hover`), burada
 * değil: React state'iyle yapılınca her fare hareketi yığını yeniden render
 * ediyordu.
 *
 * 🔴 EN FAZLA ÜÇ BİLDİRİM. HIG: **"Avoid sending multiple notifications for the
 * same thing"** — üst üste binen kayıtlarda yığın ekranı kaplıyordu. Dördüncü
 * gelince en eskisi düşüyor; Apple'ın "Stack" davranışının sade karşılığı.
 *
 * ⚠️ Kalıcılık YOK. Sayfa yenilenince kuyruk boşalıyor: bildirim bir olayın
 * habercisi, kaydın kendisi değil. Kaydın kalıcı yeri veritabanı.
 */

export interface BildirimGirdisi {
  ton?: BildirimTonu;
  baslik: string;
  aciklama?: string;
}

interface Kayit extends BildirimGirdisi {
  id: number;
}

const BildirimBaglami = createContext<((girdi: BildirimGirdisi) => void) | null>(null);

/** Süreler, ms. Ton başına ayrı — gerekçe dosya başlığında. */
const SURE: Record<BildirimTonu, number> = {
  basari: 4000,
  bilgi: 4000,
  uyari: 7000,
  hata: 7000,
};

const EN_COK = 3;

/**
 * Bildirim gönderir. `Kabuk` dışında çağrılamaz — sağlayıcı yoksa fırlatıyor.
 *
 * Sessizce hiçbir şey yapmayan bir `useBildirim()` daha kötü olurdu: eylem
 * çalışır, kullanıcı onay görmez ve kimse fark etmez.
 */
export function useBildirim(): (girdi: BildirimGirdisi) => void {
  const gonder = useContext(BildirimBaglami);
  if (!gonder) throw new Error("useBildirim yalnızca Kabuk içinde çağrılabilir");
  return gonder;
}

export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [kayitlar, setKayitlar] = useState<readonly Kayit[]>([]);

  const kapat = useCallback((id: number) => {
    setKayitlar((mevcut) => mevcut.filter((k) => k.id !== id));
  }, []);

  /*
   * 🔴 ESC HEPSİNİ KAPATIR — klavyenin tek yolu bu.
   *
   * Kart odaklanabilir DEĞİL: canlı bölgeyi sekme sırasına sokmak, ekran
   * okuyucu kullanan birini her onaydan sonra beklenmedik bir durağa
   * götürürdü ve Apple'ın banner'ı da sekme sırasında değil. Ama "işaretçiyle
   * kapatılabilen, klavyeyle kapatılamayan" bir şey de bırakılamaz.
   *
   * Belge seviyesinde Esc ikisini birden çözüyor: hedef aramaya gerek yok,
   * sekme sırası kirlenmiyor. Sheet açıkken Esc önce onu kapatıyor (`dialog`
   * kendi olayını tüketiyor), yani çakışma yok.
   */
  useEffect(() => {
    const esc = (o: KeyboardEvent) => {
      if (o.key === "Escape") setKayitlar([]);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const gonder = useCallback((girdi: BildirimGirdisi) => {
    /* Kimlik sayaçtan değil zaman damgasından: sayaç fazladan bir `useRef`
       isterdi ve aynı milisaniyede iki bildirim doğmuyor. */
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setKayitlar((mevcut) => [...mevcut, { ...girdi, id }].slice(-EN_COK));
  }, []);

  return (
    <BildirimBaglami.Provider value={gonder}>
      {children}

      {/*
        🔴 KAP HER ZAMAN MONTE, İÇİ BOŞ.

        Yığın koşullu render edilseydi ilk bildirimde DOM'a yeni bir sabit
        katman girer ve canlı bölge tam duyuru anında doğardı — ekran
        okuyucular o sırada eklenen bir `aria-live` bölgesini okumuyor. Kap
        baştan var, içine yalnızca satır giriyor.

        🔴 `pointer-events-none` KAPTA, `auto` KARTTA. Kap ekranın sağ üst
        çeyreğini kaplıyor; tıklamayı yutsaydı altındaki "Ekle" düğmesi
        bildirim yokken bile ölürdü.

        Konum: masaüstünde sağ üst (kullanıcı kararı; macOS'un bildirim merkezi
        de orada). Mobilde tam genişlik ve üstte — 320px'de sağa yaslanmış
        360px'lik bir kart ekrandan taşardı, üstelik iOS'un kendi banner'ı da
        üstten iner.

        🔴 BAŞLANGIÇ NOKTASI ÜST BARIN ALTI, ekranın tepesi değil. Tepeden
        inince kart "Ekle" butonunun üstüne biniyordu (kullanıcı bildirdi,
        12 Ağu 2026). Sabit bir sayı yazmak yetmiyor: bar tek satırda ~92px,
        geri butonuyla iki satıra çıkınca ~130px. `UstBar` ölçtüğü yüksekliği
        `--ust-bar-yuksekligi` olarak köke yazıyor; yedek değer ölçüm gelmeden
        önceki ilk kare için.
      */}
      <div className="bildirim-yigin pointer-events-none fixed inset-x-4 top-[calc(var(--ust-bar-yuksekligi,92px)+0.5rem)] z-[60] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-[360px]">
        {kayitlar.map((k) => (
          <BildirimSatiri key={k.id} kayit={k} kapat={() => kapat(k.id)} />
        ))}
      </div>
    </BildirimBaglami.Provider>
  );
}

/**
 * Tek satır: giriş animasyonu + kendi sayacı.
 *
 * 🔴 SAYAÇ SATIRIN İÇİNDE, sağlayıcıda değil. Sağlayıcı tutsaydı her kapanış
 * tüm listeyi yeniden kurar ve komşuların sayaçları sıfırlanırdı.
 *
 * 🔴 `setTimeout` DEĞİL CSS ANİMASYONU + `animationend`. Zamanlayıcıyı
 * duraklatmanın yolu yok: `clearTimeout` kalan süreyi kaybediyor, yeniden
 * kurmak için geçen süreyi elle saymak gerekiyor. CSS animasyonu
 * `animation-play-state: paused` ile tam kaldığı yerde duruyor ve devam
 * ediyor — tarayıcı zaten sayıyor, ikinci bir sayaç tutmanın anlamı yok.
 *
 * `bildirim-omur` görünmez bir ömür animasyonu: hiçbir özelliği değiştirmiyor,
 * yalnızca süresi dolduğunda `animationend` tetikliyor (`globals.css`).
 */
function BildirimSatiri({ kayit, kapat }: { kayit: Kayit; kapat: () => void }) {
  const sure = SURE[kayit.ton ?? "basari"];

  return (
    <Bildirim
      ton={kayit.ton}
      baslik={kayit.baslik}
      aciklama={kayit.aciklama}
      kapat={kapat}
      className="bildirim-giris"
      style={{ "--bildirim-sure": `${sure}ms` } as React.CSSProperties}
      onAnimationEnd={(o) => {
        /* Yalnızca ömür animasyonu kapatıyor; giriş animasyonu da aynı düğümden
           kabarcıklanıyor ve adına bakılmasaydı kart doğar doğmaz ölürdü. */
        if (o.animationName.includes("bildirim-omur")) kapat();
      }}
    />
  );
}
