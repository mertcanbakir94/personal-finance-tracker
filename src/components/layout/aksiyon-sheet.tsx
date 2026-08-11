"use client";

import { BakiyeGuncelleSheet } from "@/components/form/bakiye-guncelle-sheet";
import { GelirEkleSheet } from "@/components/form/gelir-ekle-sheet";
import { GiderEkleSheet } from "@/components/form/gider-ekle-sheet";
import { HesapEkleSheet } from "@/components/form/hesap-ekle-sheet";
import { KrediKartiEkleSheet } from "@/components/form/kredi-karti-ekle-sheet";
import { NakitEkleSheet } from "@/components/form/nakit-ekle-sheet";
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
 * `secim` altı kategorili listeyi gösterir; diğerleri doğrudan ilgili akışı
 * açar. Doğrudan hedef, boş Özet'in "İlk hesabını ekle" ya da Ayarlar →
 * Hesaplar'ın "Ekle" butonu gibi niyeti belli girişler için — orada kategori
 * listesi fazladan bir engel.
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
 * 🔴 ALTI SATIR, İKİ BÖLÜM. Satırlar tek listede yarışmıyor:
 *
 *   Para hareketi    → Gelir · Gider                              günlük/aylık, sık
 *   Varlık ve hesap  → Yatırım · Nakit · Hesaplar · Kredi kartı    kurulumda ya da ayda bir
 *
 * Sırasız tek listede kullanıcı her açılışta hepsini baştan okuyordu; bölünmüş
 * listede göz doğrudan ilgili bölüme gidiyor.
 *
 * "Kredi kartı" 10 Ağu 2026'da eklendi (kullanıcı kararı): taksonomide tip,
 * şemada tablo vardı ama kullanıcıya ulaşan bir yol yoktu — dolayısıyla Gider'de
 * "kartla ödedim" de denemiyordu.
 *
 * 11 Ağu 2026 (kullanıcı kararı): **"Cüzdan" satırı "Hesaplar" oldu** — cüzdan
 * artık hesaplardaki toplam nakdin adı, bir hesap türünün değil — ve
 * **"Nakit" ayrı bir satır** olarak Yatırım'ın hemen altına girdi. Nakit satırı
 * hesap açmıyor: var olan bir hesabın güncel tutarını yazıyor.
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
      {/*
        🔴 `boy="yarim"` KALDIRILDI (11 Ağu 2026). Bildirilen hata: *"Ekle
        modalında böyle kesilme istemiyorum. Scroll olmasın. Hug yap burayı."*

        Liste beşten altı satıra çıkınca (Nakit eklendi) `yarim`in 62svh tavanı
        yetmez oldu. Ölçüldü (393×852): sheet'in içeriği kadar yüksekliği
        **520px**, 62svh ise 528px — sekiz piksel pay. Safari'nin alt araç
        çubukları `svh`yi düşürünce tavan 520'nin altına iniyor ve liste hem
        üstten hem alttan kırpılıyor. 86svh aynı ekranda 733px, yani 213px pay.

        `Sheet` zaten içeriği kadar yüksek — `boy` bir TAVAN, sabit yükseklik
        değil. Tavanı yükseltmek "hug" davranışını geri getiriyor: sheet 520px'te
        durup kaydırmasız kalıyor. Tavan tamamen kaldırılmadı çünkü çok kısa
        ekranlarda sheet ekranı taşardı; orada kaydırma doğru davranış.
      */}
      <Sheet acik={hedef === "secim"} kapat={kapat} baslik="Ekle">
        <div className="flex flex-col gap-4">
          {BOLUM_SIRASI.map((bolum) => {
            const satirlar = gorunenler.filter((k) => k.bolum === bolum);
            if (satirlar.length === 0) return null;

            return (
              <section key={bolum}>
                {/* Section header BÜYÜK HARF DEĞİL — iOS 26'da ALL CAPS kaldırıldı.

                    🔴 Soldan 28px: satır İKONLARIYLA ve sheet başlığıyla aynı
                    hizada (kullanıcı kararı 11 Ağu 2026: *"Ana ve altbaşlıkları
                    ikonların hizasına getir düzen için."*). Hesap: gövde `pl-3`
                    (12) + buradaki `px-4` (16) = 28; satırın ikonu da kart 12 +
                    buton `px-4` 16 ile aynı yerde. Eskiden `px-1`di, yani 16 —
                    sheet başlığı 12'de, bölüm başlığı 16'da, ikon 28'de: üç
                    ayrı sol kenar. */}
                <h3 className="mb-1.5 px-4 text-footnote text-[var(--label-2)]">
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
        <GelirEkleSheet acik kapat={kapat} cuzdanEkle={() => degistir("hesap")} />
      )}

      {/* Akış: cüzdandan ya da karttan çıkış yazar. İki ödeme kaynağının ikisi
          de eksik olabilir; her biri kendi ekleme akışına götürüyor. */}
      {hedef === "gider" && (
        <GiderEkleSheet
          acik
          kapat={kapat}
          kartEkle={() => degistir("kredi_karti")}
          cuzdanEkle={() => degistir("hesap")}
        />
      )}

      {/* Varlık: ana ürün → alt ürün → detaylar */}
      {hedef === "yatirim" && <YatirimEkleSheet acik kapat={kapat} />}

      {/* Hesap AÇMAZ — var olan bir hesabın güncel nakdini yazar. Hiç hesap
          yoksa çıkmaz sokak bırakmamak için hesap ekleme akışına götürüyor;
          gelir/gider dallarındaki desenin aynısı. */}
      {hedef === "nakit" && (
        <NakitEkleSheet acik kapat={kapat} hesapEkle={() => degistir("hesap")} />
      )}

      {/* Hesap: banka seçimiyle başlar, yalnızca ₺ */}
      {hedef === "hesap" && <HesapEkleSheet acik kapat={kapat} />}

      {/* Hesap: borç tarafı, giderin ikinci ödeme kaynağı */}
      {hedef === "kredi_karti" && <KrediKartiEkleSheet acik kapat={kapat} />}

      {/* Mutabakat: ekleme değil, var olanı gerçekle hizalama. Seçim listesinde
          satırı yok; yalnızca hesap bağlamından `ac("bakiye")` ile açılıyor. */}
      {hedef === "bakiye" && <BakiyeGuncelleSheet acik kapat={kapat} />}
    </>
  );
}
