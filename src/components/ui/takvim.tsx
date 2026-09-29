"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { TakvimHafta } from "@/components/ui/takvim-hafta";
import { bugunIso } from "@/lib/bicimle";
import {
  type AyYil,
  ayEkle,
  ayGunSayisi,
  ayIzgarasi,
  ayYilEtiketi,
  gunEkle,
  HAFTA_GUNLERI,
  IZGARA_HAFTA,
  isoAyristir,
  isoYap,
} from "@/lib/takvim";

/** Hücre yüksekliği — `TakvimGun`'un 44px dokunma alanıyla aynı olmak zorunda. */
const HUCRE = 44;

/** Ok düğmelerinin ortak sınıfı — iki düğme, tek geometri. */
const OK_SINIF = [
  "grid size-11 place-items-center rounded-full text-[var(--blue-metin)]",
  "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
].join(" ");

/**
 * Hedef ayın aynı günü, gün ayın uzunluğuna **kırpılarak**.
 *
 * ⚠️ Kırpma şart: 31 Mart'tan bir ay ileri gitmek 31 Nisan'a çıkıyor, `Date` onu
 * sessizce 1 Mayıs'a çeviriyor. Kullanıcı bir ay ileri istedi, iki değil.
 */
const ayinAyniGunu = ({ yil, ay }: AyYil, gun: number): string =>
  isoYap(yil, ay, Math.min(gun, ayGunSayisi(yil, ay)));

/** Ok tuşu → gün farkı. Yukarı/aşağı bir hafta, çünkü ızgara satırı bir hafta. */
const OK_ADIMI: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

interface TakvimProps {
  /** Seçili tarih, ISO `YYYY-MM-DD`. Seçim yoksa `null`. */
  deger: string | null;
  degistir: (iso: string) => void;
  /** Izgarayı adlandıran başlığın id'si — `aria-labelledby` için. */
  etiketId: string;
  /** Seçilebilecek en geç gün (dahil), ISO. Sonrası görünür ama seçilemez. */
  enGec?: string;
}

/**
 * 🦠 ORGANİZMA — ay ızgarası. Figma `Style=Inline` (370×377) karşılığı.
 *
 * Katmanlar: `lib/takvim.ts` (kural) → `TakvimGun` (atom) → `TakvimHafta`
 * (molekül) → burası (ay durumu + gezinme) → `TarihGirdi` (alan).
 *
 * 🔴 GEZİCİ TABINDEX (WAI-ARIA date picker deseni). Izgarada 28–31 düğme var;
 * her biri sekme durağı olsaydı klavye kullanıcısı takvimi geçmek için 30 kez
 * Tab'a basardı. Tek durak + oklarla gezinme standart çözüm: Tab takvimi
 * geçiyor, oklar içinde dolaşıyor.
 *
 * 🔴 ODAK SEÇİMDEN AYRI (`odakIso` ≠ `deger`). Oklarla dolaşmak seçim yapmıyor;
 * seçim Enter/Space ya da tıklama ile oluyor. Birleştirilse her ok vuruşu forma
 * yeni bir tarih yazardı — 5 gün ötesine gitmek 5 sahte seçim üretirdi.
 *
 * 🔴 AY SINIRI OKLA GEÇİLİYOR. Ayın son gününde sağ ok sonraki ayın 1'ine
 * gidiyor ve görünen ay onunla birlikte değişiyor. Sınırda durmak, kullanıcıyı
 * ay değiştirmek için okları bırakıp başlığa gitmeye zorlar.
 *
 * ⚠️ YÜKSEKLİK SABİT (`IZGARA_HAFTA` × 44). Şubat 4, çoğu ay 5, bazıları 6
 * satır; ızgara kendi yüksekliğinde bırakılsa ay değiştirdikçe altındaki form
 * zıplıyor ve "Kaydet" düğmesi parmağın altından kaçıyor. Boş satır çizmek
 * yerine yükseklik rezerve ediliyor (`ayIzgarasi` gerekmeyen satırı üretmiyor).
 */
