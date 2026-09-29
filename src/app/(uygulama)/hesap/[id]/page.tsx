import { notFound } from "next/navigation";
import { cache } from "react";
import { hesapDetayiGetir, hesapVarMi } from "@/features/hesaplar/sorgular";
import type { HesapDetayi } from "@/features/hesaplar/tipler";
import { hesapSnapshotlari } from "@/lib/hesap-serisi";
import { oturumProfili } from "@/lib/kimlik";
import { hesaplar } from "@/lib/ornek-veri";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";
import { HesapIcerik } from "./hesap-icerik";

/**
 * `/hesap/[id]` — hesap detayı: bakiye serisi, bakiye geçmişi ve işlemler
 * (site-haritasi §1).
 *
 * 🔴 Bilinmeyen id **404**, boş bir detay ekranı değil (§8). Arşivlenmiş ya da
 * silinmiş bir hesabın linkine tıklayan kullanıcıya sıfır bakiyeli bir ekran
 * göstermek, verisini kaybettiğini düşündürür.
 *
 * 🔴 ÖNCE GERÇEK, SONRA ÖRNEK. Örnek veriye ancak kapı açıksa düşülüyor ve o
 * kapı gerçek hesap varken zaten kapalı (`lib/ornek-veri-kapisi.ts`) — iki
 * küme hiçbir zaman aynı anda görünmüyor. Örnek veri kapalıyken sentetik
 * id'ler **404**.
 *
 * 🔴 GERÇEK HESAPTA NOKTALAR GERÇEK (29 Eyl 2026). `lib/hesap-serisi.ts`
 * yalnızca örnek veride kullanılıyor: o dosya aylık tarih uyduruyor ve
 * değerleri ölçekliyor; gerçek kayda uygulandığında 25 Eyl'deki bir harcama
 * "29 Ağu" diye görünüyordu (`features/hesaplar/sorgular.ts ›
 * hesapDetayiGetir`).
 */

/** Örnek `Hesap` → `HesapDetayi`. Sentetik seri tek kapıdan giriyor. */
function ornekDetay(h: (typeof hesaplar)[number]): HesapDetayi {
  const noktalar = hesapSnapshotlari(h);
  return {
    kayit: {
      id: h.id,
      ad: h.ad,
      tip: h.tip,
      grup: h.grup,
      /* Örnek veride kurum görünen ADIYLA yazılı; `kayittanHesap` çözemediği
         anahtarı olduğu gibi bırakıyor, metin yine doğru görünüyor. */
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

/**
 * Gerçek kayıtlarda ara; bulunamazsa kapı açıksa örnek veriye düş.
 *
 * `cache`: `generateMetadata` ile sayfa aynı istekte ikisi de çağırıyor; sarmalayıcı
 * olmadan hesap listesi, bakiye geçmişi ve işlemler iki kez okunuyordu.
 */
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
  /* Başlık da kapının arkasında: 404 sayfasının sekme başlığından hesap adı
     sızmasın. */
  const detay = await detayiBul(id);
  return { title: detay ? detay.kayit.ad : "Hesap" };
}

export default async function HesapSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detay = await detayiBul(id);
  if (!detay) notFound();

  return <HesapIcerik detay={detay} />;
}
