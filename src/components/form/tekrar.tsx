"use client";

import { Anahtar } from "@/components/ui/anahtar";
import { Secme, type SecmeSecenegi } from "@/components/ui/secme";

/**
 * "Her ay tekrarla" — gelir ve gider akışlarının 3. adımındaki kontrol.
 *
 * 🔴 EN BÜYÜK KAZANÇ BURADA. Maaş, kira, fatura ve abonelik TL akışının
 * çoğunluğu ve hepsi aylık. Her ay elle girdirmek bu kategorideki ürünlerin bir
 * numaralı terk sebebi. Kademeli wizard'ın eklediği bir dokunuşluk maliyeti de
 * bu özellik sayesinde fazlasıyla geri ödeniyor: ayda ~5 kayıt hiç girilmiyor
 * (`../../../../03-urun/akislar/ekle-akislari.md` §2, §8).
 *
 * ⚠️ Tekrarlayan kayıt bir **şablondur, işlem değildir.** Ayın gününde
 * `islemler` tablosuna satır yazar (Faz 2). Kural silinince geçmiş işlemler
 * silinmez — yoksa geçmiş raporlar geriye dönük değişir.
 */

/** Ayın son günü — 28/29/30 çeken aylarda kayması gereken tek değer. */
export const SON_GUN = "son";

/**
 * Türkçe bulunma hâli eki — "15'inde", "6'sında", "10'unda".
 *
 * Ek son rakamın ünlü uyumundan geliyor; 10/20/30 istisna çünkü okunuşları
 * ("on", "yirmi", "otuz") kendi rakamlarından farklı ünlüyle bitiyor. Sabit bir
 * "'inde" yazsaydık her üç günden ikisi bozuk okunurdu; finansal bir arayüzde
 * bozuk Türkçe rakamlara duyulan güveni de düşürür.
 */
const SON_RAKAM_EKI: Record<string, string> = {
  "1": "'inde",
  "2": "'sinde",
  "3": "'ünde",
  "4": "'ünde",
  "5": "'inde",
  "6": "'sında",
  "7": "'sinde",
  "8": "'inde",
  "9": "'unda",
};

const ONLUK_EKI: Record<string, string> = {
  "10": "'unda",
  "20": "'sinde",
  "30": "'unda",
};

/** "15" → "15'inde" · "son" → "son gününde" */
export function ayinGunuMetni(gun: string): string {
  if (gun === SON_GUN) return "son gününde";
  const onluk = ONLUK_EKI[gun];
  if (onluk) return `${gun}${onluk}`;
  const sonRakam = gun.slice(-1);
  return `${gun}${SON_RAKAM_EKI[sonRakam] ?? "'inde"}`;
}

/*
 * Seçenek etiketleri yalın sayı: "Ayın 15'i" gibi tamlama ekleri de rakama göre
 * değişiyor ve açılır listede sıralı taramayı zorlaştırıyor. Soruyu alan
 * etiketi soruyor ("Ayın kaçında?"), seçenekler yalnızca cevabı veriyor.
 */
const GUN_SECENEKLERI: readonly SecmeSecenegi[] = [
  ...Array.from({ length: 31 }, (_, i) => ({
    deger: String(i + 1),
    etiket: String(i + 1),
  })),
  { deger: SON_GUN, etiket: "Ayın son günü" },
];

/** 29, 30 ve 31 her ayda yok — kullanıcı ne olacağını önceden bilmeli. */
const KISA_AY_RISKI = new Set(["29", "30", "31"]);

interface TekrarProps {
  acik: boolean;
  degistir: (acik: boolean) => void;
  gun: string;
  gunDegistir: (gun: string) => void;
  /** Onay cümlesindeki fiil — gelirde "kaydedilir", giderde "ödenmiş sayılır" */
  fiil?: string;
}

export function Tekrar({ acik, degistir, gun, gunDegistir, fiil = "kaydedilir" }: TekrarProps) {
  return (
    <div className="rounded-ios-md bg-[var(--fill-3)] p-3.5">
      <div className="flex min-h-11 items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-subhead font-[590]">Her ay tekrarla</span>
          <span className="block text-footnote text-[var(--label-2)]">
            Kira, fatura, maaş — bir kez gir, her ay yazılsın
          </span>
        </span>
        <Anahtar acik={acik} degistir={degistir} etiket="Her ay tekrarla" />
      </div>

      {acik && (
        <div className="adim-giris mt-3">
          <Secme
            etiket="Ayın kaçında?"
            secenekler={GUN_SECENEKLERI}
            deger={gun}
            degistir={gunDegistir}
          />
          <p className="mt-2 text-footnote text-[var(--label-2)]">
            Her ayın {ayinGunuMetni(gun)} otomatik {fiil}. Tutar değişirse düzeltebilirsin.
            {KISA_AY_RISKI.has(gun) && " Kısa aylarda ayın son günü kaydedilir."}
          </p>
        </div>
      )}
    </div>
  );
}
