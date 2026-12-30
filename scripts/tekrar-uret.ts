/**
 * Recurring income and expenses: writes the months that are due.
 *
 * npm run tekrar:uret                            all users (cron)
 * npm run tekrar:uret -- --kullanici=<username>  one user
 * npm run tekrar:uret -- --kuru                  dry run
 */

import { type BakiyeNoktasi, hareketiIsle, islemEtkisi } from "../src/lib/bakiye-defteri";
import { bugunIso } from "../src/lib/bicimle";
import { basariBildir, gizli, hataBildir, ozetBasligi, uyariBildir } from "./_lib/rapor";
import { supabaseAdmin } from "./_lib/supabase-admin";

const SON_GUN = "son";

/** Safety limit for the number of months written per rule in one run. */
const EN_COK_AY = 24;

const SAYFA = 1000;

type Istemci = ReturnType<typeof supabaseAdmin>;

const kurus = (d: number | string | null): bigint =>
  d === null ? 0n : BigInt(Math.round(Number(d)));

function liraMetni(k: bigint): string {
  const eksi = k < 0n;
  const m = eksi ? -k : k;
  return `${eksi ? "-" : ""}${m / 100n}.${(m % 100n).toString().padStart(2, "0")}`;
}

/** Next month's date for a rule. Short months use their last day. */
function sonrakiTarih(iso: string, gun: string): string {
  const [y = 0, a = 1] = iso.split("-").map(Number);
  const yil = a === 12 ? y + 1 : y;
  const ay = a === 12 ? 1 : a + 1;
  const ayinSonu = new Date(Date.UTC(yil, ay, 0)).getUTCDate();
  const g = gun === SON_GUN ? ayinSonu : Math.min(Number(gun), ayinSonu);
  return `${yil}-${String(ay).padStart(2, "0")}-${String(g).padStart(2, "0")}`;
}

function arguman(ad: string): string | undefined {
  const onek = `--${ad}=`;
  return process.argv.find((a) => a.startsWith(onek))?.slice(onek.length);
}

interface Kural {
  id: string;
  user_id: string;
  hesap_id: string;
  tip: "gelir" | "gider";
  kategori: string;
  tarih: string;
  tutar: number | string;
  odeme_yontemi: string | null;
  tekrar_gunu: string;
  not_metni: string | null;
}

/** All balance points of the account, read page by page. */
async function noktalariOku(sb: Istemci, hesapId: string): Promise<BakiyeNoktasi[] | null> {
  const noktalar: BakiyeNoktasi[] = [];
  for (let bas = 0; ; bas += SAYFA) {
    const { data, error } = await sb
      .from("bakiye_snapshotlari")
      .select("tarih, tl_karsiligi")
      .eq("hesap_id", hesapId)
      .order("tarih")
      .range(bas, bas + SAYFA - 1);
    if (error) return null;
    noktalar.push(...(data ?? []).map((n) => ({ tarih: n.tarih, kurus: kurus(n.tl_karsiligi) })));
    if ((data ?? []).length < SAYFA) return noktalar;
  }
}

