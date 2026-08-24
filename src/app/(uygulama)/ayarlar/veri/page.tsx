import { Ikon } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { AracIpucu } from "@/components/ui/arac-ipucu";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { hesapVarMi } from "@/features/hesaplar/sorgular";
import { sifirlanacakOzet } from "@/features/veri/sorgular";
import { gorelizaman, tarihUzun } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { type CronKaydi, cronKayitlari } from "@/lib/ornek-ayarlar";
import { type TazelikSatiri, tazelik } from "@/lib/ornek-veri";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";
import { SifirlaKarti } from "./sifirla-karti";

export const metadata = { title: "Veri" };

type RozetTasarimi = { ton: "pozitif" | "uyari" | "negatif"; etiket: string };

const TAZELIK_ROZETI: Record<TazelikSatiri["durum"], RozetTasarimi> = {
  taze: { ton: "pozitif", etiket: "Güncel" },
  bayat: { ton: "uyari", etiket: "Bayat" },
  eksik: { ton: "negatif", etiket: "Eksik" },
};

const CRON_ROZETI: Record<CronKaydi["durum"], RozetTasarimi> = {
  basarili: { ton: "pozitif", etiket: "Başarılı" },
  kismi: { ton: "uyari", etiket: "Kısmi" },
  hata: { ton: "negatif", etiket: "Hata" },
};

/**
 * Veri — dışa aktarma, veri tazeliği, otomatik iş durumu.
 *
 * 🔴 Export ekranın EN ÜSTÜNDE. Kendi finansal verisini dışarı alamayan bir
 * uygulama kullanıcıyı rehin tutar; bu ürünün baştan verdiği söz "veri senin"
 * ve o sözün görünür karşılığı bu satır. Aranması gereken bir yere gömmek
 * sözü fiilen geri almak olurdu.
 *
 * 🔴 Tazelik ve cron durumu AÇIK gösteriliyor. Alternatif — hatayı yutup son
 * bilinen fiyatı sessizce göstermek — kullanıcıya yanlış bir kesinlik satar:
 * rakam taze sanılır, kararlar onun üstüne kurulur. Bayat veri gösterilebilir,
 * ama bayat olduğu söylenerek.
 */
