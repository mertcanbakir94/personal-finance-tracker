import { arsivlenmisHesaplariGetir, hesaplariGetir } from "@/features/hesaplar/sorgular";
import { HesapListesi } from "./hesap-listesi";

export const metadata = { title: "Hesaplar" };

/** `/ayarlar/hesaplar`: account list, rendered on the server. */
export default async function HesapAyarlariSayfasi() {
  /* Independent reads run in parallel. */
  const [kayitlar, arsiv] = await Promise.all([hesaplariGetir(), arsivlenmisHesaplariGetir()]);

  return <HesapListesi kayitlar={kayitlar} arsiv={arsiv} />;
}
