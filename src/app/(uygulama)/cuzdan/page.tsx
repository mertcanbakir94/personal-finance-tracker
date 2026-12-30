import { hesaplariGetir } from "@/features/hesaplar/sorgular";
import { CuzdanIcerik } from "./cuzdan-icerik";

export const metadata = { title: "Cüzdan" };

/** `/cuzdan`: total cash and balances per account. */
export default async function CuzdanSayfasi() {
  const kayitlar = await hesaplariGetir();

  return <CuzdanIcerik kayitlar={kayitlar} />;
}