async function main() {
  const sb = supabaseAdmin();
  const kuru = process.argv.includes("--kuru");
  const kullaniciAdi = arguman("kullanici");
  const bugun = bugunIso();

  let kullaniciId: string | undefined;
  if (kullaniciAdi) {
    const { data } = await sb
      .from("profiller")
      .select("id")
      .eq("kullanici_adi", kullaniciAdi)
      .maybeSingle();
    if (!data) {
      hataBildir(`Kullanıcı bulunamadı: ${kullaniciAdi}`);
      process.exit(1);
    }
    kullaniciId = data.id;
  }

  ozetBasligi(`Tekrarlayan işlemler · ${bugun}${kuru ? " (kuru)" : ""}`);

  const kurallar: Kural[] = [];
  for (let bas = 0; ; bas += SAYFA) {
    let sorgu = sb
      .from("islemler")
      .select(
        "id, user_id, hesap_id, tip, kategori, tarih, tutar, odeme_yontemi, tekrar_gunu, not_metni",
      )
      .not("tekrar_gunu", "is", null)
      .order("id")
      .range(bas, bas + SAYFA - 1);
    if (kullaniciId) sorgu = sorgu.eq("user_id", kullaniciId);
    const { data, error } = await sorgu;
    if (error) {
      hataBildir(`Kurallar okunamadı: ${error.message}`);
      process.exit(1);
    }
    kurallar.push(...((data ?? []) as Kural[]));
    if ((data ?? []).length < SAYFA) break;
  }

  let yazilan = 0;
  let hata = 0;

  for (const ilk of kurallar) {
    const { data: hesap } = await sb
      .from("hesaplar")
      .select("id, ad, aktif, para_birimi, acilis_bakiyesi")
      .eq("id", ilk.hesap_id)
      .eq("user_id", ilk.user_id)
      .maybeSingle();
    if (!hesap?.aktif || hesap.para_birimi !== "TRY") continue;

    let kural = ilk;
    for (let i = 0; i < EN_COK_AY; i++) {
      const tarih = sonrakiTarih(kural.tarih, kural.tekrar_gunu);
      if (tarih > bugun) break;

      if (kuru) {
        console.log(
          `• ${hesap.ad} · ${kural.kategori} · ${tarih} · ${liraMetni(kurus(kural.tutar))} ₺`,
        );
        yazilan += 1;
        kural = { ...kural, tarih };
        continue;
      }

      /* 1) Take the rule off the old row, only if it is still there. No returned row means
         another run has already moved it. */
      const { data: birakilan } = await sb
        .from("islemler")
        .update({ tekrar_gunu: null })
        .eq("id", kural.id)
        .not("tekrar_gunu", "is", null)
        .select("id");
      if (!birakilan || birakilan.length === 0) break;

      /* 2-3) The new row takes over the rule and the balance is updated with the same logic as
         `islemKaydet`. Any error is rolled back. */
      let yeniId: string | null = null;
      try {
        const { data: yeni, error: eklemeHatasi } = await sb
          .from("islemler")
          .insert({
            user_id: kural.user_id,
            hesap_id: kural.hesap_id,
            tip: kural.tip,
            kategori: kural.kategori,
            tarih,
            tutar: kural.tutar,
            odeme_yontemi: kural.odeme_yontemi,
            tekrar_gunu: kural.tekrar_gunu,
            not_metni: kural.not_metni,
          })
          .select("id")
          .single();
        if (eklemeHatasi || !yeni) {
          throw new Error(`işlem yazılamadı — ${eklemeHatasi?.message ?? "?"}`);
        }
        yeniId = yeni.id;

        const noktalar = await noktalariOku(sb, kural.hesap_id);
        if (noktalar === null) throw new Error("bakiye geçmişi okunamadı");
        const { error: yazmaHatasi } = await sb.from("bakiye_snapshotlari").upsert(
          hareketiIsle(
            noktalar,
            kurus(hesap.acilis_bakiyesi),
            tarih,
            islemEtkisi(kural.tip, kurus(kural.tutar)),
          ).map((n) => ({
            user_id: kural.user_id,
            hesap_id: kural.hesap_id,
            tarih: n.tarih,
            miktar: liraMetni(n.kurus),
            birim: "TRY",
            tl_karsiligi: Number(n.kurus),
          })),
          { onConflict: "hesap_id,tarih" },
        );
        if (yazmaHatasi) throw new Error(`bakiye yazılamadı — ${yazmaHatasi.message}`);
      } catch (e: unknown) {
        const oncekiKural = kural;
        const silinecek = yeniId;
        /* The rollback can fail too; both steps are attempted and the error is still reported. */
        await Promise.allSettled([
          silinecek === null ? Promise.resolve() : sb.from("islemler").delete().eq("id", silinecek),
          sb
            .from("islemler")
            .update({ tekrar_gunu: oncekiKural.tekrar_gunu })
            .eq("id", oncekiKural.id),
        ]);
        hataBildir(
          `${gizli(`${hesap.ad} · ${tarih}`, "Tekrar")}: ${e instanceof Error ? e.message : String(e)}`,
        );
        hata += 1;
        break;
      }

      /* Set when the `try` block succeeds; needed for type narrowing. */
      if (yeniId === null) break;
      yazilan += 1;
      kural = { ...kural, id: yeniId, tarih };
    }

    if (kural.tarih !== ilk.tarih && !kuru) {
      basariBildir(
        gizli(`${hesap.ad} · ${ilk.kategori}: ${ilk.tarih} → ${kural.tarih}`, "Tekrar yazıldı."),
      );
    }
  }

  if (yazilan === 0 && hata === 0) basariBildir("Vadesi gelen tekrar yok.");
  if (hata > 0) {
    uyariBildir(`${hata} kural yazılamadı; yarın yeniden denenecek.`);
    process.exit(1);
  }
}

main().catch((e: unknown) => {
  hataBildir(`Tekrar üretimi durdu: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
