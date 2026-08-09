"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import { pozisyonlar } from "@/lib/ornek-veri";
import { sinif } from "@/lib/sinif";

const TIPLER = ["ALIŞ", "SATIŞ", "TEMETTÜ", "BEDELSİZ", "BEDELLİ", "SPLIT"] as const;
type Tip = (typeof TIPLER)[number];

/** Bugünün ISO tarihi — `<input type="date">` yalnızca bu biçimi kabul eder. */
function bugun(): string {
  const d = new Date();
  const ay = `${d.getMonth() + 1}`.padStart(2, "0");
  const gun = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${ay}-${gun}`;
}

/**
 * A4 — yatırım lotu ekleme (kullanici-akislari.md §4).
 *
 * 🔴 Kur veya fiyat o tarihte yoksa **1:1 varsayılmaz.** Kullanıcıya sorulur ya
 * da "eksik" işaretlenir. Sessizce 1:1 geçmek geçmiş raporların hepsini bozar
 * ve fark edilmesi aylar sürer. Bu yüzden geçmiş tarih seçildiğinde uyarı
 * satırı beliriyor — gizli bir varsayım değil, görünür bir karar.
 *
 * 🔴 Kurumsal aksiyonda **ham fiyat** kullanılır: ex-date'te fiyat düşer, adet
 * artar, çarpım korunur. Düzeltilmiş fiyat kullanılmaz.
 *
 * ⚠️ Faz 1: kayıt yok, sembol araması örnek pozisyonlar üzerinden. Faz 2'de
 * işlem anında kur ve gram altın fiyatı DONDURULACAK (`fx_rate` + `fx_rate_source`).
 */
export function LotEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [tip, setTip] = useState<Tip>("ALIŞ");
  const [sembol, setSembol] = useState("");
  const [islemTarihi, setIslemTarihi] = useState(bugun());

  const arama = sembol.trim().toLocaleLowerCase("tr");
  const oneriler =
    arama === ""
      ? []
      : pozisyonlar.filter(
          (p) =>
            p.sembol.toLocaleLowerCase("tr").includes(arama) ||
            p.ad.toLocaleLowerCase("tr").includes(arama),
        );

  const gecmisTarih = islemTarihi < bugun();
  const bilinenSembol = pozisyonlar.some((p) => p.sembol === sembol.toLocaleUpperCase("tr"));

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Yatırım işlemi ekle">
      <div className="flex flex-col gap-5">
        <fieldset>
          <legend className="mb-2 text-subhead font-[590]">İşlem tipi</legend>
          <div className="flex flex-wrap gap-2">
            {TIPLER.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTip(t)}
                aria-pressed={tip === t}
                className={sinif(
                  "min-h-11 rounded-ios-md px-3 text-subhead font-[590]",
                  "transition-colors duration-[var(--sure-hizli)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  tip === t
                    ? "bg-[var(--blue-aksiyon)] text-white"
                    : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <Girdi
            etiket="Sembol"
            placeholder="THYAO, XAU, TTE…"
            value={sembol}
            onChange={(o) => setSembol(o.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
          />
          {oneriler.length > 0 && (
            <ul className="mt-2 overflow-hidden rounded-ios-md bg-[var(--bg-card)]">
              {oneriler.map((p) => (
                <li key={p.sembol}>
                  <button
                    type="button"
                    onClick={() => setSembol(p.sembol)}
                    className="flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 text-left transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-yuzey)]"
                  >
                    <span className="num shrink-0 text-body font-[590]">{p.sembol}</span>
                    <span className="min-w-0 flex-1 truncate text-footnote text-[var(--label-2)]">
                      {p.ad}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {sembol.trim() !== "" && !bilinenSembol && oneriler.length === 0 && (
            <p className="mt-2 text-footnote text-[var(--label-2)]">
              Bu sembol kayıtlı değil. Kaydederken sınıfını ve fiyat kaynağını soracağız.
            </p>
          )}
        </div>

        <div className="flex gap-3">
          <Girdi
            etiket="Adet"
            inputMode="decimal"
            placeholder="0"
            className="flex-1"
            autoComplete="off"
          />
          <Girdi
            etiket="Birim fiyat"
            inputMode="decimal"
            placeholder="0,00"
            className="flex-1"
            autoComplete="off"
          />
        </div>

        <div className="flex gap-3">
          <Girdi
            etiket="Tarih"
            type="date"
            value={islemTarihi}
            onChange={(o) => setIslemTarihi(o.target.value)}
            className="flex-1"
          />
          <Girdi
            etiket="Komisyon"
            inputMode="decimal"
            placeholder="0,00"
            className="flex-1"
            autoComplete="off"
          />
        </div>

        {/*
          Eksik kur/fiyat uyarısı. Ton sakin ve nötr, çözüm yolu gösteriliyor —
          "bir hata oluştu" değil. Renk tek sinyal değil: ikon da taşıyor.
        */}
        {gecmisTarih && (
          <div className="flex gap-3 rounded-ios-md bg-[color-mix(in_srgb,var(--orange)_12%,transparent)] p-3">
            <Ikon
              ad="triangle-warning"
              boy={18}
              className="mt-0.5 shrink-0 text-[var(--orange-metin)]"
            />
            <p className="text-footnote text-[var(--label)]">
              <span className="font-[590] text-[var(--orange-metin)]">Geçmiş tarihli işlem.</span> O
              günün kuru ve gram altın fiyatı yoksa değer hesaplanamaz — 1:1 varsayılmaz. Eksik
              günler Ayarlar → Fiyatlar'da listelenir, elle girebilirsin.
            </p>
          </div>
        )}

        {/* Yapışkan değil: cam zeminin üstüne opak bant materyali bölüyordu */}
        <div className="pt-1">
          <Buton boy="lg" className="w-full" disabled={sembol.trim() === ""} onClick={kapat}>
            İşlemi kaydet
          </Buton>
        </div>
      </div>
    </Sheet>
  );
}
