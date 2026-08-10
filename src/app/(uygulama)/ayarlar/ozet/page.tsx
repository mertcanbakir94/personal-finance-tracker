import { cookies } from "next/headers";
import { SIRA_COOKIE, siraCoz } from "@/config/ozet-widgetlari";
import { OzetDuzeni } from "./ozet-duzeni";

export const metadata = { title: "Özet düzeni" };

/**
 * `/ayarlar/ozet` — Özet widget'larının sırası (site-haritasi §1).
 *
 * 🔴 Sıra SUNUCUDA okunuyor. Tercih çerezde olduğu için ilk HTML doğru sırayla
 * üretiliyor; istemcide okunsaydı ekran önce varsayılan sırayla çizilip
 * mount'tan sonra kartlar yer değiştirirdi. Aynı gerekçe `/` için de geçerli —
 * asıl kayma orada görünürdü.
 *
 * Çerez bozuk, eksik ya da eski bir sürümden kalmışsa `siraCoz()` onu geçerli
 * ve tam bir dizilime çeviriyor; bu ekran hiçbir durumda eksik açılmıyor.
 */
export default async function OzetDuzeniSayfasi() {
  const kavanoz = await cookies();
  const sira = siraCoz(kavanoz.get(SIRA_COOKIE)?.value);

  return <OzetDuzeni baslangic={sira} />;
}