export function Takvim({ deger, degistir, etiketId, enGec }: TakvimProps) {
  const bugun = bugunIso();

  /* 🔴 SEKME DURAĞI SINIRI AŞAMAZ. Devre dışı gün `disabled` bir düğme ve odak
     alamıyor; durak oraya düşseydi klavye kullanıcısı ızgaraya hiç giremezdi.
     Oklar, PageUp/Down ve ay düğmeleri hepsi buradan geçiyor. */
  const sinira = (iso: string) => (enGec !== undefined && iso > enGec ? enGec : iso);

  /* Görünen ay: seçim varsa onun ayı, yoksa bu ay — ikisi de sınıra çekilmiş.
     Çekilmeseydi sınırın ötesinde bir seçimle açılan takvim bir ayı gösterir,
     sekme durağı başka ayda kalırdı. Açıldıktan sonra kullanıcının gezindiği ay
     olduğu için state — `deger`den her render türetilemez. */
  const [gorunen, setGorunen] = useState<AyYil>(() => {
    const p = isoAyristir(sinira(deger ?? bugun));
    return {
      yil: p?.yil ?? new Date().getFullYear(),
      ay: p?.ay ?? new Date().getMonth() + 1,
    };
  });

  /* Sekme durağı: seçili gün, yoksa bugün. Izgarada HER ZAMAN bir durak olmak
     zorunda — hiç `tabIndex={0}` yoksa klavye kullanıcısı takvime giremez. */
  const [odakIso, setOdakIso] = useState(() => sinira(deger ?? bugun));
  /* Odağı DOM'a yalnızca klavyeyle gezinildiğinde taşı. Koşulsuz taşınsa takvim
     açılır açılmaz sayfa ızgaraya kayar, mobilde form görünürden çıkar. */
  const klavyeIle = useRef(false);

  useEffect(() => {
    if (!klavyeIle.current) return;
    klavyeIle.current = false;
    document
      .querySelector<HTMLButtonElement>(`[data-takvim-gun="${CSS.escape(odakIso)}"]`)
      ?.focus();
  }, [odakIso]);

  const odagaGit = (hedef: string) => {
    const iso = sinira(hedef);
    const p = isoAyristir(iso);
    if (!p) return;
    klavyeIle.current = true;
    setOdakIso(iso);
    /* Ok tuşu ay dışına çıktıysa görünen ay onu takip ediyor. */
    if (p.yil !== gorunen.yil || p.ay !== gorunen.ay) setGorunen({ yil: p.yil, ay: p.ay });
  };

  const ayaGit = (fark: number) => {
    const yeni = ayEkle(gorunen, fark);
    setGorunen(yeni);
    /* Sekme durağı görünmeyen bir aya düşemez: Tab'la ızgaraya girildiğinde
       odak ekranda olmayan bir düğmede olurdu. */
    const p = isoAyristir(odakIso);
    setOdakIso(sinira(ayinAyniGunu(yeni, p?.gun ?? 1)));
  };

  const tusaBas = (o: KeyboardEvent<HTMLTableElement>) => {
    const adim = OK_ADIMI[o.key];
    if (adim !== undefined) {
      o.preventDefault();
      odagaGit(gunEkle(odakIso, adim));
      return;
    }

    const p = isoAyristir(odakIso);
    if (!p) return;

    /* PageUp/PageDown ay atlıyor — 30 kez ok tuşuna basmanın alternatifi. */
    if (o.key === "PageUp" || o.key === "PageDown") {
      o.preventDefault();
      odagaGit(ayinAyniGunu(ayEkle(p, o.key === "PageUp" ? -1 : 1), p.gun));
      return;
    }

    /* Home/End haftanın uçlarına. Hafta Pazartesi başladığı için `getDay()`in
       Pazar=0'ı Pazartesi=0'a çevriliyor — `lib/takvim.ts` ile aynı dönüşüm. */
    if (o.key === "Home" || o.key === "End") {
      o.preventDefault();
      const haftaIci = (new Date(p.yil, p.ay - 1, p.gun).getDay() + 6) % 7;
      odagaGit(gunEkle(odakIso, o.key === "Home" ? -haftaIci : 6 - haftaIci));
    }
  };

  const izgara = ayIzgarasi(gorunen.yil, gorunen.ay);
  const onceki = ayEkle(gorunen, -1);
  const sonraki = ayEkle(gorunen, 1);
  /* Sonraki ayın tamamı sınırın ötesindeyse o aya gitmenin anlamı yok: bütün
     günleri soluk bir ızgara "neden seçemiyorum?" sorusu doğurur. */
  const sonrakiKapali = enGec !== undefined && isoYap(sonraki.yil, sonraki.ay, 1) > enGec;

  return (
    <div className="flex flex-col gap-1">
      {/* Başlık satırı: ay adı solda, oklar sağda — Figma header düzeni. */}
      <div className="flex items-center justify-between">
        {/* `aria-live`: ay okla değiştiğinde ekran okuyucu yeni ayı duyurmalı,
            yoksa değişim yalnızca görsel kalıyor. */}
        {/* Ok düğmeleri mobilde de 44px: denetim ögesini küçültmek isabet
            oranını düşürür. Küçülen yalnızca yazı ölçüleri. */}
        <span aria-live="polite" className="pl-2 text-subhead font-[590] sm:text-body">
          {ayYilEtiketi(gorunen.yil, gorunen.ay)}
        </span>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => ayaGit(-1)}
            aria-label={`Önceki ay, ${ayYilEtiketi(onceki.yil, onceki.ay)}`}
            className={OK_SINIF}
          >
            <Ikon ad="angle-left" boy={17} />
          </button>
          <button
            type="button"
            onClick={() => ayaGit(1)}
            disabled={sonrakiKapali}
            aria-label={`Sonraki ay, ${ayYilEtiketi(sonraki.yil, sonraki.ay)}`}
            className={`${OK_SINIF} disabled:text-[var(--label-3)] disabled:hover:bg-transparent`}
          >
            <Ikon ad="angle-right" boy={17} />
          </button>
        </div>
      </div>

      {/* `min-height` boş satır çizmeden yüksekliği sabitliyor (yukarıdaki not). */}
      <div style={{ minHeight: `${IZGARA_HAFTA * HUCRE}px` }}>
        {/* `role="grid"` YOK, native tablo semantiği yeterli. APG'nin date
            picker örneği `role="grid"` + `role="gridcell"` kullanıyor ve spec
            bunu `<table>`/`<td>` üzerinde açıkça izin veriyor, ama Biome üç
            ayrı kuralla reddediyor (`noNoninteractiveElementToInteractiveRole`
            ×2, `useFocusableInteractive`). Küçük bir bileşende üç bastırma iyi
            bir takas değil ve kaybedilen bir şey de yok: sütun bağlamı
            `<th scope="col">`den, tam tarih `aria-label`dan, seçim
            `aria-pressed`ten, bugün `aria-current`tan geliyor. Gezici tabindex
            `role="grid"` gerektirmiyor. */}
        <table
          aria-labelledby={etiketId}
          onKeyDown={tusaBas}
          className="w-full table-fixed border-collapse"
        >
          <thead>
            <tr>
              {HAFTA_GUNLERI.map((g) => (
                /* `abbr` ekran okuyucuya tam adı veriyor, gözde kısa kalıyor:
                   "PZT" harf harf okunursa sütun başlığı anlaşılmaz. */
                <th
                  key={g.tam}
                  scope="col"
                  abbr={g.tam}
                  className="h-5 text-[11px] font-[590] text-[var(--label-3)] sm:text-[13px]"
                >
                  {g.kisa}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {izgara.map((hafta, i) => (
              <TakvimHafta
                /* Satırın ilk dolu günü ay içinde tekil; ay değişince anahtar
                   da değişiyor ve React satırı yeniden kuruyor. */
                key={`${gorunen.yil}-${gorunen.ay}-${hafta.find((g) => g !== null) ?? i}`}
                hafta={hafta}
                yil={gorunen.yil}
                ay={gorunen.ay}
                seciliIso={deger}
                bugunIso={bugun}
                odakIso={odakIso}
                enGec={enGec}
                sec={degistir}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
