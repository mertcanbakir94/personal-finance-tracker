import { notFound } from "next/navigation";
import { portfoyVerisiniGetir, sembolFiyatGecmisi } from "@/features/yatirimlar/sorgular";
import { PozisyonIcerik } from "./pozisyon-icerik";

async function pozisyonuGetir(sembol: string) {
  const { pozisyonlar, kapaliPozisyonlar, lotlar } = await portfoyVerisiniGetir();
  const kanonik = sembol.toLocaleUpperCase("tr");
  const acik = pozisyonlar.find((p) => p.sembol === kanonik);
  return {
    pozisyon: acik ?? kapaliPozisyonlar.find((p) => p.sembol === kanonik),
    kapali: acik === undefined,
    lotlar: lotlar.filter((l) => l.sembol === kanonik),
  };
}

export async function generateMetadata({ params }: { params: Promise<{ sembol: string }> }) {
  const { sembol } = await params;
  const { pozisyon } = await pozisyonuGetir(sembol);
  return { title: pozisyon ? `${pozisyon.sembol} · ${pozisyon.ad}` : "Pozisyon" };
}

export default async function PozisyonSayfasi({ params }: { params: Promise<{ sembol: string }> }) {
  const { sembol } = await params;
  const [{ pozisyon, kapali, lotlar }, fiyatNoktalari] = await Promise.all([
    pozisyonuGetir(sembol),
    sembolFiyatGecmisi(sembol.toLocaleUpperCase("tr")),
  ]);

  if (!pozisyon) notFound();

  return (
    <PozisyonIcerik
      pozisyon={pozisyon}
      lotlar={lotlar}
      fiyatNoktalari={fiyatNoktalari}
      kapali={kapali}
    />
  );
}
