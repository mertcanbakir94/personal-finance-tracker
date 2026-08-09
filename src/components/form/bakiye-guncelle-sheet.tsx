"use client";

import { type KeyboardEvent, useMemo, useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { Sheet } from "@/components/ui/sheet";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";

/**
 * ⭐ A2 — Aylık bakım. V0'ın çekirdek döngüsü, hedef **12 hesap < 10 dakika**.
 * Ürünün yaşayıp yaşamayacağını bu ekran belirliyor: aylık bakım 10 dakikayı
 * geçerse kimse yapmaz, veri bayatlar, uygulama ölür.
 *
 * Pazarlık dışı kararlar (kullanici-akislari.md §2):
 * - **Tek ekranda tüm hesaplar** — hesap başına sheet açtırmak 10 dk hedefini öldürür
 * - Satır içi sayısal input, `inputMode="decimal"` — klavye değiştirme maliyeti
 * - Her satırda **son snapshot tarihi ve tutarı** soluk yazı: "bunu güncellemiş
 *   miydim?" sorusunu öldürür
 * - **Enter → sonraki alan**: klavye kapanmadan liste bitmeli
 * - Dokunulmayan hesap **atlanır**, sıfır yazılmaz — bakiye ezme yasak,
 *   snapshot serisi bozulur
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de her dolu satır `bakiye_snapshotlari`'na YENİ bir
 * satır yazacak (güncelleme değil — tarihli seri), ardından "Net servet
 * +18.400 ₺" deltası gösterilecek.
 */
export function BakiyeGuncelleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [degerler, setDegerler] = useState<Record<string, string>>({});

  const dolduruldu = useMemo(
    () => Object.values(degerler).filter((v) => v.trim() !== "").length,
    [degerler],
  );

  /* Enter sonraki alana geçer — klavye kapanmadan liste bitsin. */
  const sonrakiAlan = (olay: KeyboardEvent<HTMLInputElement>, sira: number) => {
    if (olay.key !== "Enter") return;
    olay.preventDefault();
    const sonraki = document.querySelector<HTMLInputElement>(`[data-bakiye-sira="${sira + 1}"]`);
    if (sonraki) sonraki.focus();
    else olay.currentTarget.blur();
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Bakiye güncelle">
      <p className="mx-1 mb-3 text-footnote text-[var(--label-2)]">
        Yalnızca değişenleri gir. Dokunmadığın hesap atlanır, eski tutarı korunur.
      </p>

      <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
        {hesaplar.map((h, i) => (
          <li
            key={h.id}
            className="flex min-h-[60px] items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-4 py-2.5 last:border-b-0"
          >
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
            >
              <Ikon ad={HESAP_TIPI_IKONU[h.tip]} boy={16} />
            </span>

            <span className="min-w-0 flex-1">
              <label htmlFor={`bakiye-${h.id}`} className="block truncate text-body">
                {h.ad}
              </label>
              {/* Son snapshot: "güncellemiş miydim?" sorusunu öldüren satır */}
              <span className="num block truncate text-footnote text-[var(--label-2)]">
                {tarih(h.sonSnapshot)} · {tl(h.bakiye)}
              </span>
            </span>

            <input
              id={`bakiye-${h.id}`}
              data-bakiye-sira={i}
              inputMode="decimal"
              autoComplete="off"
              placeholder="—"
              value={degerler[h.id] ?? ""}
              onChange={(o) => setDegerler((d) => ({ ...d, [h.id]: o.target.value }))}
              onKeyDown={(o) => sonrakiAlan(o, i)}
              aria-label={`${h.ad} yeni bakiye`}
              // 17px: 16'nın altında iOS Safari odakta sayfayı yakınlaştırır
              className="num h-11 w-[132px] shrink-0 rounded-ios-md bg-[var(--fill-3)] px-3 text-right text-[17px] text-[var(--label)] transition-colors duration-[var(--sure-hizli)] placeholder:text-[var(--label-3)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
            />
          </li>
        ))}
      </ul>

      {/* Yapışkan değil: sheet içerik kadar yüksek, buton zaten görünür kalıyor.
          Cam zeminin üstüne opak bir bant koymak materyali ikiye bölüyordu. */}
      <div className="mt-4">
        <Buton boy="lg" className="w-full" disabled={dolduruldu === 0} onClick={kapat}>
          {dolduruldu === 0 ? "Bakiye gir" : `${dolduruldu} hesabı kaydet`}
        </Buton>
      </div>
    </Sheet>
  );
}
