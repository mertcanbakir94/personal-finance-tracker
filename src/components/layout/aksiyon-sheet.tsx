"use client";

import { BakiyeGuncelleSheet } from "@/components/form/bakiye-guncelle-sheet";
import { CuzdanEkleSheet } from "@/components/form/cuzdan-ekle-sheet";
import { GelirEkleSheet } from "@/components/form/gelir-ekle-sheet";
import { GiderEkleSheet } from "@/components/form/gider-ekle-sheet";
import { KrediKartiEkleSheet } from "@/components/form/kredi-karti-ekle-sheet";
import { YatirimEkleSheet } from "@/components/form/yatirim-ekle-sheet";
import { Ikon } from "@/components/ikon";
import { Sheet } from "@/components/ui/sheet";
import { SURUM } from "@/config/navigasyon";
import {
  EKLE_BOLUM_ADI,
  EKLE_KATEGORILERI,
  type EkleAnahtari,
  type EkleBolumu,
} from "@/config/taksonomi";

/**
 * `secim` beş kategorili listeyi gösterir; diğerleri doğrudan ilgili akışı açar.
 * Doğrudan hedef, boş Özet'in "İlk cüzdanını ekle" CTA'sı gibi niyeti belli
 * girişler için — orada kategori listesi fazladan bir engel.
 *
 * 🔴 `bakiye` bilerek `EkleAnahtari`nin DIŞINDA: seçim listesinde satırı yok.
 * Bakiye düzeltmek ekleme değil **mutabakat** — var olan bir kaydı gerçekle
 * hizalama işi (gerekçe aşağıda, listenin altındaki notta). Yine de sheet'in
 * tek bir kopyası olsun diye kabukta yaşıyor: hem hesap detayı hem hesap
 * listesi aynı örneği açıyor, iki kopya kaçınılmaz olarak birbirinden ayrışırdı.
 */
export type AksiyonHedef = "secim" | EkleAnahtari | "bakiye";

const gorunenler = EKLE_KATEGORILERI.filter((k) => k.gelir <= SURUM);

/** Bölüm sırası sabit: önce sık yapılan hareket, sonra kurulum işleri. */
const BOLUM_SIRASI: readonly EkleBolumu[] = ["hareket", "hesap"];