export default async function VeriAyarlariSayfasi() {
  /* Örnek veri yalnızca yöneticiye — `lib/ornek-veri-kapisi.ts`. Tazelik ve
     cron satırları da o kümeden geliyor; alt kullanıcıya kendi verisiyle
     ilgisiz bir "6 sembolden 5'i güncellendi" satırı göstermek yanlış. */
  /* Üç okuma birbirinden bağımsız — sıralı beklemenin sebebi yok. */
  const [profil, gercekHesapVar, sifirlamaOzeti] = await Promise.all([
    oturumProfili(),
    hesapVarMi(),
    /* Sayım her açılışta yapılıyor: onay kutusundaki rakam kartla birlikte
       gelmezse kullanıcı "emin misin"e ikinci bir bekleme ile ulaşırdı.
       Yönetici olmayan için sonuç kullanılmıyor — RLS zaten kendi satırlarını
       saydırıyor, yani sızan bir bilgi de yok. */
    sifirlanacakOzet(),
  ]);
  const ornekVeri = ornekVeriGorunur(profil?.rol, gercekHesapVar);
  const gorunenTazelik = ornekVeri ? tazelik : [];
  const gorunenCron = ornekVeri ? cronKayitlari : [];

  return (
    <Sayfa baslik="Veri" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      <div className="flex flex-col gap-6">
        <ListeGrup
          baslik="Dışa aktar"
          dipnot="Hesaplar, işlemler, pozisyonlar, lotlar ve fiyat geçmişi. CSV tabloya, JSON başka bir uygulamaya taşımak için — ikisi de aynı veriyi içerir."
        >
          <div className="flex flex-wrap gap-3 px-5 py-4">
            <Buton gorunum="renkli">
              <Ikon ad="download" />
              CSV indir
            </Buton>
            <Buton gorunum="renkli">
              <Ikon ad="download" />
              JSON indir
            </Buton>
          </div>
        </ListeGrup>

        <ListeGrup
          baslik="Veri tazeliği"
          dipnot="Her sınıfın fiyatı farklı kaynaktan ve farklı sıklıkta gelir. Hafta sonu kapalı bir piyasanın verisi bayat görünür — bu bir arıza değil."
        >
          {gorunenTazelik.length === 0 && (
            <BosDurum
              ikon={<Ikon ad="clock" boy={40} />}
              baslik="İzlenen fiyat yok"
              aciklama="Bir yatırım eklediğinde her varlık sınıfının fiyat tarihi burada ayrı ayrı takip edilir."
            />
          )}
          {gorunenTazelik.map((satir) => {
            const rozet = TAZELIK_ROZETI[satir.durum];
            return (
              <ListeSatir
                key={satir.sinif}
                chevronlu={false}
                sag={
                  <>
                    {satir.durum !== "taze" && <AracIpucu ton="uyari" metin={satir.aciklama} />}
                    <Rozet ton={rozet.ton}>{rozet.etiket}</Rozet>
                  </>
                }
              >
                <span className="block text-body">{satir.sinif}</span>
                <span className="block text-footnote text-[var(--label-2)]">
                  {satir.sonGuncelleme === null
                    ? satir.aciklama
                    : `${gorelizaman(satir.sonGuncelleme)} · ${satir.aciklama}`}
                </span>
              </ListeSatir>
            );
          })}
        </ListeGrup>

        <ListeGrup
          baslik="Otomatik işler"
          dipnot="Fiyatlar ve enflasyon verisi zamanlanmış işlerle çekilir. Bir iş kısmi kalırsa eksik sembolü Fiyatlar ekranından elle girebilirsin."
        >
          {gorunenCron.length === 0 && (
            <BosDurum
              ikon={<Ikon ad="refresh" boy={40} />}
              baslik="Çalışan iş yok"
              aciklama="Fiyat çekimi izlenen bir sembol olduğunda başlar. İlk yatırımını ekledikten sonra iş kayıtları burada görünür."
            />
          )}
          {gorunenCron.map((is) => {
            const rozet = CRON_ROZETI[is.durum];
            return (
              <ListeSatir
                key={is.ad}
                chevronlu={false}
                sag={<Rozet ton={rozet.ton}>{rozet.etiket}</Rozet>}
              >
                <span className="block text-body">{is.ad}</span>
                <span className="block text-footnote text-[var(--label-2)]">
                  {is.tarife} · son çalışma{" "}
                  {is.sonCalisma === null ? "yok" : tarihUzun(is.sonCalisma)}
                </span>
                {/*
                  Sonuç metni ayrı satırda ve tam: "kısmi" rozetinin tek başına
                  kullanışlı bir bilgisi yok — hangi sembolde patladığını
                  görmeden kullanıcı ne düzelteceğini bilemez.
                */}
                <span className="block text-footnote text-[var(--label-3)]">{is.sonuc}</span>
              </ListeSatir>
            );
          })}
        </ListeGrup>

        {/*
          🔴 SIFIRLAMA YALNIZCA YÖNETİCİYE ve sayfanın EN ALTINDA (kullanıcı
          kararı, 20 Ağu 2026). Buradaki gizleme yalnızca sunum; asıl yetki
          kontrolü `features/veri/actions.ts`in ilk satırında — Server Action
          istemciden doğrudan çağrılabildiği için arayüzdeki koşula güvenilmez
          (AGENTS §9).

          Yeri de karar: export bloğunun ardında duruyor, yani "verini al"dan
          sonra "verini sil". Apple'ın Genel › Aktar veya Sıfırla düzeni.
        */}
        {profil?.rol === "admin" && <SifirlaKarti ozet={sifirlamaOzeti} />}
      </div>
    </Sayfa>
  );
}
