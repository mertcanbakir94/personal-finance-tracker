"use client";

import { type KeyboardEvent, useMemo, useState } from "react";
import { Ikon } from "@/components/ikon";
import { useGercekHesaplar, useOrnekVeri } from "@/components/layout/kabuk";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Sheet } from "@/components/ui/sheet";
import { bakiyeGuncelle } from "@/features/hesaplar/actions";
import { kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_IKONU, hesaplar } from "@/lib/ornek-veri";
import { paraGirisiniIsle, paraKurusa, paraTamamla } from "@/lib/para-girisi";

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
 * ✅ KAYIT GERÇEK. Her dolu satır `bakiye_snapshotlari`'na bugünün tarihiyle
 * yazılıyor — güncelleme değil, tarihli seriye ekleme
 * (`features/hesaplar/actions.ts › bakiyeGuncelle`). Aynı gün ikinci kez
 * girilirse o günün satırı düzeliyor (`unique (hesap_id, tarih)`), geçmiş
 * günlere dokunulmuyor.
 *
 * ⚠️ "Net servet +18.400 ₺" onay deltası henüz yok: kaydetme başarılıysa sheet
 * kapanıyor ve ekranlar tazelenmiş veriyle yeniden çiziliyor.
 */
export function BakiyeGuncelleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  /*
   * 🔴 ÖNCE GERÇEK HESAPLAR. Bunlar olmadan hesabını yeni eklemiş kullanıcı
   * burada "Güncellenecek hesap yok" görüyordu: liste yalnız örnek veriden
   * besleniyordu ve o kapı tam da hesabı olduğu için kapanıyordu
   * (`lib/ornek-veri-kapisi.ts`). Üstelik bu sheet'e giriş yolu `/hesap/[id]`
   * detayındaki "Bakiye güncelle" butonu — yani gerçek bir hesabın içinden.
   */
  const ornekVeri = useOrnekVeri();
  /* ⛔ Hisse/fon ve ₺ dışı hesap LİSTEDE YOK (29 Eyl 2026). İlkinin değeri
     pozisyonlardan geliyor, ikincisi kur ister; sunucu ikisini de reddediyor
     (`features/hesaplar/actions.ts › bakiyeGuncelle`). Önceden liste onları
     da sunuyor, yazılan rakam hiçbir ekranda görünmüyordu. */
  const gercekHesaplar = useGercekHesaplar()
    .map(kayittanHesap)
    .filter((h) => h.tip !== "hisse" && h.tip !== "yatirim_fonu" && h.paraBirimi === "TRY");
  const gorunenHesaplar = gercekHesaplar.length > 0 ? gercekHesaplar : ornekVeri ? hesaplar : [];

  const [degerler, setDegerler] = useState<Record<string, string>>({});
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const dolduruldu = useMemo(
    () => Object.values(degerler).filter((v) => v.trim() !== "").length,
    [degerler],
  );

  /*
   * Para maskesini uygula, sonra imleci sona al.
   *
   * `ParaGirdi` bileşeni burada kullanılamıyor: bu alan etiketsiz, sabit
   * genişlikte ve liste satırının içinde yaşıyor. Bu yüzden yalnızca
   * biçimlendirici paylaşılıyor — kural tek yerde (`lib/para-girisi.ts`),
   * sunum iki yerde. Element closure'da tutuluyor; satır başına ref tutmaya
   * gerek yok, DOM düğümü zaten kararlı.
   */
  const maskele = (el: HTMLInputElement, id: string, imlec: number) => {
    const sonuc = paraGirisiniIsle(el.value, imlec);
    setDegerler((d) => ({ ...d, [id]: sonuc.metin }));
    requestAnimationFrame(() => el.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  /*
   * Tek `onKeyDown` iki iş yapıyor:
   *   Enter → sonraki alan (klavye kapanmadan liste bitsin)
   *   `.`   → `,` (numpad'de ondalık tuşu `.`, ama değerde `.` binlik ayırıcı —
   *           gerekçe `lib/para-girisi.ts`)
   */
  const tusaBas = (olay: KeyboardEvent<HTMLInputElement>, sira: number, id: string) => {
    if (olay.key === "." || olay.key === "Decimal") {
      olay.preventDefault();
      const el = olay.currentTarget;
      const bas = el.selectionStart ?? el.value.length;
      const son = el.selectionEnd ?? bas;
      const sonuc = paraGirisiniIsle(`${el.value.slice(0, bas)},${el.value.slice(son)}`, bas + 1);
      setDegerler((d) => ({ ...d, [id]: sonuc.metin }));
      requestAnimationFrame(() => el.setSelectionRange(sonuc.imlec, sonuc.imlec));
      return;
    }
    if (olay.key !== "Enter") return;
    olay.preventDefault();
    const sonraki = document.querySelector<HTMLInputElement>(`[data-bakiye-sira="${sira + 1}"]`);
    if (sonraki) sonraki.focus();
    else olay.currentTarget.blur();
  };

  /* Odak çıkışında ondalığı tamamla. Boş alan boş kalır — dokunulmayan hesap
     atlanmak zorunda, `0,00` yazmak bakiyeyi ezmek olurdu. */
  const tamamla = (id: string) => {
    setDegerler((d) => ({ ...d, [id]: paraTamamla(d[id] ?? "") }));
  };

  /**
   * Dolu satırları kaydeder; ancak başarılı olursa kapatır.
   *
   * 🔴 Yalnızca GERÇEK hesapların id'leri gönderiliyor. Örnek veri
   * gösterilirken doldurulan satırların id'si sentetik (`"h-vadesiz"`);
   * sunucu onları zaten reddederdi ama göndermek anlamsız — bu sheet o durumda
   * hâlâ bir tasarım önizlemesi.
   */
  const kaydet = async () => {
    const gercekIdler = new Set(gercekHesaplar.map((h) => h.id));
    const girdiler = Object.entries(degerler)
      .filter(([id, metin]) => gercekIdler.has(id) && metin.trim() !== "")
      .map(([id, metin]) => ({ hesapId: id, kurusMetni: (paraKurusa(metin) ?? 0n).toString() }));

    if (girdiler.length === 0) {
      /* Örnek veri önizlemesinde kaydedilecek gerçek bir şey yok. */
      kapat();
      return;
    }

    setKaydediliyor(true);
    setHata(null);

    /* Ağ koptuğunda Server Action fırlatıyor; yakalanmazsa buton
       "Kaydediliyor…"da kalıyordu. */
    const sonuc = await bakiyeGuncelle(girdiler).catch(() => ({
      hata: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.",
    }));

    setKaydediliyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapat();
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Bakiye güncelle">
      {gorunenHesaplar.length === 0 ? (
        /* Mutabakat edilecek bir şey yok: hesap eklemeden bu ekranın işi yok. */
        <BosDurum
          ikon={<Ikon ad="bank" boy={40} />}
          baslik="Güncellenecek hesap yok"
          aciklama="Önce bir hesap ekle. Bakiye güncelleme, var olan hesapları gerçekle hizalamak içindir."
        />
      ) : (
        <>
          <p className="mx-1 mb-3 text-footnote text-[var(--label-2)]">
            Yalnızca değişenleri gir. Dokunmadığın hesap atlanır, eski tutarı korunur. Kartta güncel
            borcu yaz.
          </p>

          <ul className="overflow-hidden rounded-ios-lg bg-[var(--bg-card)]">
            {gorunenHesaplar.map((h, i) => {
              /* 🔴 BORÇ HESABINDA SORU "GÜNCEL BORÇ". Alan eksi işareti kabul
                 etmiyor; kart satırına yazılan 54.066 eskiden +54.066 ₺ varlık
                 olarak kaydediliyordu. İşareti sunucu çeviriyor, burada soru
                 ve mevcut değer aynı dille — borç, pozitif — soruluyor. */
              const borc = h.grup === "gider";
              return (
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
                      {tarih(h.sonSnapshot)} ·{" "}
                      {borc && h.bakiye <= 0n ? `borç ${tl(-h.bakiye)}` : tl(h.bakiye)}
                    </span>
                  </span>

                  {/* 132 → 152px: binlik ayırıcılar ve ₺ soneki için pay.
                "450.000,00 ₺" 132'de kırpılıyordu (ölçüldü). */}
                  <span className="relative shrink-0">
                    <input
                      id={`bakiye-${h.id}`}
                      data-bakiye-sira={i}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={borc ? "borç" : "—"}
                      value={degerler[h.id] ?? ""}
                      onChange={(o) =>
                        maskele(o.currentTarget, h.id, o.currentTarget.selectionStart ?? 0)
                      }
                      onKeyDown={(o) => tusaBas(o, i, h.id)}
                      onBlur={() => tamamla(h.id)}
                      aria-label={borc ? `${h.ad} güncel borç` : `${h.ad} yeni bakiye`}
                      // 17px: 16'nın altında iOS Safari odakta sayfayı yakınlaştırır
                      className="num h-11 w-[152px] rounded-ios-md bg-[var(--fill-3)] pl-9 pr-3 text-[17px] text-[var(--label)] transition-colors duration-[var(--sure-hizli)] placeholder:text-[var(--label-3)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
                    />
                    {/* İşaret solda, tutar devamında — kullanıcı kararı 10 Ağu 2026 */}
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[17px] text-[var(--label-3)]"
                    >
                      ₺
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Yapışkan değil: sheet içerik kadar yüksek, buton zaten görünür kalıyor.
          Cam zeminin üstüne opak bir bant koymak materyali ikiye bölüyordu. */}
          <div className="mt-4">
            {/* Hata butonun ÜSTÜNDE: kullanıcının gözü butondan sonuca inerken
                oraya düşüyor. `role="alert"` ekran okuyucuya da anında iletiyor. */}
            {hata !== null && (
              <p role="alert" className="mb-3 text-footnote text-[var(--red-metin)]">
                {hata}
              </p>
            )}

            <Buton
              boy="lg"
              className="w-full"
              disabled={dolduruldu === 0 || kaydediliyor}
              onClick={kaydet}
            >
              {kaydediliyor
                ? "Kaydediliyor…"
                : dolduruldu === 0
                  ? "Bakiye gir"
                  : `${dolduruldu} hesabı kaydet`}
            </Buton>
          </div>
        </>
      )}
    </Sheet>
  );
}
