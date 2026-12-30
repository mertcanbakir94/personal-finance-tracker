import { cookies } from "next/headers";
import { Sayfa } from "@/components/layout/sayfa";
import { SIRA_COOKIE, siraCoz } from "@/config/ozet-widgetlari";
import { hesaplariGetir, netServetSerisi } from "@/features/hesaplar/sorgular";
import { fiyatTazeligi, portfoyVerisiniGetir } from "@/features/yatirimlar/sorgular";
import { piyasaVerisi } from "@/lib/piyasa/kaynaklar";
import { type OzetDurum, OzetIcerik } from "./ozet-icerik";

export const metadata = { title: "Özet" };

/** Design preview: `?durum=bos` and `?durum=yukleniyor` show the empty and loading states. */
export default async function OzetSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>;
}) {
  const { durum } = await searchParams;
  const gecerli: OzetDurum = durum === "bos" || durum === "yukleniyor" ? durum : "dolu";

  const kavanoz = await cookies();
  const sira = siraCoz(kavanoz.get(SIRA_COOKIE)?.value);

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
