"use server";

import { revalidatePath } from "next/cache";
import {
  hesapNoktalari,
  kurusaCevir,
  noktalariYaz,
  snapshotSatiri,
} from "@/features/hesaplar/bakiye-yazimi";
import { hareketiIsle, islemEtkisi } from "@/lib/bakiye-defteri";
import { bugunIso } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { kategoriler } from "@/lib/ornek-veri";
import { supabaseSunucu } from "@/lib/supabase/server";
import { EN_UZUN_NOT, type IslemGirdisi, type IslemSonucu } from "./tipler";

/**
 * Writes and deletes income and expenses. Two tables are involved: `islemler` for the event and
 * `bakiye_snapshotlari` for the balance from that day on.
 */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

/** Validates an amount in kuruş. */
function kurusCoz(metin: string): bigint | null {
  if (!/^\d{1,13}$/.test(metin)) return null;
  const deger = BigInt(metin);
  return deger > 0n ? deger : null;
}

const TARIH_KALIBI = /^\d{4}-\d{2}-\d{2}$/;

/** Valid repeat days: 1-31 or `"son"`. Mirrors the check constraint in the schema. */
const TEKRAR_GUNU_KALIBI = /^([1-9]|[12][0-9]|3[01]|son)$/;

export async function islemKaydet(girdi: IslemGirdisi): Promise<IslemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const kurus = kurusCoz(girdi.kurusMetni);
  if (kurus === null) return { hata: "Girdiğin tutar geçerli değil." };

  if (!TARIH_KALIBI.test(girdi.tarih)) return { hata: "Tarih geçerli değil." };

  if (girdi.tarih > bugunIso()) {
    return { hata: "İleri tarihli kayıt girilemez. Bugünü ya da geçmiş bir günü seç." };
  }

  const kategori = kategoriler.find((k) => k.id === girdi.kategoriId);
  if (!kategori) return { hata: "Seçtiğin kategori tanınmıyor. Sayfayı yenile." };
  if (kategori.tip !== girdi.tip) return { hata: "Kategori bu işlem tipine ait değil." };

  if (girdi.tip === "gider" && girdi.odemeYontemi === undefined) {
    return { hata: "Nasıl ödediğini seç." };
  }
  if (girdi.tip === "gelir" && girdi.odemeYontemi !== undefined) {
    return { hata: "Gelirde ödeme yöntemi olmaz." };
  }

  if (girdi.tekrarGunu !== undefined && !TEKRAR_GUNU_KALIBI.test(girdi.tekrarGunu)) {
    return { hata: "Tekrar günü 1–31 arası bir gün ya da ayın son günü olmalı." };
  }

  const not = girdi.not?.trim();
  if (not !== undefined && not.length > EN_UZUN_NOT) {
    return { hata: `Açıklama en fazla ${EN_UZUN_NOT} karakter olabilir.` };
  }

  const supabase = await supabaseSunucu();

  const { data: hesap, error: hesapHatasi } = await supabase
    .from("hesaplar")
    .select("id, tip, grup, para_birimi, acilis_bakiyesi")
    .eq("id", girdi.hesapId)
    .single();

  if (hesapHatasi || !hesap) return { hata: "Seçtiğin hesap bulunamadı. Sayfayı yenile." };

  if (girdi.tip === "gelir" && hesap.grup !== "cuzdan") {
    return { hata: "Gelir yalnızca hesaba yazılabilir." };
  }
  if (
    girdi.tip === "gider" &&
    girdi.odemeYontemi === "kredi_karti" &&
    hesap.tip !== "kredi_karti"
  ) {
    return { hata: "Kart harcaması yalnızca kredi kartına yazılabilir." };
  }
  if (girdi.tip === "gider" && girdi.odemeYontemi === "nakit" && hesap.grup !== "cuzdan") {
    return { hata: "Nakit gider yalnızca hesaptan düşülebilir." };
  }

  if (hesap.para_birimi !== "TRY") {
    return { hata: "Gelir ve gider yalnızca ₺ hesaplara yazılabilir." };
  }

  const okuma = await hesapNoktalari(supabase, girdi.hesapId);
  if ("hata" in okuma) return { hata: "Hesabın bakiye geçmişi okunamadı. Tekrar dene." };

  const { data: yeni, error: islemHatasi } = await supabase
    .from("islemler")
    .insert({
      user_id: profil.id,
      hesap_id: girdi.hesapId,
      tip: girdi.tip,
      kategori: kategori.id,
      tarih: girdi.tarih,
      tutar: Number(kurus),
      odeme_yontemi: girdi.odemeYontemi ?? null,
      tekrar_gunu: girdi.tekrarGunu ?? null,
      not_metni: not === undefined || not === "" ? null : not,
    })
    .select("id")
    .single();

  if (islemHatasi || !yeni) {
    console.error("[islemler] insert:", islemHatasi?.code, islemHatasi?.message);

    if (islemHatasi?.code === "42P01" || islemHatasi?.code === "PGRST205") {
      return {
        hata: "Veritabanında `islemler` tablosu yok. supabase/migrations/20260820120000_islemler.sql dosyasını Supabase SQL Editor'de çalıştır.",
      };
    }

    return { hata: `İşlem kaydedilemedi: ${islemHatasi?.message ?? "bilinmeyen hata"}` };
  }

  const satirlar = hareketiIsle(
    okuma.noktalar,
    kurusaCevir(hesap.acilis_bakiyesi),
    girdi.tarih,
    islemEtkisi(girdi.tip, kurus),
  ).map((n) => snapshotSatiri(profil.id, girdi.hesapId, n));

  const yazmaHatasi = await noktalariYaz(supabase, satirlar);
  if (yazmaHatasi) {
    console.error("[islemler] bakiye:", yazmaHatasi.hata);

    const { error: geriAlmaHatasi } = await supabase.from("islemler").delete().eq("id", yeni.id);
    if (geriAlmaHatasi) {
      return {
        hata: "İşlem kaydedildi ama bakiye güncellenemedi. Hesabın sayfasından bu kaydı silip yeniden gir.",
      };
    }
    return { hata: "Bakiye güncellenemediği için kayıt yapılmadı. Tekrar dene." };
  }

  revalidatePath("/", "layout");
  return {};
}

