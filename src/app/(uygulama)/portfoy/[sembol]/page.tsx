import { notFound } from "next/navigation";
import { hesapVarMi } from "@/features/hesaplar/sorgular";
import { oturumProfili } from "@/lib/kimlik";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";
import { pozisyonBul } from "@/lib/portfoy-veri";
import { PozisyonIcerik } from "./pozisyon-icerik";

/**
 * Örnek veri bu oturuma kapalıysa pozisyon **yok sayılır**.
 *
 * Liste ekranı zaten boş görünüyor; derin link açık bırakılsaydı `/portfoy/XAU`
 * yazan biri kendisine ait olmayan lot defterini görürdü. 404, "yetkin yok"
 * demekten de doğru: o kullanıcı için gerçekten böyle bir pozisyon yok
 * (site-haritasi §3'teki 403 değil 404 kararının aynısı).
 */
async function gorunurMu(): Promise<boolean> {
  /* İki okuma birbirinden bağımsız — sıralı beklemenin sebebi yok. */
  const [profil, gercekHesapVar] = await Promise.all([oturumProfili(), hesapVarMi()]);
  return ornekVeriGorunur(profil?.rol, gercekHesapVar);
}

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
export async function generateMetadata({ params }: { params: Promise<{ sembol: string }> }) {
  const { sembol } = await params;
  /* Başlık da kapının arkasında: aksi hâlde 404 sayfasının sekme başlığından
     "THYAO · Türk Hava Yolları" sızardı. */
  const pozisyon = (await gorunurMu()) ? pozisyonBul(sembol) : undefined;
  return { title: pozisyon ? `${pozisyon.sembol} · ${pozisyon.ad}` : "Pozisyon" };
}

export default async function PozisyonSayfasi({ params }: { params: Promise<{ sembol: string }> }) {
  const { sembol } = await params;
  if (!(await gorunurMu())) notFound();

  const pozisyon = pozisyonBul(sembol);
  if (!pozisyon) notFound();

  /* Normalize edilmiş sembol geçiyor: `/portfoy/thyao` ile `/portfoy/THYAO`
     aynı ekranı açıyor ama başlıkta hep kanonik hâli yazıyor. */
  return <PozisyonIcerik sembol={pozisyon.sembol} />;
}
