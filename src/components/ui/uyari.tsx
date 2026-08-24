"use client";

import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";

/**
 * Uyarı — yıkıcı bir kararın onayı. iOS'un `UIAlertController`ı.
 *
 * 🔴 SHEET DEĞİL, ALERT. İkisi farklı işler ve karıştırılması pahalıya
 * geliyor: **sheet bir GÖREVİ barındırır** (form doldur, seçim yap, sonra
 * kapat), **alert bir KARARI sorar** (yap / yapma, üçüncü yol yok). HIG bu
 * ayrımı yıkıcı eylemler için açıkça koyuyor: "Use an alert to get
 * confirmation for a destructive action."
 *
 * Onay `Sheet` olarak yazıldığında üç şey birden yanlıştı:
 *   · Aşağı sürüklenerek kapanıyordu — kazayla kapanabilen bir onay kutusu.
 *   · Sağ üstte bir ✕ vardı, yani "Vazgeç"in yanında İKİNCİ bir çıkış yolu.
 *   · Ekran genişliğini kaplıyordu; kararın önüne konan yüzey kararın
 *     kendisinden büyük görünüyordu.
 *
 * 🔴 ÇIKIŞ YOLU TEK: butonlar. ✕ yok, sürükleme yok. Esc ve perde duruyor
 * (native `<dialog>` getiriyor) çünkü ikisi de GÜVENLİ tarafa, vazgeçmeye
 * düşüyor. Onay kutusunda tehlikeli olan fazla çıkış değil, yanlışlıkla
 * ONAYLAMAK.
 *
 * 🔴 ÖLÇÜ ~300px. iOS alert'i 270pt; Türkçe daha uzun sardığı için 300'e
 * çıkarıldı ama panel olmadığı belli kalıyor. Metin ORTALI — alert'in kendi
 * hizası bu, kart ve liste soldan hizalanır.
 *
 * 🔴 MATERYAL `glass`, `glass-medium` DEĞİL. Sheet Frost 16 taşıyor çünkü
 * ekranın yarısını kaplıyor; HIG'in kuralı "büyük yüzey kalın okunur", tersi
 * de doğru: küçük yüzey ince cam. Alert bir avuç kadar, Frost 6 yeterli.
 * `prefers-reduced-transparency` ve `prefers-contrast` altında ikisi de
 * `--glass-opak`a düşüyor (`globals.css`) — bedava geliyor.
 *
 * 🔴 `role="alertdialog"`: ekran okuyucuya bunun görev penceresi değil, cevap
 * bekleyen bir uyarı olduğunu söylüyor; açılışta başlık ve mesaj birlikte
 * okunuyor. Odak ilk tabbable öğeye, yani VAZGEÇ'e düşüyor — güvenli taraf
 * varsayılan olmak zorunda.
 */

interface UyariProps {
  acik: boolean;
  /** Vazgeçme ve kapanma — perde, Esc ve iptal butonu buraya düşüyor. */
  kapat: () => void;
  /**
   * Başlık SORUNUN KENDİSİ, eylemin adı değil.
   *
   * 🔴 "Emin misin?" yasak. Ne olacağını söylemeyen bir onay, onay değil
   * refleks üretiyor: kullanıcı iki kez "evet"e basmayı öğreniyor ve ikinci
   * tıklama düşünmeden geliyor. Somut sayı başlıkta durmalı —
   * "3 hesap ve 4 bakiye kaydı silinsin mi?".
   */
  baslik: string;
  /** Sonuç ve geri alınamazlık. En fazla iki kısa cümle (HIG). */
  mesaj?: string;
  /** Onay butonunun etiketi — EYLEM ADI ("Sıfırla"), "Evet" değil. */
  onayEtiketi: string;
  onayla: () => void;
  /** Onay kırmızı okunur, iptal yarı kalın olur — geri alınamaz eylemler. */
  yikici?: boolean;
  /** İş sürerken iki buton da kilitleniyor; Esc de kapatmıyor. */
  calisiyor?: boolean;
  calisiyorEtiketi?: string;
  /** Eylem hatası — uyarının İÇİNDE kalıyor, bildirime çıkmıyor. */
  hata?: string | null;
  iptalEtiketi?: string;
}

/**
 * Buton satırı — tam genişlik, 44 yüksekliğinde, kılcal çizgiyle bölünmüş.
 *
 * Projenin `Buton`u KULLANILMADI ve bu bilinçli: hap biçimli dolgulu butonlar
 * kartların ve sheet'lerin dili. Alert'in kendi dili var ve ayrı görünmesi
 * İŞE YARIYOR — kullanıcı bir kararın önünde olduğunu yüzeyin şeklinden
 * anlıyor. iOS'ta da alert butonları uygulamanın geri kalanına benzemiyor.
 */
