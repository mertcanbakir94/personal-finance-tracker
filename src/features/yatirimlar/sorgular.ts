import type { Kurus } from "@/lib/para";
import type { Lot, Pozisyon, VarlikSinifi } from "@/lib/portfoy-veri";
import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Pozisyonların OKUNMASI — yalnızca Server Component'lerden.
 *
 * 🔴 `"use server"` YOK ve olmamalı. Bu bir Server Action modülü değil;
 * yazsaydı her export istemciden çağrılabilen bir uç olurdu
 * (`features/hesaplar/sorgular.ts` ile aynı gerekçe).
 *
 * 🔴 `user_id` FİLTRESİ YOK — kapsamı `yatirim_islemleri` üzerindeki
 * `sahibi_hepsi` RLS politikası çiziyor. Aynı kuralı bir de elle yazmak ikinci
 * bir doğruluk kaynağı olurdu.
 *
 * 🔴 MALİYET YÖNTEMİ: AĞIRLIKLI ORTALAMA, FIFO değil. Şemanın kararı
 * (`20260806090000_v0_sema.sql:91`) — vergi hesabı yapılmıyor, kişisel takip
 * için ağırlıklı ortalama hem yeterli hem çok daha basit.
 */

/** `varlik_sinifi` (DB) → `VarlikSinifi` (ekran). */
const SINIF_ESLEME: Record<string, VarlikSinifi> = {
  bist_hisse: "hisse",
  tefas_fon: "fon",
  altin: "altin",
  gumus: "altin",
  doviz: "doviz",
};

/** `yatirim_islem_tipi` → lot defterinde gösterilen işlem. */
const ISLEM_ESLEME: Record<string, Lot["islem"]> = {
  alis: "alis",
  satis: "satis",
  temettu: "temettu",
};

interface HamIslem {
  id: string;
  tarih: string;
  tip: string;
  miktar_delta: number | string;
  nakit_delta: number;
  birim_fiyat: number | null;
  not_metni: string | null;
  enstrumanlar: { sembol: string; ad: string; sinif: string; birim: string } | null;
  hesaplar: { ad: string } | null;
}

const kurusa = (d: number | string | null | undefined): Kurus =>
  d === null || d === undefined ? 0n : BigInt(Math.round(Number(d)));

/** Bir enstrümanın işlemlerinden pozisyon türetir. */
function pozisyonKur(
  islemler: readonly HamIslem[],
  fiyat: { kapanis: Kurus; tarih: string } | undefined,
): Pozisyon {
  const enst = islemler[0]?.enstrumanlar;

  let adet = 0;
  let maliyet = 0n;
  let temettu = 0n;

  /* Kronolojik sıra ŞART: satışta o ana kadarki ortalama maliyet düşülüyor,
     sıra bozulursa düşülen tutar yanlış olur. */
  for (const i of [...islemler].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    const delta = Number(i.miktar_delta);
    if (i.tip === "temettu") {
      temettu += kurusa(i.nakit_delta);
      continue;
    }
    if (delta > 0) {
      adet += delta;
      maliyet += kurusa(i.birim_fiyat) * BigInt(Math.round(delta));
      continue;
    }
    /* Satış: kalan maliyeti oranla azalt — BİRİM maliyet değişmez, ağırlıklı
       ortalamanın tanımı bu. */
    const satilan = Math.min(-delta, adet);
    if (adet > 0) maliyet -= (maliyet * BigInt(Math.round(satilan))) / BigInt(Math.round(adet));
    adet -= satilan;
  }

  const sonFiyat = fiyat?.kapanis ?? null;
  const deger = sonFiyat === null ? null : sonFiyat * BigInt(Math.round(adet));
  const kz = deger === null ? null : deger - maliyet;
  const sembol = enst?.sembol ?? "";

  return {
    sembol,
    ad: enst?.ad ?? sembol,
    sinif: SINIF_ESLEME[enst?.sinif ?? ""] ?? "hisse",
    adet,
    birim: enst?.birim ?? "adet",
    lotSayisi: islemler.length,
    maliyet,
    ortMaliyet: adet === 0 ? 0n : maliyet / BigInt(Math.round(adet)),
    sonFiyat,
    deger,
    kz,
    kzOran: kz === null || maliyet === 0n ? null : Number(kz) / Number(maliyet),
    temettu,
    fiyatTarihi: fiyat?.tarih ?? null,
    sonIslem: [...islemler.map((i) => i.tarih)].sort().at(-1) ?? null,
  };
}

