import { cookies } from "next/headers";
import { SIRA_COOKIE, siraCoz } from "@/config/ozet-widgetlari";
import { OzetDuzeni } from "./ozet-duzeni";

export const metadata = { title: "Özet düzeni" };

/** `/ayarlar/ozet`: widget order, read on the server. */
export default async function OzetDuzeniSayfasi() {
  const kavanoz = await cookies();
  const sira = siraCoz(kavanoz.get(SIRA_COOKIE)?.value);

  return <OzetDuzeni baslangic={sira} />;
}
