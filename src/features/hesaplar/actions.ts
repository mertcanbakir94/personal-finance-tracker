"use server";

import { revalidatePath } from "next/cache";
import { bankaAnahtariGecerli } from "@/config/bankalar";
import { acilisBeyani, bakiyeyiSabitle, ilkBeyanMi } from "@/lib/bakiye-defteri";
import { bugunIso } from "@/lib/bicimle";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";
import { hesapNoktalari, kurusaCevir, noktalariYaz, snapshotSatiri } from "./bakiye-yazimi";
import {
  asgariOran,
  type BakiyeGirdisi,
  EN_UZUN_AD,
  EN_UZUN_NOT,
  type EylemSonucu,
  type HesapGirdisi,
  type KartGirdisi,
} from "./tipler";

/**
 * Account writes: bank accounts, credit cards and balance updates. Uses the user's own session,
 * so RLS applies.
 */

const YETKISIZ = "Oturumun düşmüş görünüyor. Tekrar giriş yap.";

/** Revalidates the whole tree, because an account affects several pages. */
const tazele = () => revalidatePath("/", "layout");

/** Validates an amount in kuruş. Rejects negative values and overflow. */
function kurusCoz(metin: string): bigint | null {
  if (!/^\d{1,13}$/.test(metin)) return null;
  return BigInt(metin);
}

/** `"2029-11"` → last day of the month (`"2029-11-30"`), because a card is valid until then. */
function ayinSonGunu(ayMetni: string): string | null {
  if (!/^\d{4}-\d{2}$/.test(ayMetni)) return null;

  const [yil = 0, ay = 0] = ayMetni.split("-").map(Number);
  if (ay < 1 || ay > 12) return null;

  return new Date(Date.UTC(yil, ay, 0)).toISOString().slice(0, 10);
}

function metinleriDenetle(
  ad: string,
  not: string,
): { ad: string; not: string | null } | { hata: string } {
  const temizAd = ad.trim();
  if (temizAd === "") return { hata: "Bir ad gir." };
  if (temizAd.length > EN_UZUN_AD) return { hata: `Ad en fazla ${EN_UZUN_AD} karakter olabilir.` };

  const temizNot = not.trim();
  if (temizNot.length > EN_UZUN_NOT) {
    return { hata: `Açıklama en fazla ${EN_UZUN_NOT} karakter olabilir.` };
  }

  return { ad: temizAd, not: temizNot === "" ? null : temizNot };
}

/**
 * Creates an account and its first balance snapshot. The account is rolled back if the snapshot
 * fails.
 */
