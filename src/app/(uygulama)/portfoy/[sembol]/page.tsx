import { notFound } from "next/navigation";
import { portfoyVerisiniGetir, sembolFiyatGecmisi } from "@/features/yatirimlar/sorgular";
import { PozisyonIcerik } from "./pozisyon-icerik";

/*
 * `gorunurMu()` KALDIRILDI (12 Ağu 2026). Örnek veri kapısı, liste modül
 * seviyesinde sabit olduğu için gerekliydi: derin link açık bırakılsaydı
 * `/portfoy/XAU` yazan biri kendisine ait olmayan lot defterini görürdü.
 *
 * Artık pozisyonlar `yatirim_islemleri`nden RLS altında geliyor; başkasının
 * satırı sorguya hiç girmiyor. Kapı yalnızca zarar veriyordu — kullanıcı
 * KENDİ pozisyonunda 404 alıyordu. Görünmeyen sembol yine 404, ama sebebi
 * artık doğru: o kullanıcı için gerçekten böyle bir pozisyon yok.
 */

/**
 * `/portfoy/[sembol]` — pozisyon detayı (site-haritasi §1).
 *
 * 🔴 Bilinmeyen sembol **404**, boş bir detay ekranı değil (§8). "THYAOO" yazan
 * bir link var olmayan bir pozisyonu sıfır adetle göstermemeli — kullanıcı
 * kaydını kaybettiğini sanar.
 *
 * 🔴 Client'a yalnızca **sembol dizesi** geçiyor. `Pozisyon` alanlarının çoğu
 * `bigint` kuruş; RSC sınırından nesne geçirmek gereksiz bir serileştirme
 * yüzeyi açardı. Veri Faz 1'de modül seviyesinde ve istemci onu sembolle
 * çözüyor; Faz 2'de `pozisyonBul` bir Supabase sorgusu olacak, prop yine sembol
 * kalacak.
 */
/**
 * Sembolün pozisyonu ve lotları.
 *
 * 🔴 ÖRNEK VERİ KAPISI (`ornekVeriGorunur`) KALKTI. Veri artık
 * `yatirim_islemleri`nden, kullanıcının KENDİ oturumuyla ve RLS altında
 * geliyor — kimse başkasının pozisyonunu göremiyor. Kapı gerekliydi çünkü
 * liste modül seviyesinde sabitti ve herkese aynı örnekleri gösteriyordu;
 * o sorun kaynağında çözüldü. Kapı kalsaydı kullanıcı KENDİ pozisyonunda
 * 404 alırdı — nitekim alıyordu (12 Ağu 2026).
 *
 * `/portfoy/thyao` ile `/portfoy/THYAO` aynı ekranı açıyor; eşleşme kanonik
 * (büyük harf) sembol üzerinden.
 */
async function pozisyonuGetir(sembol: string) {
  const { pozisyonlar, kapaliPozisyonlar, lotlar } = await portfoyVerisiniGetir();
  const kanonik = sembol.toLocaleUpperCase("tr");
  const acik = pozisyonlar.find((p) => p.sembol === kanonik);
  return {
    /* Kapanmış pozisyon da AÇILIYOR: listede yok ama lot defteri burada —
       yanlış girilmiş bir satışı düzeltmenin ya da silmenin tek yolu bu sayfa. */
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
  /* Fiyat geçmişi pozisyondan bağımsız okunuyor — paralel. Bilinmeyen
     sembolde boşa giden tek bir küçük sorgu, sıralı beklemekten ucuz. */
  const [{ pozisyon, kapali, lotlar }, fiyatNoktalari] = await Promise.all([
    pozisyonuGetir(sembol),
    sembolFiyatGecmisi(sembol.toLocaleUpperCase("tr")),
  ]);

  /* 🔴 Bilinmeyen sembol 404, boş bir detay ekranı DEĞİL: "THYAOO" yazan bir
     link var olmayan pozisyonu sıfır adetle göstermemeli — kullanıcı kaydını
     kaybettiğini sanar. */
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