/** Deletes a transaction and reverts its effect on the balance series. */
export async function islemSil(islemId: string): Promise<IslemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  const { data: islem } = await supabase
    .from("islemler")
    .select("id, hesap_id, tip, tutar, tarih")
    .eq("id", islemId)
    .maybeSingle();

  if (!islem) return { hata: "İşlem bulunamadı. Sayfayı yenile." };

  const { data: hesap } = await supabase
    .from("hesaplar")
    .select("id, acilis_bakiyesi")
    .eq("id", islem.hesap_id)
    .maybeSingle();

  if (!hesap) return { hata: "İşlemin hesabı bulunamadı. Sayfayı yenile." };

  const okuma = await hesapNoktalari(supabase, islem.hesap_id);
  if ("hata" in okuma) return { hata: "Hesabın bakiye geçmişi okunamadı. Tekrar dene." };

  const yeniNoktalar = hareketiIsle(
    okuma.noktalar,
    kurusaCevir(hesap.acilis_bakiyesi),
    islem.tarih,
    -islemEtkisi(islem.tip, kurusaCevir(islem.tutar)),
  );

  const yazmaHatasi = await noktalariYaz(
    supabase,
    yeniNoktalar.map((n) => snapshotSatiri(profil.id, islem.hesap_id, n)),
  );
  if (yazmaHatasi) return { hata: "Bakiye güncellenemediği için silinmedi. Tekrar dene." };

  const { data: silinen, error: silmeHatasi } = await supabase
    .from("islemler")
    .delete()
    .eq("id", islem.id)
    .select("id");

  if (silmeHatasi || !silinen || silinen.length === 0) {
    const eskiler = new Map(okuma.noktalar.map((n) => [n.tarih, n.kurus]));
    await noktalariYaz(
      supabase,
      yeniNoktalar.flatMap((n) => {
        const eski = eskiler.get(n.tarih);
        return eski === undefined
          ? []
          : [snapshotSatiri(profil.id, islem.hesap_id, { tarih: n.tarih, kurus: eski })];
      }),
    );
    const yeniGunler = yeniNoktalar.filter((n) => !eskiler.has(n.tarih)).map((n) => n.tarih);
    if (yeniGunler.length > 0) {
      await supabase
        .from("bakiye_snapshotlari")
        .delete()
        .eq("hesap_id", islem.hesap_id)
        .in("tarih", yeniGunler);
    }
    return { hata: "İşlem silinemedi. Tekrar dene." };
  }

  revalidatePath("/", "layout");
  return {};
}
