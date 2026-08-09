"use client";

import { HesapEkleSheet } from "@/components/form/hesap-ekle-sheet";
import { IslemEkleSheet } from "@/components/form/islem-ekle-sheet";
import { LotEkleSheet } from "@/components/form/lot-ekle-sheet";
import { Ikon } from "@/components/ikon";
import { Sheet } from "@/components/ui/sheet";
import { SURUM } from "@/config/navigasyon";
import { EKLE_KATEGORILERI, type HesapGrubu, type IslemTipi } from "@/config/taksonomi";

/**
 * `secim` dört kategorili listeyi gösterir; diğerleri doğrudan ilgili formu
 * açar. Doğrudan hedef, boş Özet'in "İlk hesabını ekle" CTA'sı gibi niyeti
 * belli girişler için — orada kategori listesi fazladan bir engel.
 */
export type AksiyonHedef = "secim" | HesapGrubu | IslemTipi;

const gorunenKategoriler = EKLE_KATEGORILERI.filter((k) => k.gelir <= SURUM);

/**
 * Ayrık **+** butonunun açtığı seçim sheet'i.
 *
 * 🔴 Dört temel kategori: Gelir · Gider · Cüzdan · Yatırım. Dördü aynı eksende
 * değil (gerekçe `config/taksonomi.ts`'te) ama kullanıcı için hepsi "eklenecek
 * bir şey", o yüzden tek listede toplanıyorlar.
 *
 * Gelir ve Gider'in işlem tarafı `islemler` tablosunu gerektiriyor, o da V1 —
 * bu yüzden V0'da **gizliler**. Pasif gösterilmiyorlar: HIG pasif girdiyi
 * yasaklıyor, "yakında" rozeti de kullanıcıya erişemeyeceği bir şeyi
 * göstermek olurdu (site-haritasi §2.1'deki kuralın aynısı).
 */
export function AksiyonSheet({
  hedef,
  degistir,
}: {
  hedef: AksiyonHedef | null;
  degistir: (hedef: AksiyonHedef | null) => void;
}) {
  const kapat = () => degistir(null);

  return (
    <>
      <Sheet acik={hedef === "secim"} kapat={kapat} baslik="Ekle" boy="yarim">
        <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
          {gorunenKategoriler.map(({ anahtar, etiket, aciklama, ikon, tile }) => (
            <li key={anahtar}>
              <button
                type="button"
                onClick={() => degistir(anahtar as AksiyonHedef)}
                className="flex min-h-[60px] w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-3 text-left transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
              >
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-[9px] text-white"
                  style={{ background: tile }}
                >
                  <Ikon ad={ikon} boy={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-[590]">{etiket}</span>
                  <span className="block text-footnote text-[var(--label-2)]">{aciklama}</span>
                </span>
                <Ikon ad="angle-right" boy={14} className="shrink-0 text-[var(--label-3)]" />
              </button>
            </li>
          ))}
        </ul>

        {/*
          🔴 "Bakiye güncelle" BURADA DEĞİL. Bu liste "ne ekleyeceğim?"
          sorusuna cevap veriyor; bakiye düzeltmek ekleme değil **mutabakat** —
          var olan bir kaydı gerçekle hizalama işi. İkisini aynı listede
          yarıştırmak niyeti bulandırıyordu. Mutabakat hesabın kendi
          bağlamında yaşıyor (Özet'teki Hesaplar listesi).
        */}
      </Sheet>

      {/*
        Gelir ve gider AKIŞ: tutar + kategori + hesap. Hesap açmıyorlar,
        var olan bir hesaba hareket yazıyorlar.
      */}
      <IslemEkleSheet
        acik={hedef === "gelir" || hedef === "gider"}
        tip={hedef === "gelir" ? "gelir" : "gider"}
        kapat={kapat}
      />
      {/* Yatırım kendi formunda: lot, sembol, tarih ve donan kur gerekiyor */}
      <LotEkleSheet acik={hedef === "yatirim"} kapat={kapat} />
      {/* Cüzdan yeni bir hesap açar */}
      <HesapEkleSheet acik={hedef === "cuzdan"} grup="cuzdan" kapat={kapat} />
    </>
  );
}
