"use client";

import { useMemo, useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import type { IslemTipi } from "@/config/taksonomi";
import { HESAP_TIPI_IKONU, hesaplar, kategoriler } from "@/lib/ornek-veri";
import { sinif } from "@/lib/sinif";

/** Çip olarak gösterilecek kategori sayısı — gerisi "Tümü" altında. */
const KISAYOL_SAYISI = 5;

const BASLIK: Record<IslemTipi, string> = { gelir: "Gelir ekle", gider: "Gider ekle" };

/** Bugünün ISO tarihi — `<input type="date">` yalnızca bu biçimi kabul eder. */
function bugun(): string {
  const d = new Date();
  const ay = `${d.getMonth() + 1}`.padStart(2, "0");
  const gun = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${ay}-${gun}`;
}

/**
 * A7 — işlem girişi. Hedef **<5 saniye, ≤3 dokunuş** (kullanici-akislari §7).
 *
 * Hedefi tutturan üç karar:
 * - **Tutar alanı ilk sırada ve odaklı**, sayısal klavye. 5 saniyenin yarısı
 *   burada kazanılıyor.
 * - **Kategori çip olarak**, son kullanılan beşi. Liste açtırmak (select,
 *   arama, ayrı sheet) tek başına hedefi öldürüyor.
 * - **Tarih varsayılan bugün.** En sık durum sıfır tıklamalı olmalı;
 *   dokunulmazsa hiç sorulmuyor.
 *
 * ⚠️ Kullanıcıya üç tip görünür (gelir · gider · transfer); double-entry
 * içeride kalır ve arayüzde **asla** gösterilmez — Firefly III'ün en pahalı
 * hatası (feature-listesi §1).
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de `islemler` tablosuna yazılacak.
 */
export function IslemEkleSheet({
  acik,
  tip,
  kapat,
}: {
  acik: boolean;
  tip: IslemTipi;
  kapat: () => void;
}) {
  const [tutar, setTutar] = useState("");
  const [kategoriId, setKategoriId] = useState<string | null>(null);
  const [hepsiAcik, setHepsiAcik] = useState(false);
  const [hesapId, setHesapId] = useState(hesaplar[0]?.id ?? "");

  /* Son kullanılanlar önce; hiç kullanılmamışlar sona, kendi sıralarında. */
  const sirali = useMemo(
    () =>
      kategoriler
        .filter((k) => k.tip === tip)
        .sort(
          (a, b) =>
            (a.sonKullanilan ?? Number.MAX_SAFE_INTEGER) -
            (b.sonKullanilan ?? Number.MAX_SAFE_INTEGER),
        ),
    [tip],
  );

  const gorunen = hepsiAcik ? sirali : sirali.slice(0, KISAYOL_SAYISI);
  const gizliVar = sirali.length > KISAYOL_SAYISI;

  return (
    <Sheet acik={acik} kapat={kapat} baslik={BASLIK[tip]}>
      <div className="flex flex-col gap-5">
        {/*
          Tutar en üstte ve odaklı: sheet açılır açılmaz klavye geliyor,
          kullanıcı hiçbir şeye dokunmadan yazmaya başlıyor.
        */}
        <Girdi
          etiket="Tutar"
          inputMode="decimal"
          placeholder="0,00"
          value={tutar}
          onChange={(o) => setTutar(o.target.value)}
          autoComplete="off"
          // A7'nin <5 sn hedefi buna bağlı: sheet açılınca klavye hazır gelsin
          autoFocus
        />

        <fieldset>
          <legend className="mb-2 text-subhead font-[590]">Kategori</legend>
          <div className="flex flex-wrap gap-2">
            {gorunen.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKategoriId(k.id)}
                aria-pressed={kategoriId === k.id}
                className={sinif(
                  "min-h-11 rounded-ios-md px-3 text-subhead font-[590]",
                  "transition-colors duration-[var(--sure-hizli)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  kategoriId === k.id
                    ? "bg-[var(--blue-aksiyon)] text-white"
                    : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
                )}
              >
                {k.ad}
              </button>
            ))}
            {!hepsiAcik && gizliVar && (
              <button
                type="button"
                onClick={() => setHepsiAcik(true)}
                className="flex min-h-11 items-center gap-1.5 rounded-ios-md bg-[var(--fill-3)] px-3 text-subhead font-[590] text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
              >
                Tümü
                <Ikon ad="angle-right" boy={12} />
              </button>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-subhead font-[590]">
            {tip === "gelir" ? "Nereye girdi" : "Nereden çıktı"}
          </legend>
          <div className="overflow-hidden rounded-ios-md bg-[var(--bg-card)]">
            {hesaplar.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setHesapId(h.id)}
                aria-pressed={hesapId === h.id}
                className="flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 text-left transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
              >
                <Ikon
                  ad={HESAP_TIPI_IKONU[h.tip]}
                  boy={16}
                  className="shrink-0 text-[var(--label-2)]"
                />
                <span className="min-w-0 flex-1 truncate text-subhead">{h.ad}</span>
                {hesapId === h.id && (
                  <Ikon ad="check" boy={14} className="shrink-0 text-[var(--blue-metin)]" />
                )}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex gap-3">
          {/* Varsayılan bugün: en sık durum sıfır tıklamalı olsun */}
          <Girdi etiket="Tarih" type="date" defaultValue={bugun()} className="flex-1" />
          <Girdi
            etiket="Açıklama"
            placeholder="İsteğe bağlı"
            className="flex-1"
            autoComplete="off"
          />
        </div>

        <div className="pt-1">
          <Buton
            boy="lg"
            className="w-full"
            disabled={tutar.trim() === "" || kategoriId === null}
            onClick={kapat}
          >
            Kaydet
          </Buton>
        </div>
      </div>
    </Sheet>
  );
}
