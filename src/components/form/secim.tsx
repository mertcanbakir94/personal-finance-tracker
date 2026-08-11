"use client";

import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/**
 * Wizard adımlarının iki seçim biçimi — **liste** ve **çip**.
 *
 * Bu dosyadan önce aynı çip bloğu üç formda ayrı ayrı yazılıydı
 * (`islem-ekle`, `lot-ekle`, `hesap-ekle`); seçilebilir satır listesi de iki
 * yerde. Üç kopya üç ayrı görsel davranışa doğru kaymaya başlamıştı.
 *
 * Hangisi ne zaman:
 *
 * | Biçim | Ne zaman | Neden |
 * |---|---|---|
 * | `SecimListesi` | Seçeneğin **açıklaması** varsa ya da 5+ seçenek | Açıklama çipe sığmaz; uzun liste sarmalanınca ızgara bozulur |
 * | `CipGrup` | Etiket kısa, 2–8 seçenek, açıklama yok | Tek bakışta taranıyor, dikey yer harcamıyor |
 *
 * İkisi de `aria-pressed` kullanıyor, `role="radio"` değil: bu bir form
 * gönderimi değil, adımı ilerleten bir aksiyon — dokununca bir sonraki adım
 * açılıyor. Radio semantiği "seç, sonra gönder" beklentisi kurardı.
 */

export interface SecimSecenegi<T extends string> {
  deger: T;
  etiket: string;
  /** İkinci satır — seçimin ne yapacağını söyler */
  aciklama?: string;
  ikon?: IkonAdi;
  /** Sağda hizalanan ikincil bilgi (tutar, tarih, limit…) */
  sagMetin?: string;
}

interface SecimProps<T extends string> {
  secenekler: readonly SecimSecenegi<T>[];
  deger: T | null;
  degistir: (deger: T) => void;
  /** Grubun erişilebilir adı — görünür başlık `Adim`'da duruyor */
  etiket: string;
}

/** Satır listesi — ikon + etiket + açıklama + seçim işareti. */
export function SecimListesi<T extends string>({
  secenekler,
  deger,
  degistir,
  etiket,
}: SecimProps<T>) {
  return (
    /* Grup semantiği `<fieldset>`ten geliyor, `role="group"`tan değil — native
       eleman varken ARIA'yla taklit edilmez. Görünür başlık `Adim`'da durduğu
       için legend `sr-only`.

       ⚠️ Düzen sınıfları fieldset'e değil iç `<div>`e veriliyor: Safari'de
       fieldset flex/grid kabı olarak sorunlu (`ui/segmentli-kontrol.tsx:42`).

       🔴 `min-w-0` ŞART — `<fieldset>`in tarayıcı VARSAYILANI
       `min-inline-size: min-content`, yani normal bir bloğun aksine içeriğinin
       altına inmeyi reddediyor. Satırın min-content'i büyük: etiket `truncate`
       (nowrap), sağdaki tutar `shrink-0`. Ölçüldü — 320px'te "Nakit ekle"
       sheet'inde kap 238px iken fieldset 287px'te takılıyor ve sheet'in
       `overflow-hidden`ı farkı SESSİZCE kırpıyordu: hesap adının sonu ve tutar
       ekranın dışında kalıyordu. `min-w-0` ile fieldset kabına oturuyor,
       kırpma işini `truncate` devralıyor. */
    <fieldset className="min-w-0">
      <legend className="sr-only">{etiket}</legend>
      {/* Adım zaten bir kart; ikinci bir kart yüzeyi koymak katman hissini
          bozuyordu. Bu yüzden liste zemini `--fill-3`, `--bg-card` değil. */}
      <div className="overflow-hidden rounded-ios-md bg-[var(--fill-3)]">
        {secenekler.map((s) => {
          const secili = deger === s.deger;
          return (
            <button
              key={s.deger}
              type="button"
              onClick={() => degistir(s.deger)}
              aria-pressed={secili}
              className={sinif(
                "flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-3.5 py-2.5 text-left last:border-b-0",
                "transition-colors duration-[var(--sure-hizli)]",
                "hover:bg-[var(--hover-guclu)]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                secili && "bg-[color-mix(in_srgb,var(--blue)_12%,transparent)]",
              )}
            >
              {s.ikon && (
                <Ikon
                  ad={s.ikon}
                  boy={18}
                  className={sinif(
                    "shrink-0",
                    secili ? "text-[var(--blue-metin)]" : "text-[var(--label-2)]",
                  )}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-subhead font-[590]">{s.etiket}</span>
                {s.aciklama && (
                  <span className="block text-footnote text-[var(--label-2)]">{s.aciklama}</span>
                )}
              </span>
              {s.sagMetin && (
                <span className="num shrink-0 text-footnote text-[var(--label-2)]">
                  {s.sagMetin}
                </span>
              )}
              {/* Seçim yalnızca renkle anlatılmıyor: işaret de taşıyor
                (AGENTS §HIG — renge güvenme). */}
              {secili && <Ikon ad="check" boy={14} className="shrink-0 text-[var(--blue-metin)]" />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Çip grubu — kısa etiketli, açıklamasız, 2–8 seçenek. */
export function CipGrup<T extends string>({ secenekler, deger, degistir, etiket }: SecimProps<T>) {
  return (
    /* `min-w-0` gerekçesi `SecimListesi`teki ile aynı: fieldset varsayılan
       olarak min-content'in altına inmiyor. Burada risk daha küçük (çipler
       sarmalanıyor) ama uzun tek bir etiket aynı sessiz kırpmayı üretir. */
    <fieldset className="min-w-0">
      <legend className="sr-only">{etiket}</legend>
      <div className="flex flex-wrap gap-2">
        {secenekler.map((s) => {
          const secili = deger === s.deger;
          return (
            <button
              key={s.deger}
              type="button"
              onClick={() => degistir(s.deger)}
              aria-pressed={secili}
              className={sinif(
                "flex min-h-11 items-center gap-2 rounded-ios-md px-3 text-subhead font-[590]",
                "transition-colors duration-[var(--sure-hizli)]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                secili
                  ? "bg-[var(--blue-aksiyon)] text-white"
                  : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
              )}
            >
              {s.ikon && <Ikon ad={s.ikon} boy={16} />}
              {s.etiket}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
