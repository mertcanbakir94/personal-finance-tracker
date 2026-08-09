import { Sayfa } from "@/components/layout/sayfa";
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
   * 🔴 Piyasa verisi SUNUCUDA çekiliyor (AGENTS §5). İstemcide `useEffect` ile
   * çekilseydi kart her açılışta önce boş iskelet, sonra içerik olarak
   * çizilir ve düzen zıplardı. `piyasaVerisi` kısmi başarısızlığı kendi
   * içinde karşıladığı için burada try/catch yok — kaynak düşse bile boş
   * satırlarla dolu bir pano dönüyor, sayfa asla hata vermiyor.
   */
  const piyasa = await piyasaVerisi();

  return (
    <Sayfa baslik="Özet">
      <OzetIcerik durum={gecerli} piyasa={piyasa} />
    </Sayfa>
  );
}
