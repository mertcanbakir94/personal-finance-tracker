import { portfoyDegerSerisi, portfoyVerisiniGetir } from "@/features/yatirimlar/sorgular";
import { type PortfoyDurum, type PortfoyGorunum, PortfoyIcerik } from "./portfoy-icerik";

export const metadata = { title: "Portföy" };

/**
 * `/portfoy` — pozisyon listesi + toplam K/Z (site-haritasi §1).
 *
 * 🔴 `gorunum` URL'DE tutuluyor (§5): yenilenince kaybolmuyor ve paylaşılan
 * link karşı tarafta aynı görünümü açıyor. Bilinmeyen değer sessizce
 * varsayılana düşüyor — `?gorunum=xyz` bir hata ekranı değil, pozisyon listesi
 * göstermeli.
 *
 * ⚠️ `?durum=bos` ve `?durum=yukleniyor` Faz 1 (tasarım) aracı: her ekran dört
 * durumla gözden geçiriliyor (§7). Faz 2'de kalkar — durum veriden gelir:
 * pozisyon yoksa boş, sorgu sürerken `loading.tsx`.
 */
export default async function PortfoySayfasi({
  searchParams,
}: {
  searchParams: Promise<{ gorunum?: string; durum?: string }>;
}) {
  const { gorunum, durum } = await searchParams;

  const gecerliGorunum: PortfoyGorunum = gorunum === "lotlar" ? "lotlar" : "pozisyonlar";
  const gecerliDurum: PortfoyDurum = durum === "bos" || durum === "yukleniyor" ? durum : "dolu";

  /* Veri SUNUCUDA çekiliyor, istemciye hesaplanmış hâliyle iniyor (AGENTS §5).
     RLS kapsamı çizdiği için ayrıca `user_id` süzmesi yok. */
  const [{ pozisyonlar, lotlar }, degerNoktalari] = await Promise.all([
    portfoyVerisiniGetir(),
    /* Hero grafiğinin serisi. Pozisyon sorgusundan bağımsız — paralel, çünkü
       biri diğerinin sonucunu beklemiyor. */
    portfoyDegerSerisi(),
  ]);

  return (
    <PortfoyIcerik
      gorunum={gecerliGorunum}
      durum={gecerliDurum}
      pozisyonlar={pozisyonlar}
      lotlar={lotlar}
      degerNoktalari={degerNoktalari}
    />
  );
}
