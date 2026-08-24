"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useBildirim } from "@/components/layout/bildirimler";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { GRUP_ADI, type HesapGrubu } from "@/config/taksonomi";
import { hesapArsivle } from "@/features/hesaplar/actions";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";

/**
 * Grup sırası: önce elindeki para, sonra değer saklayan varlıklar, en sonda
 * borç. Net servetin okunma sırasıyla aynı — kullanıcı iki ekranda aynı
 * zihinsel sırayı görüyor.
 */
const SIRA: readonly HesapGrubu[] = ["cuzdan", "yatirim", "gider"];

const DIPNOT: Record<HesapGrubu, string> = {
  /* "Cüzdan" grup adı şemadan geliyor ve değişmedi; kullanıcıya görünen anlamı
     ise artık bu hesapların TOPLAM nakdi (`/cuzdan` sayfası). Dipnot ikisini
     birbirine bağlıyor, yoksa aynı kelimeyi iki farklı şey sanır. */
  cuzdan: "Boşta duran ₺ — banka hesapların. Toplamı Cüzdan sekmesinde.",
  yatirim: "Değer saklayan varlıklar. Fiyatları enstrüman ayarlarından gelir.",
  gider: "Borçlanma araçları. Net servete negatif girerler.",
};

/**
 * Hesap yönetimi listesi — ekle, düzenle.
 *
 * 🔴 Silme YOK, arşivleme var. Bir hesabı silmek geçmiş hareketlerini de
 * götürür; geçmiş net servet eğrisi o an geriye dönük değişir ve kullanıcı
 * "dün 2 milyondu, bugün neden 1,8?" diye bakakalır. Karar duruyor.
 *
 * 🔴 KAYITLAR SUNUCUDAN GELİYOR. Bu kod eskiden `page.tsx`teydi ve `hesaplar`
 * sabitini doğrudan okuyordu; hesaplar Supabase'e yazılmaya başlayınca veri
 * çekme sunucuya taşındı (AGENTS §5) ve arayüz buraya ayrıldı — komşu
 * `ayarlar/kullanicilar/` klasöründeki desenin aynısı.
 *
 * Örnek veriye ancak `kayitlar` boşken düşülüyor ve o kapı gerçek hesap varken
 * zaten kapalı (`lib/ornek-veri-kapisi.ts`): iki küme hiçbir zaman aynı listede
 * görünmüyor.
 *
 * 🔴 **"Arşiv" bölümü 20 Ağu 2026'da GERİ GELDİ** — ve bu sefer doğru alandan
 * okuyor. 10 Ağustos'ta iki sebeple kaldırılmıştı:
 *
 * 1. Arayüzü bozuktu: `ListeGrup` kart + ayırıcı çizen bir kap, içine düz bir
 *    `<p className="px-5">` konmuştu; boş durum kartın kenarlarını taşan bir hap
 *    gibi görünüyordu.
 * 2. Daha önemlisi **yanlış alanı okuyordu.** Bölüm `!netDegereDahil` olanları
 *    "arşivde" sayıyordu; oysa arşiv bayrağı şemada `hesaplar.aktif`
 *    (`20260806090000_v0_sema.sql`), `net_degere_dahil` ise ayrı bir şey:
 *    "takip et ama net servete katma". İkisi karıştırıldığı için net servete
 *    girmeyen AKTİF bir hesap arşivlenmiş gibi görünüyordu.
 *
 * Şimdi liste `arsivlenmisHesaplariGetir()`ten geliyor (`aktif = false`), yani
 * ikinci hata yapısal olarak tekrarlanamıyor: bölüm artık `netDegereDahil`
 * alanına hiç bakmıyor.
 *
 * ⚠️ Bölümün geri gelmesi ŞARTTI, süs değil: 20 Ağustos'ta hesabı arşivleyen
 * eylem yazıldı (`features/hesaplar/actions.ts › hesapArsivle`). Geri alma yolu
 * olmasaydı arşivleme tek yönlü bir kapı olurdu — yanlışlıkla kapatılan hesabı
 * kullanıcı hiçbir ekrandan geri getiremezdi.
 */
