/**
 * Bakiye serisi onarımı — 29 Eyl 2026 kural değişikliğinden ÖNCE yazılmış
 * `bakiye_snapshotlari` satırlarını yeni kurala göre yeniden kurar.
 *
 * Çalıştırma:
 *
 *     npm run bakiye:onar -- --kullanici=mertcb            # KURU çalışma, yazmaz
 *     npm run bakiye:onar -- --kullanici=mertcb --uygula   # yazar
 *
 * 🔴 NEDEN GEREKİYOR. Eski `islemKaydet` bir hareketi yalnızca kendi gününe
 * yazıyor, sonraki snapshot'ları kaydırmıyordu. Kod düzeldi ama o kuralla
 * yazılmış satırlar olduğu gibi duruyor: bugün açılıp dünkü harcaması girilen
 * kart hâlâ "0 ₺ · ▲ +54.066" gösterir. Yeni kural: `src/lib/bakiye-defteri.ts`.
 *
 * 🔴 NASIL. Kullanıcının yaptıkları `created_at` sırasıyla YENİ kuralla yeniden
 * oynatılıyor:
 *
 *   açılış satırı  → hesap açılırken yazılan nokta (hesapla aynı saniyelerde)
 *   işlemler       → `hareketiIsle`
 *   beyanlar       → işlemi olmayan günlerdeki satırlar = mutabakat
 *                    (`bakiyeGuncelle`) → `bakiyeyiSabitle`
 *
 * ⚠️ AYNI GÜN HEM İŞLEM HEM MUTABAKAT VARSA mutabakat ayırt edilemiyor: satır
 * `upsert` ile ezildiği için izi kalmıyor. Eski kuralın oynatılmasıyla
 * gerçekteki satır karşılaştırılıyor; tutmuyorsa o gün "⚠ elle düzeltilmiş
 * olabilir" diye işaretleniyor. Onarım sonrası o hesabın bakiyesini uygulamadan
 * bir kez güncellemek yeter.
 *
 * ⚠️ `service_role` RLS'i atlar. Yalnızca elle ve yerelde çalıştırılır;
 * `--kullanici` zorunlu, toplu çalışma yok. Hisse/fon hesapları atlanıyor —
 * değerleri pozisyonlardan türüyor, snapshot'ları yok.
 */

import {
  type BakiyeNoktasi,
  bakiyeAsOf,
  bakiyeyiSabitle,
  hareketiIsle,
  islemEtkisi,
} from "../src/lib/bakiye-defteri";
import { supabaseAdmin } from "./_lib/supabase-admin";

/** Hesap açılış satırı hesapla bu kadar yakın zamanda yazılmış olmalı. */
const ACILIS_PENCERESI_MS = 120_000;

const SAYFA = 1000;

type Olay =
  | { zaman: string; tur: "islem"; tarih: string; etki: bigint }
  | { zaman: string; tur: "beyan"; tarih: string; deger: bigint };

const kurus = (d: number | string | null): bigint =>
  d === null ? 0n : BigInt(Math.round(Number(d)));

function liraMetni(k: bigint): string {
  const eksi = k < 0n;
  const m = eksi ? -k : k;
  return `${eksi ? "-" : ""}${m / 100n}.${(m % 100n).toString().padStart(2, "0")}`;
}

const tlYaz = (k: bigint) =>
  `${liraMetni(k)
    .replace(".", ",")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₺`;

/** Aynı günü üzerine yazarak birleştirir, kronolojik döner. */
function birlestir(
  eski: readonly BakiyeNoktasi[],
  yeni: readonly BakiyeNoktasi[],
): BakiyeNoktasi[] {
  const harita = new Map(eski.map((n) => [n.tarih, n.kurus]));
  for (const n of yeni) harita.set(n.tarih, n.kurus);
  return [...harita.entries()]
    .map(([tarih, k]) => ({ tarih, kurus: k }))
    .sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0));
}

function arguman(ad: string): string | undefined {
  const onek = `--${ad}=`;
  return process.argv.find((a) => a.startsWith(onek))?.slice(onek.length);
}

async function tumunuOku<S>(
  sorgu: (
    bas: number,
    son: number,
  ) => PromiseLike<{ data: S[] | null; error: { message: string } | null }>,
): Promise<S[]> {
  const satirlar: S[] = [];
  for (let bas = 0; ; bas += SAYFA) {
    const { data, error } = await sorgu(bas, bas + SAYFA - 1);
    if (error) throw new Error(error.message);
    satirlar.push(...(data ?? []));
    if ((data ?? []).length < SAYFA) return satirlar;
  }
}

