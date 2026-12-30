import { portfoyGecmisiGetir, portfoyVerisiniGetir } from "@/features/yatirimlar/sorgular";
import { fiyatSparkline } from "@/lib/deger-serisi";
import { type PortfoyDurum, type PortfoyGorunum, PortfoyIcerik } from "./portfoy-icerik";

export const metadata = { title: "Portföy" };

/** `/portfoy`: positions and total profit and loss. The selected view is kept in the URL. */
export default async function PortfoySayfasi({
  searchParams,
}: {
  searchParams: Promise<{ gorunum?: string; durum?: string }>;
}) {
  const { gorunum, durum } = await searchParams;

  const gecerliGorunum: PortfoyGorunum = gorunum === "lotlar" ? "lotlar" : "pozisyonlar";
  const gecerliDurum: PortfoyDurum = durum === "bos" || durum === "yukleniyor" ? durum : "dolu";

  const [{ pozisyonlar, lotlar }, { degerNoktalari, fiyatSerileri }] = await Promise.all([
    portfoyVerisiniGetir(),
    portfoyGecmisiGetir(),
  ]);

  const sparklineler = Object.fromEntries(
    pozisyonlar.map((p) => [p.sembol, fiyatSparkline(fiyatSerileri.get(p.sembol) ?? [])]),
  );

  return (
    <PortfoyIcerik
      gorunum={gecerliGorunum}
      durum={gecerliDurum}
      pozisyonlar={pozisyonlar}
      lotlar={lotlar}
      degerNoktalari={degerNoktalari}
      sparklineler={sparklineler}
    />
  );
}
