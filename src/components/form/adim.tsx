"use client";

import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/**
 * Kademeli wizard iskeleti — beş "Ekle" akışının ortak yapısı.
 * Kurallar ve gerekçe: `../../../../03-urun/akislar/ekle-akislari.md` §2.
 *
 * 🔴 CEVAPLANMAMIŞ ADIM RENDER EDİLMEZ.
 *
 * Pasif/gri gösterilmez, "kilitli" rozeti konmaz — HIG pasif girdiyi yasaklıyor
 * ve gri bir alan kullanıcıya erişemediği bir şeyi göstermek olur. Görünmeyen
 * şey merak da uyandırmaz. Çağıran taraf adımı koşullu render eder:
 *
 *   {anaUrun && <Adim no={2} …>…</Adim>}
 *
 * 🔴 CEVAPLANAN ADIM TEK SATIRA ÇÖKER.
 *
 * Seçimini ve "Değiştir"i gösterir. Kullanıcı hem nerede olduğunu hem ne
 * seçtiğini hep görür; geri dönmek tek dokunuş. Tamamen gizlenseydi kullanıcı
 * yukarı kaydırıp neyi seçtiğini hatırlamaya çalışırdı.
 *
 * 🔴 ADIM 1 DEĞİŞİRSE 2 VE 3 SIFIRLANIR.
 *
 * Bu bileşenin değil çağıranın sorumluluğu — burada durum tutulmuyor.
 * Döviz→Altın geçişinde "Dolar" seçili kalırsa imkânsız bir kayıt üretilir.
 */
export function Sihirbaz({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-2.5">{children}</ol>;
}

/** Adım numarası ya da tamamlandı işareti. 28px: 44'lük satırda dengeli durur. */
function Rozet({ no, tamam }: { no: number; tamam: boolean }) {
  return (
    <span
      aria-hidden
      className={sinif(
        "num grid size-7 shrink-0 place-items-center rounded-full text-footnote font-[590] text-white",
        tamam ? "bg-[var(--green)]" : "bg-[var(--blue-aksiyon)]",
      )}
    >
      {tamam ? <Ikon ad="check" boy={12} /> : no}
    </span>
  );
}

interface AdimProps {
  no: number;
  baslik: string;
  /**
   * Cevaplandıysa çökük satırda gösterilecek özet. `null` ya da boş dize =
   * adım henüz cevaplanmadı; o zaman işaret yerine numara gösterilir.
   */
  ozet?: string | null;
  acik: boolean;
  /** Çökük satıra dokunulunca — çağıran bu adımı yeniden aktif eder */
  ac: () => void;
  /**
   * Başlığın altındaki sabit öğretici satır. Hata mesajı değil: kullanıcının
   * modeli doğru kurması için hep görünen bir cümle
   * (ör. *"Cüzdan yalnızca ₺ tutar. Döviz ve altın Yatırım'a girer."*).
   */
  not?: string;
  /**
   * Cevap DIŞARIDAN geldi ve değiştirilemez — `/portfoy/THYAO`daki "Lot ekle"
   * gibi. Çökük satır aynı görünüyor ama düğme değil ve "Değiştir" yok.
   *
   * 🔴 Bu, yasaklanan "pasif adım" DEĞİL. Pasif adım cevaplanMAMIŞ bir soruyu
   * gri gösterir; burada soru zaten cevaplı, satır yalnızca bağlamı hatırlatan
   * bir özet. Alternatif — adımı hiç render etmemek — sihirbazı doğrudan 3.
   * adımla açardı ve "hangi hisseye ekliyorum" ekranın hiçbir yerinde yazmazdı.
   */
  kilitli?: boolean;
  children: ReactNode;
}

export function Adim({ no, baslik, ozet, acik, ac, not, kilitli = false, children }: AdimProps) {
  const tamam = ozet != null && ozet !== "";

  if (!acik && kilitli) {
    return (
      <li className="adim-giris">
        <div className="flex min-h-[60px] w-full items-center gap-3 rounded-ios-lg bg-[var(--bg-card)] px-4 py-2.5">
          <Rozet no={no} tamam={tamam} />
          <span className="min-w-0 flex-1">
            <span className="block text-footnote text-[var(--label-2)]">{baslik}</span>
            <span className="block truncate text-body font-[590]">{ozet}</span>
          </span>
          {/* Kilit ikonu YOK: kilit "erişimin yok" der, oysa buraya kullanıcı
              zaten o pozisyonun sayfasından geldi — değiştirecek bir şey yok. */}
        </div>
      </li>
    );
  }

  if (!acik) {
    return (
      <li className="adim-giris">
        <button
          type="button"
          onClick={ac}
          className={sinif(
            "flex min-h-[60px] w-full items-center gap-3 rounded-ios-lg bg-[var(--bg-card)] px-4 py-2.5 text-left",
            "transition-colors duration-[var(--sure-hizli)]",
            "hover:bg-[var(--hover-yuzey)]",
            "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
          )}
        >
          <Rozet no={no} tamam={tamam} />
          <span className="min-w-0 flex-1">
            <span className="block text-footnote text-[var(--label-2)]">{baslik}</span>
            <span className="block truncate text-body font-[590]">{ozet}</span>
          </span>
          {/* "Düzenle" değil "Değiştir": düzenleme kayıtlı veriye yapılır,
              burada henüz kayıt yok (ekle-akislari.md §6). */}
          <span className="shrink-0 text-subhead font-[590] text-[var(--blue-metin)]">
            Değiştir
          </span>
        </button>
      </li>
    );
  }

  return (
    <li className="adim-giris rounded-ios-lg bg-[var(--bg-card)] p-4">
      <div className="flex items-center gap-3">
        <Rozet no={no} tamam={false} />
        <h3 className="min-w-0 flex-1 text-body font-[590]">{baslik}</h3>
      </div>

      {not && <p className="mt-2 text-footnote text-[var(--label-2)]">{not}</p>}

      <div className="mt-3">{children}</div>
    </li>
  );
}