/**
 * Ayrık **+** butonunun açtığı seçim sheet'i.
 * Tam kurgu: `../../../../03-urun/akislar/ekle-akislari.md` §1.1.
 *
 * 🔴 BEŞ SATIR, İKİ BÖLÜM. Satırlar tek listede yarışmıyor:
 *
 *   Para hareketi    → Gelir · Gider                     günlük/aylık, sık
 *   Varlık ve hesap  → Yatırım · Cüzdan · Kredi kartı     kurulumda, sonra nadiren
 *
 * Sırasız tek listede kullanıcı her açılışta hepsini baştan okuyordu; bölünmüş
 * listede göz doğrudan ilgili bölüme gidiyor.
 *
 * "Kredi kartı" bu turda eklendi (kullanıcı kararı 2026-08-10): taksonomide tip,
 * şemada tablo vardı ama kullanıcıya ulaşan bir yol yoktu — dolayısıyla Gider'de
 * "kartla ödedim" de denemiyordu.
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
        <div className="flex flex-col gap-4">
          {BOLUM_SIRASI.map((bolum) => {
            const satirlar = gorunenler.filter((k) => k.bolum === bolum);
            if (satirlar.length === 0) return null;

            return (
              <section key={bolum}>
                {/* Section header BÜYÜK HARF DEĞİL — iOS 26'da ALL CAPS kaldırıldı */}
                <h3 className="mb-1.5 px-1 text-footnote text-[var(--label-2)]">
                  {EKLE_BOLUM_ADI[bolum]}
                </h3>
                <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
                  {satirlar.map(({ anahtar, etiket, aciklama, ikon, tile }) => (
                    <li key={anahtar}>
                      <button
                        type="button"
                        onClick={() => degistir(anahtar)}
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
                          <span className="block text-footnote text-[var(--label-2)]">
                            {aciklama}
                          </span>
                        </span>
                        <Ikon
                          ad="angle-right"
                          boy={14}
                          className="shrink-0 text-[var(--label-3)]"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/*
          🔴 "Bakiye güncelle" BU LİSTEDE DEĞİL. Liste "ne ekleyeceğim?"
          sorusuna cevap veriyor; bakiye düzeltmek ekleme değil **mutabakat** —
          var olan bir kaydı gerçekle hizalama işi. İkisini aynı listede
          yarıştırmak niyeti bulandırıyordu. Mutabakat hesabın kendi bağlamında
          yaşıyor: `/hesap/[id]` detayındaki "Bakiye güncelle" butonu
          `ac("bakiye")` ile aşağıdaki sheet'i açıyor.
        */}
      </Sheet>

      {/*
        🔴 SHEET'LER KAPANINCA MONTEDEN ÇIKAR — `acik={false}` ile gizlenmezler.
        Hepsi sürekli monte dururken `useState` yaşamaya devam ediyordu: kullanıcı
        "Gelir ekle"de Maaş'ı seçip kapatınca bir sonraki açılışta 1. adım
        "Maaş · Değiştir" olarak çökük geliyor, tutar ve tarih de eski kalıyordu.
        Bildirilen hata buydu.

        Alternatif — her sheet'in `kapat`ında bütün alanları elle sıfırlamak —
        reddedildi: altı sheet'te otuzdan fazla alan var ve unutulan bir alan
        sessizce yanlış kayda dönüşür. Nitekim `kurumsal-aksiyon-sheet` tam da
        bunu yapıyordu: `aktif` ve `tip`i sıfırlayıp kalan beş alanı bırakıyordu.
        Monte ömrünü duruma bağlamak alan UNUTMAYI imkânsız kılıyor.

        Bedeli yok: `Sheet` kapanışta animasyon çalıştırmıyor (`sheet-giris`
        yalnızca giriş animasyonu; `dialog:not([open])` zaten `display:none`).
        Kaydırma kilidi de `Sheet` içinde effect cleanup'ına bağlı, unmount onu
        düzgün bırakıyor.
      */}

      {/* Akış: cüzdana giriş yazar, hesap açmaz. Hiç cüzdan yoksa kullanıcıyı
          cüzdan ekleme akışına göndermek zorunda — yoksa 2. adım "cüzdan
          tanımlı değil" yazan bir çıkmaz sokak oluyor. */}
      {hedef === "gelir" && (
        <GelirEkleSheet acik kapat={kapat} cuzdanEkle={() => degistir("cuzdan")} />
      )}

      {/* Akış: cüzdandan ya da karttan çıkış yazar. İki ödeme kaynağının ikisi
          de eksik olabilir; her biri kendi ekleme akışına götürüyor. */}
      {hedef === "gider" && (
        <GiderEkleSheet
          acik
          kapat={kapat}
          kartEkle={() => degistir("kredi_karti")}
          cuzdanEkle={() => degistir("cuzdan")}
        />
      )}

      {/* Varlık: ana ürün → alt ürün → detaylar */}
      {hedef === "yatirim" && <YatirimEkleSheet acik kapat={kapat} />}

      {/* Hesap: yalnızca ₺ */}
      {hedef === "cuzdan" && <CuzdanEkleSheet acik kapat={kapat} />}

      {/* Hesap: borç tarafı, giderin ikinci ödeme kaynağı */}
      {hedef === "kredi_karti" && <KrediKartiEkleSheet acik kapat={kapat} />}

      {/* Mutabakat: ekleme değil, var olanı gerçekle hizalama. Seçim listesinde
          satırı yok; yalnızca hesap bağlamından `ac("bakiye")` ile açılıyor. */}
      {hedef === "bakiye" && <BakiyeGuncelleSheet acik kapat={kapat} />}
    </>
  );
}