export async function hesapOlustur(girdi: HesapGirdisi): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!bankaAnahtariGecerli(girdi.kurumAnahtari)) return { hata: "Bankayı seç." };

  const metinler = metinleriDenetle(girdi.ad, girdi.not);
  if ("hata" in metinler) return metinler;

  const nakit = kurusCoz(girdi.nakitKurus);
  if (nakit === null) return { hata: "Girdiğin tutar geçerli değil." };

  const supabase = await supabaseSunucu();
  const bugun = bugunIso();

  const { data: hesap, error } = await supabase
    .from("hesaplar")
    .insert({
      user_id: profil.id,
      ad: metinler.ad,
      tip: "vadesiz",
      kurum_anahtari: girdi.kurumAnahtari,
      not_metni: metinler.not,
      para_birimi: "TRY",
      acilis_bakiyesi: Number(nakit),
      acilis_tarihi: bugun,
      net_degere_dahil: true,
      fiziksel_mi: false,
    })
    .select("id")
    .single();

  if (error || !hesap) return { hata: "Hesap kaydedilemedi. Tekrar dene." };

  const { error: snapshotHatasi } = await supabase
    .from("bakiye_snapshotlari")
    .insert(snapshotSatiri(profil.id, hesap.id, { tarih: bugun, kurus: nakit }));

  if (snapshotHatasi) {
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Hesaptaki nakit kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

/** Writes a new snapshot dated today for every changed account. */
export async function bakiyeGuncelle(girdiler: readonly BakiyeGirdisi[]): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (girdiler.length === 0) return { hata: "Güncellenecek bir bakiye girmedin." };

  const cozulmus = girdiler.map((g) => ({ hesapId: g.hesapId, kurus: kurusCoz(g.kurusMetni) }));
  if (cozulmus.some((c) => c.kurus === null)) {
    return { hata: "Girdiğin tutarlardan biri geçerli değil." };
  }

  const supabase = await supabaseSunucu();

  const { data: sahipOlunanlar, error: sahiplikHatasi } = await supabase
    .from("hesaplar")
    .select("id, tip, grup, para_birimi, acilis_bakiyesi, acilis_tarihi")
    .in(
      "id",
      cozulmus.map((c) => c.hesapId),
    );

  if (sahiplikHatasi) return { hata: "Hesaplar okunamadı. Tekrar dene." };

  const hesapHaritasi = new Map((sahipOlunanlar ?? []).map((h) => [h.id, h]));
  if (hesapHaritasi.size !== cozulmus.length) {
    return { hata: "Güncellenemeyen bir hesap var. Sayfayı yenile." };
  }

  for (const h of hesapHaritasi.values()) {
    if (h.tip === "hisse" || h.tip === "yatirim_fonu") {
      return {
        hata: `${h.tip === "hisse" ? "Hisse" : "Fon"} hesabının değeri pozisyonlardan gelir; bakiyesi elle girilmez.`,
      };
    }
    if (h.para_birimi !== "TRY")
      return { hata: "Yalnızca ₺ hesapların bakiyesi buradan güncellenir." };
  }

  const bugun = bugunIso();

  const satirlar: ReturnType<typeof snapshotSatiri>[] = [];
  const acilislar: { hesapId: string; eski: bigint; yeni: bigint }[] = [];
  for (const c of cozulmus) {
    const hesap = hesapHaritasi.get(c.hesapId);
    if (!hesap || c.kurus === null) continue;

    const okuma = await hesapNoktalari(supabase, c.hesapId);
    if ("hata" in okuma) return { hata: "Bakiye geçmişi okunamadı. Tekrar dene." };

    const beyan = hesap.grup === "gider" ? -c.kurus : c.kurus;
    const acilis = kurusaCevir(hesap.acilis_bakiyesi);

    if (
      hesap.tip === "kredi_karti" &&
      ilkBeyanMi(okuma.noktalar, acilis, hesap.acilis_tarihi, bugun, false)
    ) {
      const islemVar = await islemVarMi(supabase, c.hesapId);
      if (islemVar === null) return { hata: "Kartın işlemleri okunamadı. Tekrar dene." };
      if (!islemVar) {
        acilislar.push({ hesapId: c.hesapId, eski: acilis, yeni: beyan });
        satirlar.push(
          ...acilisBeyani(okuma.noktalar, bugun, beyan).map((n) =>
            snapshotSatiri(profil.id, c.hesapId, n),
          ),
        );
        continue;
      }
    }

    satirlar.push(
      ...bakiyeyiSabitle(okuma.noktalar, acilis, bugun, beyan).map((n) =>
        snapshotSatiri(profil.id, c.hesapId, n),
      ),
    );
  }

  const acilisYaz = (deger: (a: (typeof acilislar)[number]) => bigint) =>
    Promise.allSettled(
      acilislar.map(async (a) => {
        const { data, error } = await supabase
          .from("hesaplar")
          .update({ acilis_bakiyesi: Number(deger(a)) })
          .eq("id", a.hesapId)
          .select("id");
        if (error || !data || data.length === 0) {
          throw new Error(error?.message ?? "satır güncellenmedi");
        }
      }),
    );

  const acilislariGeriAl = async () => {
    const sonuc = await acilisYaz((a) => a.eski);
    const dusenler = acilislar.filter((_, i) => sonuc[i]?.status === "rejected");
    if (dusenler.length > 0) {
      console.error("[hesaplar] açılış geri alınamadı:", dusenler.map((a) => a.hesapId).join(", "));
    }
  };

  const acilisSonucu = await acilisYaz((a) => a.yeni);
  if (acilisSonucu.some((s) => s.status === "rejected")) {
    await acilislariGeriAl();
    return { hata: "Bakiyeler kaydedilemedi. Tekrar dene." };
  }

  const hata = await noktalariYaz(supabase, satirlar);
  if (hata) {
    await acilislariGeriAl();
    return { hata: "Bakiyeler kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

async function islemVarMi(
  db: Awaited<ReturnType<typeof supabaseSunucu>>,
  hesapId: string,
): Promise<boolean | null> {
  const { count, error } = await db
    .from("islemler")
    .select("id", { count: "exact", head: true })
    .eq("hesap_id", hesapId);
  return error ? null : (count ?? 0) > 0;
}

/** Creates a credit card: account, card details and an opening snapshot. */
export async function krediKartiOlustur(girdi: KartGirdisi): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  if (!bankaAnahtariGecerli(girdi.kurumAnahtari)) return { hata: "Bankayı seç." };

  const metinler = metinleriDenetle(girdi.ad, girdi.not);
  if ("hata" in metinler) return metinler;

  const limit = kurusCoz(girdi.limitKurus);
  if (limit === null || limit === 0n) return { hata: "Kart limitini gir." };

  const gunGecerli = (g: number) => Number.isInteger(g) && g >= 1 && g <= 31;
  if (!gunGecerli(girdi.kesimGunu) || !gunGecerli(girdi.sonOdemeGunu)) {
    return { hata: "Kesim ve son ödeme günü 1–31 arasında olmalı." };
  }

  const supabase = await supabaseSunucu();
  const bugun = bugunIso();

  const { data: hesap, error } = await supabase
    .from("hesaplar")
    .insert({
      user_id: profil.id,
      ad: metinler.ad,
      tip: "kredi_karti",
      kurum_anahtari: girdi.kurumAnahtari,
      not_metni: metinler.not,
      para_birimi: "TRY",
      acilis_bakiyesi: 0,
      acilis_tarihi: bugun,
      net_degere_dahil: true,
      negatif_bakiye_izinli: true,
    })
    .select("id")
    .single();

  if (error || !hesap) return { hata: "Kart kaydedilemedi. Tekrar dene." };

  const { error: detayHatasi } = await supabase.from("kredi_karti_detay").insert({
    hesap_id: hesap.id,
    kesim_gunu: girdi.kesimGunu,
    son_odeme_gunu: girdi.sonOdemeGunu,
    limit_kurus: Number(limit),
    asgari_oran: asgariOran(limit),
    son_kullanma: ayinSonGunu(girdi.sonKullanma),
  });

  if (detayHatasi) {
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Kart bilgileri kaydedilemedi. Tekrar dene." };
  }

  const { error: snapshotHatasi } = await supabase
    .from("bakiye_snapshotlari")
    .insert(snapshotSatiri(profil.id, hesap.id, { tarih: bugun, kurus: 0n }));

  if (snapshotHatasi) {
    await supabase.from("hesaplar").delete().eq("id", hesap.id);
    return { hata: "Kart kaydedilemedi. Tekrar dene." };
  }

  tazele();
  return {};
}

/** Archives or restores an account (`hesaplar.aktif`). Accounts are never deleted here. */
export async function hesapArsivle(hesapId: string, arsiv: boolean): Promise<EylemSonucu> {
  const profil = await oturumProfili();
  if (!profil) return { hata: YETKISIZ };

  const supabase = await supabaseSunucu();

  const { data, error } = await supabase
    .from("hesaplar")
    .update({ aktif: !arsiv })
    .eq("id", hesapId)
    .select("id");

  if (error) return { hata: "Hesap güncellenemedi. Tekrar dene." };
  if (data === null || data.length === 0) return { hata: "Hesap bulunamadı. Sayfayı yenile." };

  tazele();
  return {};
}
