import type { OturumProfili } from "./kimlik";

/**
 * Faz 1 örnek verisi KİME görünür — tek kural.
 *
 * 🔴 Yalnızca **yöneticiye**. `ornek-veri.ts` ve `portfoy-veri.ts` sentetik bir
 * finansal fotoğraf taşıyor (8 hesap, 5 pozisyon, 14 lot, tazelik satırları).
 * Bu veri tasarımı gözden geçirmek için var; her oturuma gösterildiğinde alt
 * kullanıcı uygulamayı açtığında **kendisine ait olmayan rakamlar** görüyor ve
 * hangisinin kendi verisi olduğunu ayırt edemiyordu.
 *
 * 🔴 Kural burada ve SAF: Supabase importu yok, böylece hem sunucu bileşenleri
 * (`oturumProfili()` sonucuyla) hem istemci bileşenleri (`kabuk.tsx ›
 * useOrnekVeri()` üzerinden) aynı satırı okuyor. İki kopya olsaydı biri
 * değişip diğeri unutulduğunda sızıntı sessiz olurdu.
 *
 * ⚠️ Bu bir yetki sınırı DEĞİL, görünüm kararı: örnek veri zaten depoda duran,
 * kimseye ait olmayan sentetik veri (AGENTS §8 — gerçek finansal veri repoya
 * girmez). Gerçek verinin sınırı RLS ve o Faz 2'de devreye giriyor.
 *
 * 🔴 İKİNCİ KOŞUL: **gerçek hesap varsa örnek veri tamamen susar** — yönetici
 * için de. Hesaplar artık Supabase'e yazılıyor (`features/hesaplar`), yani iki
 * kaynak aynı anda var olabiliyor. İkisini birlikte göstermek net serveti,
 * varlık dağılımını ve bütün toplamları uydurma bir sayıya çevirirdi:
 * kullanıcının yeni eklediği gerçek cüzdan, kimseye ait olmayan sentetik sekiz
 * hesabın içinde kaybolurdu. "Karıştır" diye bir seçenek yok; ilk gerçek hesap
 * eklendiği anda ekran tamamen gerçeğe geçiyor.
 *
 * Tek yönlü bir kapı da değil: yönetici gerçek hesapları arşivlerse örnek veri
 * geri geliyor.
 *
 * ⚠️ Faz 2: bu fonksiyon silinir. Her kullanıcı kendi tablosunu okur ve "veri
 * yok" durumu gerçekten satır olmamasından gelir — boş durumlar aynen kalır,
 * yalnızca tetikleyicileri değişir.
 */
export const ornekVeriGorunur = (
  rol: OturumProfili["rol"] | null | undefined,
  /**
   * Kullanıcının Supabase'de aktif hesabı var mı
   * (`features/hesaplar/sorgular.ts › hesapVarMi()`).
   *
   * İsteğe bağlı DEĞİL: varsayılanı olsaydı dört çağrı yerinden biri
   * güncellenmeden kalır ve kural o ekranda sessizce eski hâliyle çalışırdı.
   */
  gercekHesapVar: boolean,
): boolean => rol === "admin" && !gercekHesapVar;
