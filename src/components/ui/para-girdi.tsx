"use client";

import { type KeyboardEvent, useId, useRef } from "react";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { kesirBicimle, paraGirisiniIsle, paraTamamla, VARSAYILAN_ONDALIK } from "@/lib/para-girisi";
import { sinif } from "@/lib/sinif";

interface ParaGirdiProps {
  etiket: string;
  /** Birleşik biçimli metin — "25.000,07". Kuruşa çevirmek çağıranın işi (`paraKurusa`). */
  deger: string;
  degistir: (deger: string) => void;
  /** Ondalık hane. Kur için `KUR_ONDALIK` (4), diğer para alanlarında 2. */
  ondalik?: number;
  /** Sola yaslı para birimi işareti. ₺ dışı gerekirse (ör. ons fiyatı `$`). */
  simge?: string;
  ipucu?: string;
  hata?: string;
  className?: string;
  id?: string;
  autoFocus?: boolean;
}

/**
 * Para/fiyat girişi — **tam kısım ve kuruş ayrı iki alan**, aralarında virgül.
 * Kurallar `lib/para-girisi.ts`'te; burada sunum ve etkileşim var.
 *
 *   ┌──────────────────────┐   ┌────┐
 *   │ ₺  25.000            │ , │ 00 │
 *   └──────────────────────┘   └────┘
 *
 * 🔴 KURUŞ AYRI ALANDA (kullanıcı kararı 10 Ağu 2026). Bu, önceki sürümlerin
 * iki problemini birden çözüyor:
 *
 *   - **Belirsizlik yapısal olarak bitiyor.** "450 mi 4,50 mi" sorusu tek
 *     alanda ancak odak çıkışında `,00` eklenerek cevaplanabiliyordu. Şimdi
 *     virgül ve kuruş kutusu HER ZAMAN ekranda; tam kısmın nerede bittiği
 *     yazmaya başlamadan belli.
 *   - **Ayırıcı tuşu isteğe bağlı oluyor.** Kullanıcı `,`ye hiç basmasa da
 *     kuruş alanı zaten orada duruyor.
 *
 * 🔴 KURUŞ ALANI 1:1 VE SABİT — `44×44`. Esnemiyor: tam kısım büyüdükçe kuruş
 * kutusunun da büyümesi iki alanı tek alanmış gibi gösterip virgülün anlamını
 * siliyordu. Sabit kare, "burası iki hane" mesajını boyutla veriyor.
 *
 * 🔴 KURUŞ ZORUNLU DEĞİL. `00` placeholder olarak duruyor, boş bırakılabilir;
 * boş kuruş ile `00` aynı tutar (`paraKurusa("25.000")` = `paraKurusa("25.000,00")`).
 * Bu yüzden odak çıkışında ondalık tamamlama (`paraTamamla`) bu varyantta
 * ÇAĞRILMIYOR — placeholder işi zaten yapıyor, üstüne gerçek metin yazmak
 * kullanıcının doldurmadığı alanı doldurulmuş göstermek olurdu.
 *
 * ⚠️ ODAKLANINCA KURUŞ TEMİZLENİYOR (kullanıcı isteği: "tıklanırsa silinsin").
 * Bedeli: dolu bir kuruş alanına dokunup hiçbir şey yazmadan çıkılırsa değer
 * `00`a döner. Anlam kaybı yok (boş ≡ 00) ama girilmiş kuruş kaybolabilir.
 * Alternatifi tümünü seçmek olurdu; istek "silinsin" olduğu için o seçilmedi.
 *
 * ⚠️ TEK HANE POZİSYONEL: kuruş alanına `7` yazmak **70** kuruş demek, 7 değil.
 * Alan virgülden sonra duruyor, yani ondalık basamak — `,7` = 70 kuruş.
 *
 * 🔴 `ondalik !== 2` ise (yalnızca **kur**, 4 hane) TEK ALANLI düzen kullanılıyor.
 * Kurun "kuruşu" yok; 47,7123'ü 44px'lik kareye sokmak da mümkün değil. O dalda
 * maske + odak çıkışında tamamlama çalışıyor.
 *
 * 🔴 `type="text"` + `inputMode`, ASLA `type="number"`: fare tekerleği tutarı
 * sessizce değiştiriyor, artır/azalt okları para için anlamsız, tarayıcı ondalık
 * ayırıcıyı kendi yereline göre yorumluyor.
 *
 * `num` (tabular-nums) pazarlık dışı: orantılı rakamda her tuş vuruşunda
 * genişlik değişir ve alan titrer (AGENTS §2).
 */