async function main() {
  const kullaniciAdi = arguman("kullanici");
  const uygula = process.argv.includes("--uygula");
  if (!kullaniciAdi) {
    console.error("✗ --kullanici=<kullanıcı adı> zorunlu.");
    process.exit(1);
  }

  const sb = supabaseAdmin();

  const { data: profil, error: profilHatasi } = await sb
    .from("profiller")
    .select("id")
    .eq("kullanici_adi", kullaniciAdi)
    .maybeSingle();
  if (profilHatasi || !profil) {
    console.error(`✗ Kullanıcı bulunamadı: ${kullaniciAdi}`);
    process.exit(1);
  }

  const { data: hesaplar, error: hesapHatasi } = await sb
    .from("hesaplar")
    .select("id, ad, tip, acilis_bakiyesi, acilis_tarihi, created_at")
    .eq("user_id", profil.id)
    .not("tip", "in", "(hisse,yatirim_fonu)")
    .order("created_at");
  if (hesapHatasi) throw new Error(hesapHatasi.message);

  console.log(
    `${uygula ? "UYGULAMA" : "KURU ÇALIŞMA"} · ${kullaniciAdi} · ${hesaplar?.length ?? 0} hesap\n`,
  );

  let degisenHesap = 0;

  for (const h of hesaplar ?? []) {
    const acilis = kurus(h.acilis_bakiyesi);
    const [snapshotlar, islemler] = await Promise.all([
      tumunuOku((bas, son) =>
        sb
          .from("bakiye_snapshotlari")
          .select("tarih, tl_karsiligi, created_at")
          .eq("hesap_id", h.id)
          .order("tarih")
          .range(bas, son),
      ),
      tumunuOku((bas, son) =>
        sb
          .from("islemler")
          .select("id, tarih, tip, tutar, created_at")
          .eq("hesap_id", h.id)
          .order("created_at")
          .order("id")
          .range(bas, son),
      ),
    ]);

    const islemGunleri = new Set(islemler.map((i) => i.tarih));
    const hesapZamani = new Date(h.created_at).getTime();

    let baslangic: BakiyeNoktasi[] = [];
    const olaylar: Olay[] = islemler.map((i) => ({
      zaman: i.created_at,
      tur: "islem",
      tarih: i.tarih,
      etki: islemEtkisi(i.tip, kurus(i.tutar)),
    }));

    for (const s of snapshotlar) {
      if (islemGunleri.has(s.tarih)) continue; // işlemin yazdığı satır — yeniden üretilecek
      /* 🔴 AÇILIŞ SATIRI DEĞERİNE BAKILMADAN AÇILIŞ SAYILIYOR. Yeni kuralda
         geriye tarihli bir harcama o satırı da kaydırıyor; değer eşitliği
         aranırsa onarılmış veri "beyan" sanılıp ikinci kez kaydırılıyordu
         (ölçüldü: ikinci çalıştırma kartı −108.132'ye götürdü). */
      const acilisSatiri =
        s.tarih === h.acilis_tarihi &&
        Math.abs(new Date(s.created_at).getTime() - hesapZamani) < ACILIS_PENCERESI_MS;
      if (acilisSatiri) {
        baslangic = [{ tarih: s.tarih, kurus: acilis }];
        continue;
      }
      olaylar.push({
        zaman: s.created_at,
        tur: "beyan",
        tarih: s.tarih,
        deger: kurus(s.tl_karsiligi),
      });
    }

    olaylar.sort((a, b) => (a.zaman < b.zaman ? -1 : a.zaman > b.zaman ? 1 : 0));

    /* Eski kural: hareket yalnızca kendi gününe, beyan olduğu gibi. */
    let eskiKural = baslangic;
    for (const o of olaylar) {
      eskiKural = birlestir(eskiKural, [
        o.tur === "islem"
          ? { tarih: o.tarih, kurus: bakiyeAsOf(eskiKural, acilis, o.tarih) + o.etki }
          : { tarih: o.tarih, kurus: o.deger },
      ]);
    }

    /* Yeni kural. `beyanDuzeltmesi` beyanın bugünkü değerinden, kendisinden
       SONRA girilip ÖNCEYE tarihlenen işlemlerin payını düşüyor: veri zaten
       yeni kuralla yazıldıysa beyanın ilk hâli bu. */
    const yeniKural = (beyanDuzeltmesi: boolean) => {
      let seri = baslangic;
      for (const o of olaylar) {
        if (o.tur === "islem") {
          seri = birlestir(seri, hareketiIsle(seri, acilis, o.tarih, o.etki));
          continue;
        }
        const sonradanGirilen = beyanDuzeltmesi
          ? olaylar.reduce(
              (t, x) =>
                x.tur === "islem" && x.zaman > o.zaman && x.tarih < o.tarih ? t + x.etki : t,
              0n,
            )
          : 0n;
        seri = birlestir(seri, bakiyeyiSabitle(seri, acilis, o.tarih, o.deger - sonradanGirilen));
      }
      return seri;
    };

    const mevcut = new Map(snapshotlar.map((s) => [s.tarih, kurus(s.tl_karsiligi)]));
    const ayni = (seri: readonly BakiyeNoktasi[]) =>
      seri.length === mevcut.size && seri.every((n) => mevcut.get(n.tarih) === n.kurus);

    const eskiBakiye = snapshotlar.at(-1) ? kurus(snapshotlar.at(-1)?.tl_karsiligi ?? 0) : acilis;
    console.log(`── ${h.ad} [${h.tip}]`);

    /* 🔴 YALNIZCA KESİN DURUMDA YAZILIYOR, TAHMİN YOK.
     *
     *   eski kurala uyuyor, yeni kurala uymuyor → eski veri, onarılır
     *   yeni kurala uyuyor, eski kurala uymuyor → zaten onarılmış
     *   ikisine de uyuyor                         → BELİRSİZ, dokunulmaz
     *   hiçbirine uymuyor                          → dokunulmaz, uyarı
     *
     * Belirsiz durum gerçek: "22 Eyl'de 2.000 beyan edildi, sonra 21 Eyl
     * tarihli 300 ₺ gider girildi" hem eski kuralın çıktısı (beyan 2.000, gider
     * ona yansımadı) hem de yeni kuralın çıktısı (beyan 2.300'dü, gider onu
     * 2.000'e indirdi) olabiliyor — veride fark yok. Birini seçmek ya gideri
     * iki kez saymak ya da hiç saymamak demek; ekrandaki mevcut rakama
     * dokunmamak tek güvenli seçenek (ölçüldü, QA "Senaryo B"). Betik bu
     * sayede tekrar tekrar çalıştırılabiliyor. */
    const eskiyeUyuyor = ayni(eskiKural);
    const yeniyeUyuyor = ayni(yeniKural(true));
    if (yeniyeUyuyor && !eskiyeUyuyor) {
      console.log(`   yeni kurala uygun — değişiklik yok (${tlYaz(eskiBakiye)})\n`);
      continue;
    }
    if (yeniyeUyuyor && eskiyeUyuyor) {
      console.log(
        `   belirsiz — kayıtlar iki kurala da uyuyor, dokunulmadı (${tlYaz(eskiBakiye)}).\n` +
          "     Bakiye gerçekle uyuşuyorsa bir şey yapma; uyuşmuyorsa uygulamadan güncelle.\n",
      );
      continue;
    }
    if (!eskiyeUyuyor) {
      console.log(
        "   ⚠ kayıtlar iki kurala da uymuyor (aynı gün hem işlem hem bakiye güncellemesi olabilir).\n" +
          "     Otomatik onarılmadı — hesabın bakiyesini uygulamadan bir kez güncelle.\n",
      );
      continue;
    }

    const yeni = yeniKural(false);
    const degisenler = yeni.filter((n) => mevcut.get(n.tarih) !== n.kurus);
    console.log(`   güncel: ${tlYaz(eskiBakiye)} → ${tlYaz(yeni.at(-1)?.kurus ?? acilis)}`);
    for (const n of yeni) {
      const onceki = mevcut.get(n.tarih);
      const isaret = onceki === n.kurus ? " " : "*";
      console.log(
        `   ${isaret} ${n.tarih}  ${onceki === undefined ? "(yok)" : tlYaz(onceki)} → ${tlYaz(n.kurus)}`,
      );
    }
    if (degisenler.length === 0) {
      console.log("   değişiklik yok\n");
      continue;
    }
    degisenHesap += 1;

    if (uygula) {
      const { error } = await sb.from("bakiye_snapshotlari").upsert(
        degisenler.map((n) => ({
          user_id: profil.id,
          hesap_id: h.id,
          tarih: n.tarih,
          miktar: liraMetni(n.kurus),
          birim: "TRY",
          tl_karsiligi: Number(n.kurus),
        })),
        { onConflict: "hesap_id,tarih" },
      );
      if (error) throw new Error(`${h.ad}: ${error.message}`);
      console.log(`   ✓ ${degisenler.length} satır yazıldı\n`);
    } else {
      console.log(`   → ${degisenler.length} satır değişecek\n`);
    }
  }

  console.log(
    uygula
      ? `✓ Bitti — ${degisenHesap} hesap onarıldı.`
      : `Kuru çalışma bitti — ${degisenHesap} hesap değişecek. Yazmak için --uygula ekle.`,
  );
}

main().catch((e: unknown) => {
  console.error("✗ Onarım durdu:", e instanceof Error ? e.message : e);
  process.exit(1);
});
