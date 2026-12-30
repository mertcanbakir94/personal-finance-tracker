/**
 * Rebuilds `bakiye_snapshotlari` rows that were written before the current balance rule.
 *
 * npm run bakiye:onar -- --kullanici=<username>
 *
 * This is a dry run; add --uygula to write the changes.
 */

import {
  type BakiyeNoktasi,
  bakiyeAsOf,
  bakiyeyiSabitle,
  hareketiIsle,
  islemEtkisi,
} from "../src/lib/bakiye-defteri";
import { supabaseAdmin } from "./_lib/supabase-admin";

/** Maximum time between creating an account and its opening row. */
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

/** Merges entries of the same day and returns them in chronological order. */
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
      if (islemGunleri.has(s.tarih)) continue; // Row written by a transaction, to be regenerated
      /* The opening row is identified by its time, not its value, because backdated transactions
         can shift the value. */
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

    /* Old rule: a transaction affects only its own day. */
    let eskiKural = baslangic;
    for (const o of olaylar) {
      eskiKural = birlestir(eskiKural, [
        o.tur === "islem"
          ? { tarih: o.tarih, kurus: bakiyeAsOf(eskiKural, acilis, o.tarih) + o.etki }
          : { tarih: o.tarih, kurus: o.deger },
      ]);
    }

    /* New rule: transactions entered after a declared balance but dated before it are subtracted
       from that balance. */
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

    /* Writes only when the series matches the old rule and not the new one. Ambiguous cases are
       reported, never guessed. */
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