function UyariButonu({
  children,
  onClick,
  disabled,
  ton,
  vurgulu,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  ton: "notr" | "yikici";
  /** Güvenli seçenek yarı kalın — iOS'ta iptal rolü de böyle. */
  vurgulu?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={sinif(
        /* Basılı hâl `:active` ile, yani PARMAK İNERKEN — HIG'in ilk kuralı
           tepkinin bırakışta değil basışta gelmesi. */
        "min-h-11 px-3 text-body transition-colors duration-[var(--sure-hizli)]",
        "hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)]",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
        "disabled:opacity-40",
        ton === "yikici" ? "text-[var(--red-metin)]" : "text-[var(--blue-aksiyon)]",
        vurgulu && "font-[590]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Uyari({
  acik,
  kapat,
  baslik,
  mesaj,
  onayEtiketi,
  onayla,
  yikici,
  calisiyor,
  calisiyorEtiketi,
  hata,
  iptalEtiketi = "Vazgeç",
}: UyariProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const kimlik = useId();
  const baslikId = `${kimlik}-baslik`;
  const mesajId = `${kimlik}-mesaj`;

  /*
   * Açılış/kapanış native `<dialog>`a bırakılıyor: odak tuzağı, Esc ve arka
   * planın inert olması tarayıcıdan geliyor. Çıkış animasyonunu JS'le
   * zamanlamaya gerek yok — `globals.css › uyari-katman` `allow-discrete`
   * sayesinde geçişi `close()`tan SONRA oynatıyor.
   */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (acik && !dialog.open) dialog.showModal();
    else if (!acik && dialog.open) dialog.close();
  }, [acik]);

  /* `showModal()` kök kaydırmayı KİLİTLEMİYOR (sheet'te ölçüldü). Sayaçlı
     kilit iç içe katmanlarla birlikte doğru çalışıyor. */
  useEffect(() => {
    if (!acik) return;
    return kaydirmayiKilitle();
  }, [acik]);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={baslikId}
      aria-describedby={mesaj === undefined ? undefined : mesajId}
      /* Silme sürerken Esc kapatmasın: iş yarıda kesilmiyor, yalnızca pencere
         kaybolurdu ve kullanıcı sonucu hiç göremezdi. */
      onCancel={(o) => {
        if (calisiyor) o.preventDefault();
      }}
      /* Yalnızca KULLANICI kapatınca haber ver; `acik` false olduğu için
         çağrılan programatik `close()` bu olayı da tetikliyor (`ui/sheet.tsx`
         aynı tuzağa düşmüştü). */
      onClose={() => {
        if (acik) kapat();
      }}
      className={sinif(
        // UA `display:none`'ı korumak için: kapalıyken hidden, açıkken flex
        "uyari-katman hidden flex-col open:flex",
        "fixed inset-0 m-auto h-fit w-[min(300px,calc(100vw-2.5rem))] max-w-none p-0",
        /* 14px: iOS alert'in kendi yarıçapı. Ölçekte `md` (12) ve `lg` (18)
           var, ikisi de bu yüzeyin değeri değil — alert bir kart değil. */
        "overflow-hidden rounded-[14px]",
        "glass text-[var(--label)]",
      )}
    >
      {/* Gövde ortalı: alert'in hizası bu. `text-pretty` son satırda tek
          kelime bırakmıyor — 300px'te sık oluyor. */}
      <div className="flex flex-col gap-1.5 text-pretty px-5 pb-5 pt-5 text-center">
        <h2 id={baslikId} className="text-headline text-[var(--label-vib)]">
          {baslik}
        </h2>

        {mesaj !== undefined && (
          <p id={mesajId} className="text-footnote leading-[1.35] text-[var(--label-2)]">
            {mesaj}
          </p>
        )}

        {/* Hata uyarının İÇİNDE kalıyor, bildirime çıkmıyor — HIG: "Use an
            alert, not a notification, to display an error message."
            Kullanıcı kararı burada veriyor, mesaj da burada durmalı. */}
        {hata !== null && hata !== undefined && (
          <p className="text-footnote leading-[1.35] text-[var(--red-metin)]">{hata}</p>
        )}
      </div>

      {/*
        İki buton yan yana, kılcal çizgiyle bölünmüş — iOS'un iki eylemli
        alert'i. Çizgiler 0,5px: 1px bu ölçekte çerçeve gibi okunuyor ve camın
        rim ışığıyla çarpışıyor.
      */}
      <div className="grid grid-cols-2 border-t-[0.5px] border-[var(--separator-v)]">
        {/*
          🔴 VAZGEÇ ÖNCE ve yarı kalın. İki sebep:
            · Native `<dialog>` odağı ilk tabbable öğeye veriyor; Enter'a basan
              kullanıcı SİLMİYOR, vazgeçiyor.
            · Ağırlık güvenli seçeneği görsel olarak da varsayılan yapıyor —
              iOS'ta iptal rolünün yarı kalın olmasının sebebi bu.
          Yıkıcı eylem kırmızı ama DOLGUSUZ: dolgu onu davetkâr yapardı.
        */}
        <UyariButonu ton="notr" vurgulu onClick={kapat} disabled={calisiyor}>
          {iptalEtiketi}
        </UyariButonu>
        <UyariButonu
          ton={yikici === true ? "yikici" : "notr"}
          onClick={onayla}
          disabled={calisiyor}
          className="border-l-[0.5px] border-[var(--separator-v)]"
        >
          {calisiyor === true && calisiyorEtiketi !== undefined ? calisiyorEtiketi : onayEtiketi}
        </UyariButonu>
      </div>
    </dialog>
  );
}
