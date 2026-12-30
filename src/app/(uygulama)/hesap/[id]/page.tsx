import { notFound } from "next/navigation";
import { cache } from "react";
import { hesapDetayiGetir, hesapVarMi } from "@/features/hesaplar/sorgular";
import type { HesapDetayi } from "@/features/hesaplar/tipler";
import { hesapSnapshotlari } from "@/lib/hesap-serisi";
import { oturumProfili } from "@/lib/kimlik";
import { hesaplar } from "@/lib/ornek-veri";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";
import { HesapIcerik } from "./hesap-icerik";

/** `/hesap/[id]`: balance history and transactions of an account. Unknown ids return 404. */

function ornekDetay(h: (typeof hesaplar)[number]): HesapDetayi {
  const noktalar = hesapSnapshotlari(h);
  return {
    kayit: {
      id: h.id,
      ad: h.ad,
      tip: h.tip,
      grup: h.grup,
      kurumAnahtari: h.kurum,
      paraBirimi: h.paraBirimi,
      bakiyeKurus: h.bakiye.toString(),
      farkKurus: h.fark.toString(),
      acilisKurus: (noktalar[0]?.deger ?? h.bakiye).toString(),
      sonSnapshot: h.sonSnapshot,
      netDegereDahil: h.netDegereDahil,
      seri: h.seri,
    },
    noktalar: noktalar.map((n) => ({ tarih: n.tarih, kurus: n.deger.toString() })),
    islemler: [],
    islemSayisi: 0,
  };
}

const detayiBul = cache(async (id: string): Promise<HesapDetayi | undefined> => {
  const gercek = await hesapDetayiGetir(id);
  if (gercek) return gercek;

  const [profil, gercekVar] = await Promise.all([oturumProfili(), hesapVarMi()]);
  if (!ornekVeriGorunur(profil?.rol, gercekVar)) return undefined;

  const ornek = hesaplar.find((h) => h.id === id);
  return ornek ? ornekDetay(ornek) : undefined;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detay = await detayiBul(id);
  return { title: detay ? detay.kayit.ad : "Hesap" };
}

export default async function HesapSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detay = await detayiBul(id);
  if (!detay) notFound();

  return <HesapIcerik detay={detay} />;
}