export function HesapListesi({
  kayitlar,
  arsiv,
}: {
  kayitlar: readonly HesapKaydi[];
  /** `aktif = false` olanlar — yalnızca geri almak için listeleniyor. */
  arsiv: readonly HesapKaydi[];
}) {
  const ac = useAksiyon();
  const bildir = useBildirim();
  /* Hangi satırın geri alma isteği uçuşta — butonlar tek tek kilitleniyor.
     Tek bir boolean olsaydı bir satıra basınca hepsi pasifleşirdi. */
  const [donen, setDonen] = useState<string | null>(null);

  /*
   * 🔴 GERİ ALMA ONAY SORMUYOR. Arşivlemenin kendisi onaylı (hesabın kendi
   * sayfasında, `Uyari` ile); geri almak zararsız ve zaten bir düzeltme
   * eylemi. Her iki yöne de onay koymak kullanıcıyı hata yaptığı için ikinci
   * kez durdurmak olurdu.
   */
  const geriAl = async (hesapId: string, ad: string) => {
    setDonen(hesapId);
    const sonuc = await hesapArsivle(hesapId, false);
    setDonen(null);

    bildir(
      sonuc.hata === undefined
        ? { ton: "basari", baslik: "Hesap geri alındı", aciklama: `${ad} yeniden listelerde.` }
        : { ton: "hata", baslik: "Geri alınamadı", aciklama: sonuc.hata },
    );
  };

  /* Örnek hesaplar yalnızca yöneticiye ve yalnızca gerçek hesap yokken —
     `lib/ornek-veri-kapisi.ts`. */
  const ornekVeri = useOrnekVeri();
  const gorunenHesaplar =
    kayitlar.length > 0 ? kayitlar.map(kayittanHesap) : ornekVeri ? hesaplar : [];

  return (
    <Sayfa
      baslik="Hesaplar"
      geri={{ href: "/ayarlar", etiket: "Ayarlar" }}
      ekleButonu={false}
      aksiyon={
        /*
         * 🔴 `ac()` DEĞİL `ac("hesap")` (11 Ağu 2026, bildirilen davranış:
         * *"Hesaplar sayfasından 'hesap ekle' CTA ya tıklayınca tüm ekle
         * aksiyonları çıkıyor ama direkt … ilk aşaması açılması lazım."*).
         * Argümansız çağrı altı satırlık seçim listesini açıyordu; bu ekranda
         * eklenecek şey belli, ara adım niyeti netleştirmiyor yalnızca bir
         * dokunuş ekliyordu. Portföy'ün `ac("yatirim")` yapmasıyla aynı gerekçe.
         */
        <Buton boy="sm" onClick={() => ac("hesap")}>
          <Ikon ad="plus" />
          Hesap ekle
        </Buton>
      }
    >
      <div className="flex flex-col gap-6">
        {gorunenHesaplar.length === 0 && (
          <ListeGrup>
            <BosDurum
              ikon={<Ikon ad="bank" boy={40} />}
              baslik="Henüz hesap yok"
              aciklama="Banka hesabı, yatırım ya da kredi kartı ekle; bakiyeler ve aylık değişimleri burada listelenir."
              eylem={
                /* Başlıktaki butonla aynı hedef — iki CTA'nın aynı ekranda
                   farklı yere gitmesi tutarsız olurdu. */
                <Buton onClick={() => ac("hesap")}>
                  <Ikon ad="plus" />
                  Hesap ekle
                </Buton>
              }
            />
          </ListeGrup>
        )}

        {SIRA.map((grup) => {
          const grubunHesaplari = gorunenHesaplar.filter((h) => h.grup === grup);
          if (grubunHesaplari.length === 0) return null;

          return (
            <ListeGrup key={grup} baslik={GRUP_ADI[grup]} dipnot={DIPNOT[grup]}>
              {grubunHesaplari.map((hesap) => (
                <ListeSatir
                  key={hesap.id}
                  href={`/hesap/${hesap.id}`}
                  sol={
                    <Ikon
                      ad={HESAP_TIPI_IKONU[hesap.tip]}
                      boy={18}
                      className="shrink-0 text-[var(--label-2)]"
                    />
                  }
                  sag={
                    <span className="text-right">
                      <span className="num block text-body text-[var(--label)]">
                        {tl(hesap.bakiye)}
                      </span>
                      {/*
                        Snapshot tarihi bakiyenin ALTINDA: "bunu güncellemiş
                        miydim?" sorusu tam da bakiyeye bakarken doğuyor, ayrı
                        bir ekranda değil.
                      */}
                      <span className="block text-caption-1 text-[var(--label-3)]">
                        {tarih(hesap.sonSnapshot)}
                      </span>
                    </span>
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-body">{hesap.ad}</span>
                    {/* Net servete girmeyen hesap sessizce saklanmıyor,
                        işaretleniyor — süzgeç olmadığı için tek ayırt edici bu. */}
                    {!hesap.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                  </span>
                  <span className="block truncate text-footnote text-[var(--label-2)]">
                    {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                    {hesap.paraBirimi !== "TRY" && ` · ${hesap.paraBirimi}`}
                  </span>
                </ListeSatir>
              ))}
            </ListeGrup>
          );
        })}

        {/*
          🔴 ARŞİV BÖLÜMÜ GERİ GELDİ (20 Ağu 2026). 10 Ağustos'ta kaldırılmıştı
          çünkü bozuktu ve YANLIŞ ALANI okuyordu: `!netDegereDahil` olanları
          arşivde sayıyor, yani "takip et ama net servete katma" ile "kapatıldı"
          birbirine karışıyordu. Şimdi doğru alandan geliyor — sorgu
          `aktif = false` süzüyor (`features/hesaplar/sorgular.ts`).

          Bölüm arşiv BOŞKEN hiç çizilmiyor: kapatılmış hesabı olmayan kullanıcı
          için boş bir "Arşiv" başlığı yalnızca gürültü. Boş durum ancak
          kullanıcının doldurabileceği bir yerde anlamlı.
        */}
        {arsiv.length > 0 && (
          <ListeGrup
            baslik="Arşiv"
            dipnot="Kapatılmış hesaplar. Bakiye geçmişleri duruyor; geri aldığında listelere ve net servete dönerler."
          >
            {arsiv.map((kayit) => {
              const hesap = kayittanHesap(kayit);
              return (
                <ListeSatir
                  key={hesap.id}
                  chevronlu={false}
                  sol={
                    <Ikon
                      ad={HESAP_TIPI_IKONU[hesap.tip]}
                      boy={18}
                      className="shrink-0 text-[var(--label-3)]"
                    />
                  }
                  sag={
                    <Buton
                      gorunum="renkli"
                      boy="sm"
                      disabled={donen !== null}
                      onClick={() => void geriAl(hesap.id, hesap.ad)}
                    >
                      {donen === hesap.id ? "Alınıyor…" : "Geri al"}
                    </Buton>
                  }
                >
                  {/* Ad soluk: satır artık bir hedef değil, bekleyen bir kayıt.
                      Tıklanabilir de değil — arşivdeki hesabın detay sayfası
                      `aktif = true` süzgeci yüzünden 404 verirdi. */}
                  <span className="block truncate text-body text-[var(--label-2)]">{hesap.ad}</span>
                  <span className="block truncate text-footnote text-[var(--label-3)]">
                    {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                  </span>
                </ListeSatir>
              );
            })}
          </ListeGrup>
        )}
      </div>
    </Sayfa>
  );
}
