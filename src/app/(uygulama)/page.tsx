import { cookies } from "next/headers";
import { Sayfa } from "@/components/layout/sayfa";
import { SIRA_COOKIE, siraCoz } from "@/config/ozet-widgetlari";
import { hesaplariGetir, netServetSerisi } from "@/features/hesaplar/sorgular";
import { fiyatTazeligi, portfoyVerisiniGetir } from "@/features/yatirimlar/sorgular";
import { piyasaVerisi } from "@/lib/piyasa/kaynaklar";
import { type OzetDurum, OzetIcerik } from "./ozet-icerik";

export const metadata = { title: "Özet" };

/**
 * ⚠️ Faz 1 (tasarım) aracı: `?durum=bos` ve `?durum=yukleniyor` ekranın diğer
 * hâllerini gözden geçirmek için. Her ekran dört durumla tasarlanıyor
 * (site-haritasi §7); boş ve yükleme hâlleri sonradan uydurulursa tutarsız olur.
 *
 * Faz 2'de kalkar: durum veriden gelir — hesap yoksa boş, sorgu sürerken
 * `loading.tsx`, kısmi hata varsa ilgili widget'ın rozeti.
 */
export default async function OzetSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>;
}) {
  const { durum } = await searchParams;
  const gecerli: OzetDurum = durum === "bos" || durum === "yukleniyor" ? durum : "dolu";

  /*
   * 🔴 Widget sırası SUNUCUDA okunuyor (`/ayarlar/ozet` çerezi). İstemcide
   * okunsaydı ekran önce varsayılan sırayla çizilir, mount'tan sonra kartlar
   * yer değiştirirdi — ekranın tamamını kapsayan bir layout kayması. Çerez
   * bozuk ya da eksikse `siraCoz()` onu geçerli ve tam bir dizilime çeviriyor.
   */
  const kavanoz = await cookies();
  const sira = siraCoz(kavanoz.get(SIRA_COOKIE)?.value);

  /*
   * 🔴 Piyasa verisi SUNUCUDA çekiliyor (AGENTS §5). İstemcide `useEffect` ile
   * çekilseydi kart her açılışta önce boş iskelet, sonra içerik olarak
   * çizilir ve düzen zıplardı. `piyasaVerisi` kısmi başarısızlığı kendi
   * içinde karşıladığı için burada try/catch yok — kaynak düşse bile boş
   * satırlarla dolu bir pano dönüyor, sayfa asla hata vermiyor.
   */
  /*
   * Hesaplar ve piyasa birbirinden bağımsız iki kaynak — sıralı beklemenin
   * sebebi yok. `hesaplariGetir()` hata durumunda fırlatıyor (boş liste
   * dönseydi "hesabım kayboldu" diye okunurdu); `piyasaVerisi()` ise kısmi
   * başarısızlığı kendi içinde karşılıyor, o yüzden burada try/catch yok.
   */
  /* Pozisyonlar da aynı sepette: Özet'in "Pozisyonlar" kartı bugüne kadar
     yalnızca örnek veriyle doluyordu, gerçek kullanıcıda hep boş kalıyordu. */
  const [piyasa, hesapKayitlari, portfoy, tazelikKayitlari, netServetNoktalari] = await Promise.all(
    [piyasaVerisi(), hesaplariGetir(), portfoyVerisiniGetir(), fiyatTazeligi(), netServetSerisi()],
  );

  return (
    <Sayfa baslik="Özet">
      <OzetIcerik
        durum={gecerli}
        piyasa={piyasa}
        sira={sira}
        hesapKayitlari={hesapKayitlari}
        pozisyonKayitlari={portfoy.pozisyonlar}
        tazelikKayitlari={tazelikKayitlari}
        netServetNoktalari={netServetNoktalari}
      />
    </Sayfa>
  );
}