type Db = Awaited<ReturnType<typeof supabaseSunucu>>;

/** Her sembol için `price_date <= bugün` olan EN SON kapanış (as-of sorgusu). */
async function asOfFiyatlar(
  db: Db,
  semboller: readonly string[],
  bugun: string,
): Promise<Map<string, { kapanis: Kurus; tarih: string }>> {
  const sonuc = new Map<string, { kapanis: Kurus; tarih: string }>();
  if (semboller.length === 0) return sonuc;

  const { data } = await db
    .from("fiyatlar")
    .select("sembol, price_date, kapanis")
    .in("sembol", semboller)
    .lte("price_date", bugun)
    .order("price_date", { ascending: false });

  /* Azalan sırada geldiği için bir sembolün İLK görülen satırı en tazesidir.
     Hafta sonu, tatil ve kaçırılan cron bu tek desenle çözülüyor. */
  for (const f of data ?? []) {
    if (sonuc.has(f.sembol)) continue;
    /* `fiyatlar.kapanis` TL cinsinden `numeric`; ekran kuruş bekliyor. */
    sonuc.set(f.sembol, {
      kapanis: BigInt(Math.round(Number(f.kapanis) * 100)),
      tarih: f.price_date,
    });
  }
  return sonuc;
}

export interface PortfoyVerisi {
  pozisyonlar: readonly Pozisyon[];
  lotlar: readonly Lot[];
}

export async function portfoyVerisiniGetir(): Promise<PortfoyVerisi> {
  const db = await supabaseSunucu();
  const { data } = await db
    .from("yatirim_islemleri")
    .select(
      "id, tarih, tip, miktar_delta, nakit_delta, birim_fiyat, not_metni, " +
        "enstrumanlar(sembol, ad, sinif, birim), hesaplar(ad)",
    )
    .order("tarih");

  const islemler = (data ?? []) as unknown as HamIslem[];
  if (islemler.length === 0) return { pozisyonlar: [], lotlar: [] };

  const gruplar = new Map<string, HamIslem[]>();
  for (const i of islemler) {
    const sembol = i.enstrumanlar?.sembol;
    if (!sembol) continue;
    gruplar.set(sembol, [...(gruplar.get(sembol) ?? []), i]);
  }

  const bugun = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const fiyatlar = await asOfFiyatlar(db, [...gruplar.keys()], bugun);

  const pozisyonlar = [...gruplar.entries()]
    .map(([sembol, liste]) => pozisyonKur(liste, fiyatlar.get(sembol)))
    /* Fiyatı olmayan pozisyon listenin SONUNDA — `portfoy-veri.ts`teki örnek
       sıralamayla aynı sözleşme, ekran ikisini ayırt etmiyor. */
    .sort((a, b) => {
      if (a.deger === null) return b.deger === null ? 0 : 1;
      if (b.deger === null) return -1;
      return Number(b.deger - a.deger);
    });

  const lotlar: Lot[] = islemler
    .filter((i) => ISLEM_ESLEME[i.tip] !== undefined && i.enstrumanlar !== null)
    .map((i) => {
      const temettu = i.tip === "temettu";
      return {
        id: i.id,
        sembol: i.enstrumanlar?.sembol ?? "",
        islem: ISLEM_ESLEME[i.tip] ?? "alis",
        tarih: i.tarih,
        adet: temettu ? 0 : Math.abs(Number(i.miktar_delta)),
        birimFiyat: temettu ? null : kurusa(i.birim_fiyat),
        tutar: temettu ? kurusa(i.nakit_delta) : null,
        /* Komisyon alanı formdan kaldırıldı (12 Ağu 2026); şemada duruyor ama
           bu akıştan her zaman 0 geliyor. */
        komisyon: 0n,
        kurum: i.hesaplar?.ad ?? undefined,
        not: i.not_metni ?? undefined,
      } satisfies Lot;
    });

  return { pozisyonlar, lotlar };
}
