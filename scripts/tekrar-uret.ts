/**
 * Tekrarlayan gelir/gider — vadesi gelen ayları yazar.
 *
 *     npm run tekrar:uret                          # tüm kullanıcılar (cron)
 *     npm run tekrar:uret -- --kullanici=ad        # tek kullanıcı
 *     npm run tekrar:uret -- --kullanici=ad --kuru # yazmadan listeler
 *
 * 🔴 NEDEN VAR (29 Eyl 2026). Gelir/gider formundaki "Her ay tekrarla" anahtarı
 * "Her ayın 5'inde otomatik kaydedilir" diyordu; `islemler.tekrar_gunu`
 * yazılıyordu ama onu okuyan TEK satır kod yoktu. Kira bir kez girildi,
 * sonraki aylar hiç yazılmadı ve bunu söyleyen de olmadı.
 *
 * 🔴 KURAL EN SON KAYITTA YAŞIYOR. Tekrarlayan her işlemin yalnızca en yeni
 * örneği `tekrar_gunu` taşıyor. Bir sonraki ay yazılırken kural yeni satıra
 * TAŞINIYOR: eski satırın `tekrar_gunu`su boşaltılıyor, yenisine yazılıyor.
 * Şema değişikliği gerektirmeden iki şey kazanılıyor:
 *
 *   - Betik kaç kez çalışırsa çalışsın bir ay iki kez yazılmıyor — kuralı
 *     taşıyan satırın tarihi "en son hangi ay yazıldı"yı zaten söylüyor.
 *   - Kullanıcı en son örneği silerse tekrar da duruyor; hesap sayfasındaki
 *     silme onayı bunu söylüyor.
 *
 * Sonraki örnek DAİMA bir sonraki ayda: 28 Eyl'de girilen "her ayın 5'i"
 * kira 5 Eki'de yazılır, 5 Eyl'e geri gidilmez — girilen kayıt bu ayın
 * örneği sayılıyor.
 *
 * Bakiye kuralı uygulamayla AYNI modülden geliyor (`src/lib/bakiye-defteri.ts`);
 * iki ayrı kopya ayrışırsa cron'un yazdığı kira bakiyeye başka türlü işlenirdi.
 *
 * ⚠️ `service_role` RLS'i atlar: her sorgu `user_id` ve `hesap_id` ile ayrıca
 * süzülüyor. Arşivlenmiş ya da ₺ dışı hesabın kuralı bekletiliyor.
 */

import { type BakiyeNoktasi, hareketiIsle, islemEtkisi } from "../src/lib/bakiye-defteri";
import { bugunIso } from "../src/lib/bicimle";
import { basariBildir, gizli, hataBildir, ozetBasligi, uyariBildir } from "./_lib/rapor";
import { supabaseAdmin } from "./_lib/supabase-admin";

const SON_GUN = "son";

/** Bir kuraldan tek çalışmada en fazla bu kadar ay yazılır — bozuk veriye karşı sigorta. */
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

/** `"2026-09-05"` + kural → bir sonraki ayın örneği. Kısa ayda ayın son günü. */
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

/** Hesabın bütün noktaları — 1000 satır tavanını sayfalayarak. */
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

      /* 1) Kural eski satırdan KALKIYOR — `tekrar_gunu` hâlâ doluysa. Satır
         dönmezse başka bir çalışma onu çoktan taşımış demektir: dur. */
      const { data: birakilan } = await sb
        .from("islemler")
        .update({ tekrar_gunu: null })
        .eq("id", kural.id)
        .not("tekrar_gunu", "is", null)
        .select("id");
      if (!birakilan || birakilan.length === 0) break;

      /* 2–3) Yeni ayın satırı kuralı devralıyor, bakiye uygulamadaki
         `islemKaydet` ile aynı kuralla işleniyor.
         🔴 TELAFİ HER HATADA. Supabase çoğu hatayı `{ error }` olarak döndürüyor
         ama ağ düzeyindeki kopmada promise FIRLATIYOR; yalnızca `error`a
         bakılsaydı kural eski satırdan kalkmış, yenisi yazılmamış olarak kalır
         ve kira bir daha hiç yazılmazdı — tam da bu betiğin kapattığı hata.
         Her yol aynı telafiden geçiyor: yazılan örnek siliniyor, kural eski
         yerine dönüyor, yarın yeniden deneniyor. */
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
        /* Telafinin kendisi de düşebilir; ikisi de denenir, hata raporu kaybolmaz. */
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

      /* `try` başarıyla bittiyse `yeniId` dolu; tip daraltması için. */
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
