import { notFound } from "next/navigation";
import { hesaplariGetir } from "@/features/hesaplar/sorgular";
import type { HesapKaydi } from "@/features/hesaplar/tipler";
import { oturumProfili } from "@/lib/kimlik";
import { hesaplar } from "@/lib/ornek-veri";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";
import { HesapIcerik } from "./hesap-icerik";

/**
 * `/hesap/[id]` — hesap detayı: bakiye serisi + snapshot geçmişi
 * (site-haritasi §1).
 *
 * 🔴 Bilinmeyen id **404**, boş bir detay ekranı değil (§8). Arşivlenmiş ya da
 * silinmiş bir hesabın linkine tıklayan kullanıcıya sıfır bakiyeli bir ekran
 * göstermek, verisini kaybettiğini düşündürür.
 *
 * 🔴 ÖNCE GERÇEK, SONRA ÖRNEK. Hesaplar artık Supabase'e yazılıyor
 * (`features/hesaplar`); bu ekran ilk olarak kullanıcının kendi kayıtlarına
 * bakıyor. Örnek veriye ancak kapı açıksa düşülüyor ve o kapı gerçek hesap
 * varken zaten kapalı (`lib/ornek-veri-kapisi.ts`) — iki küme hiçbir zaman
 * aynı anda görünmüyor.
 *
 * Örnek veri kapalıyken sentetik id'ler **404**: liste ekranları zaten boş,
 * derin link açık kalsaydı `/hesap/h-vadesiz` yazan biri kendisine ait olmayan
 * bakiye geçmişini görürdü.
 */

/**
 * Sentetik `Hesap` → sınırdan geçebilen `HesapKaydi`.
 *
 * Örnek veri `bigint` taşıyor ve bigint RSC sınırından geçmiyor; gerçek kayıtla
 * aynı kapıdan girmesi için metne çevriliyor. Böylece `HesapIcerik` tek bir
 * prop şekli görüyor, "örnek mi gerçek mi" dalı bileşene sızmıyor.
 */
const ornekKayit = (h: (typeof hesaplar)[number]): HesapKaydi => ({
  id: h.id,
  ad: h.ad,
  tip: h.tip,
  grup: h.grup,
  /* Örnek veride kurum görünen ADIYLA yazılı ("Garanti BBVA"), anahtarla değil.
     `kayittanHesap` çözemediği anahtarı olduğu gibi bırakıyor (`bankaAdi`),
     yani metin yine doğru görünüyor. */
  kurumAnahtari: h.kurum,
  paraBirimi: h.paraBirimi,
  bakiyeKurus: h.bakiye.toString(),
  farkKurus: h.fark.toString(),
  sonSnapshot: h.sonSnapshot,
  netDegereDahil: h.netDegereDahil,
  seri: h.seri,
});

/** Gerçek kayıtlarda ara; bulunamazsa kapı açıksa örnek veriye düş. */
async function kaydiBul(id: string): Promise<HesapKaydi | undefined> {
  const gercekler = await hesaplariGetir();
  const gercek = gercekler.find((h) => h.id === id);
  if (gercek) return gercek;

  const profil = await oturumProfili();
  if (!ornekVeriGorunur(profil?.rol, gercekler.length > 0)) return undefined;

  const ornek = hesaplar.find((h) => h.id === id);
  return ornek ? ornekKayit(ornek) : undefined;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  /* Başlık da kapının arkasında: 404 sayfasının sekme başlığından hesap adı
     sızmasın. */
  const kayit = await kaydiBul(id);
  return { title: kayit ? kayit.ad : "Hesap" };
}

export default async function HesapSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kayit = await kaydiBul(id);
  if (!kayit) notFound();

  return <HesapIcerik kayit={kayit} />;
}