export function ParaGirdi({
  etiket,
  deger,
  degistir,
  ondalik = VARSAYILAN_ONDALIK,
  simge = "₺",
  ipucu,
  hata,
  className,
  id,
  autoFocus,
}: ParaGirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const hataId = `${girdiId}-hata`;
  const ipucuId = `${girdiId}-ipucu`;
  const tamRef = useRef<HTMLInputElement>(null);
  const kesirRef = useRef<HTMLInputElement>(null);

  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");
  const ikiAlan = ondalik === VARSAYILAN_ONDALIK;

  /* Tek doğruluk kaynağı `deger`; lira ve kuruş ondan TÜRETİLİYOR. Ayrı state
     tutulsaydı ikisi er ya da geç ayrışırdı. */
  const [tamKisim = "", kesirKisim = ""] = deger.split(",");

  const birlestir = (tam: string, kesir: string) => (kesir === "" ? tam : `${tam},${kesir}`);

  const hataSinifi = hata !== undefined && "outline-2 outline-[var(--red)]";

  /* ── Tek alanlı dal: kur ──────────────────────────────────────────────── */
  const tekAlanUygula = (ham: string, imlec: number) => {
    const sonuc = paraGirisiniIsle(ham, imlec, ondalik);
    degistir(sonuc.metin);
    requestAnimationFrame(() => tamRef.current?.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  /* ── İki alanlı dal: tutar ────────────────────────────────────────────── */

  /* Yapıştırılan metinde virgül varsa iki alan birlikte doldurulur ve odak
     kuruşa geçer — `1.234,56` yapıştırmak tek hamlede çalışsın. */
  const tamDegistir = (ham: string, imlec: number) => {
    if (ham.includes(",")) {
      const [solHam = "", sagHam = ""] = ham.split(",");
      const sonuc = paraGirisiniIsle(solHam, solHam.length, ondalik);
      degistir(birlestir(sonuc.metin, kesirBicimle(sagHam, ondalik)));
      requestAnimationFrame(() => kesirRef.current?.focus());
      return;
    }
    const sonuc = paraGirisiniIsle(ham, imlec, ondalik);
    degistir(birlestir(sonuc.metin, kesirKisim));
    requestAnimationFrame(() => tamRef.current?.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  /* Ayırıcı tuşu artık karakter yazmıyor, ODAK TAŞIYOR: `25000,50` yazma
     alışkanlığı iki alanlı düzende de aynen çalışsın. */
  const tamTusaBas = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key !== "," && o.key !== "." && o.key !== "Decimal") return;
    o.preventDefault();
    kesirRef.current?.focus();
  };

  /* Boş kuruşta Backspace tam kısma döner — çıkmaz sokak olmasın. */
  const kesirTusaBas = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key !== "Backspace" || kesirKisim !== "") return;
    o.preventDefault();
    const el = tamRef.current;
    el?.focus();
    const son = el?.value.length ?? 0;
    el?.setSelectionRange(son, son);
  };

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          {/* `pl-10!` — `GIRDI_SINIF`in `px-4`ünü ezmesi ŞART. `sinif()` yalnızca
              birleştiriyor, sınıf sırası kazanmıyor. */}
          <input
            ref={tamRef}
            id={girdiId}
            inputMode="decimal"
            autoComplete="off"
            placeholder={ikiAlan ? "0" : "0,00"}
            value={ikiAlan ? tamKisim : deger}
            onChange={(o) =>
              ikiAlan
                ? tamDegistir(o.target.value, o.target.selectionStart ?? o.target.value.length)
                : tekAlanUygula(o.target.value, o.target.selectionStart ?? o.target.value.length)
            }
            onKeyDown={ikiAlan ? tamTusaBas : undefined}
            /* Tek alanlı dalda ondalık çıkışta tamamlanıyor; iki alanlı dalda
               kuruş kutusu bu işi zaten görüyor. */
            onBlur={ikiAlan ? undefined : () => degistir(paraTamamla(deger, ondalik))}
            aria-invalid={hata ? true : undefined}
            aria-describedby={aciklayan === "" ? undefined : aciklayan}
            // biome-ignore lint/a11y/noAutofocus: adım kullanıcının kendi dokunuşuyla açılıyor, odak beklenen davranış
            autoFocus={autoFocus}
            className={sinif(GIRDI_SINIF, "num pl-10!", hataSinifi)}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[17px] text-[var(--label-3)]"
          >
            {simge}
          </span>
        </div>

        {ikiAlan && (
          <>
            {/* Virgül iki alan arasındaki YAPISAL noktalama: rakamlarla aynı
                kontrastta olsa üçüncü bir rakam gibi okunurdu. */}
            <span aria-hidden className="shrink-0 text-[17px] text-[var(--label-2)]">
              ,
            </span>
            <input
              ref={kesirRef}
              inputMode="numeric"
              autoComplete="off"
              placeholder="00"
              maxLength={ondalik}
              value={kesirKisim}
              aria-label={`${etiket} — kuruş`}
              onChange={(o) => degistir(birlestir(tamKisim, kesirBicimle(o.target.value, ondalik)))}
              onFocus={() => degistir(birlestir(tamKisim, ""))}
              onKeyDown={kesirTusaBas}
              /* `w-11!` + `px-0!`: `GIRDI_SINIF` `w-full` ve `px-4` taşıyor;
                 kare oran ve iki hane için ikisi de ezilmek zorunda. */
              className={sinif(GIRDI_SINIF, "num w-11! shrink-0 px-0! text-center", hataSinifi)}
            />
          </>
        )}
      </div>

      {ipucu && (
        <p id={ipucuId} className="mt-1.5 text-footnote text-[var(--label-2)]">
          {ipucu}
        </p>
      )}
      {hata && (
        <p id={hataId} className="mt-1.5 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </div>
  );
}
