"use client";

import { Ikon } from "@/components/ikon";
import { useAksiyon, useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { Kart } from "@/components/ui/kart";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Metrik } from "@/components/ui/metrik";
import { Rozet } from "@/components/ui/rozet";
import { type HesapKaydi, kayittanHesap } from "@/features/hesaplar/tipler";
import { tarih, tl } from "@/lib/bicimle";
import { HESAP_TIPI_ADI, HESAP_TIPI_IKONU, type Hesap, hesaplar } from "@/lib/ornek-veri";
import type { Kurus } from "@/lib/para";

/** Wallet: total cash and how it is split between accounts. */

/** Group total as `bigint`, never `number`. */
const topla = (liste: readonly Hesap[], sec: (h: Hesap) => Kurus): Kurus =>
  liste.reduce<Kurus>((toplam, h) => toplam + sec(h), 0n);

/** Right side of an account row: amount and last snapshot date. */
function TutarSutunu({ tutar, gun }: { tutar: Kurus; gun: string }) {
  return (
    <span className="text-right">
      <span className="num block text-body text-[var(--label)]">{tl(tutar)}</span>
      <span className="block text-caption-1 text-[var(--label-3)]">{tarih(gun)}</span>
    </span>
  );
}

function SatirIkonu({ hesap }: { hesap: Hesap }) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
    >
      <Ikon ad={HESAP_TIPI_IKONU[hesap.tip]} boy={16} />
    </span>
  );
}

export function CuzdanIcerik({ kayitlar }: { kayitlar: readonly HesapKaydi[] }) {
  const ac = useAksiyon();
  const ornekVeri = useOrnekVeri();
  const gorunenHesaplar =
    kayitlar.length > 0 ? kayitlar.map(kayittanHesap) : ornekVeri ? hesaplar : [];

  const nakitHesaplar = gorunenHesaplar.filter((h) => h.grup === "cuzdan");
  const kartlar = gorunenHesaplar.filter((h) => h.tip === "kredi_karti");

  /* The total includes only accounts that count towards net worth, so it matches the summary
     page. */
  const toplanacakNakit = nakitHesaplar.filter((h) => h.netDegereDahil);
  const toplamNakit = topla(toplanacakNakit, (h) => h.bakiye);
  const toplamFark = topla(toplanacakNakit, (h) => h.fark);

  /* Card balances are negative when there is debt; the sign is flipped for display. */
  const toplanacakKartlar = kartlar.filter((h) => h.netDegereDahil);
  const kartBorcu = topla(toplanacakKartlar, (h) => -h.bakiye);

  /* ISO dates have a fixed width, so string order is chronological. */
  const sonGuncelleme = toplanacakNakit.reduce(
    (enSon, h) => (h.sonSnapshot > enSon ? h.sonSnapshot : enSon),
    toplanacakNakit[0]?.sonSnapshot ?? "",
  );

  if (gorunenHesaplar.length === 0) {
    return (
      <Sayfa baslik="Cüzdan" ekleButonu={false}>
        <BosDurum
          ikon={<Ikon ad="wallet" boy={44} />}
          baslik="Henüz hesap yok"
          aciklama="Banka hesabını ekle; nakitin hangi hesapta ne kadar durduğu buradan izlenir."
          eylem={
            <Buton boy="lg" onClick={() => ac("hesap")}>
              <Ikon ad="plus" />
              Hesap ekle
            </Buton>
          }
        />
      </Sayfa>
    );
  }

  return (
    <Sayfa baslik="Cüzdan" ekleButonu={false}>
      <div className="flex flex-col gap-6">
        {/* 1. Total cash and actions */}
        <Kart className="flex flex-col">
          <Metrik etiket="Toplam nakit" deger={toplamNakit} fark={toplamFark} />

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-[var(--label-2)]">
            <Ikon ad="clock" boy={12} />
            {toplanacakNakit.length} hesap
            {toplanacakNakit.length < nakitHesaplar.length && (
              <> · {nakitHesaplar.length - toplanacakNakit.length} hesap toplama girmiyor</>
            )}
            {sonGuncelleme !== "" && <> · son güncelleme {tarih(sonGuncelleme)}</>}
            {toplanacakKartlar.length > 0 && <Rozet ton="uyari">Kart borcu {tl(kartBorcu)}</Rozet>}
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Buton boy="lg" className="w-full sm:w-auto" onClick={() => ac("nakit")}>
              <Ikon ad="plus" />
              Nakit ekle
            </Buton>
            <Buton
              boy="lg"
              gorunum="renkli"
              className="w-full sm:w-auto"
              onClick={() => ac("hesap")}
            >
              <Ikon ad="bank" />
              Hesap ekle
            </Buton>
          </div>
        </Kart>

        {/* 2. Accounts */}
        {nakitHesaplar.length > 0 && (
          <ListeGrup
            baslik="Hesaplar"
            dipnot="Tutarlar en son kaydettiğin değer. Değişince Nakit ekle ile güncelle — eski değer silinmez, tarihli seriye yeni bir nokta eklenir."
          >
            {nakitHesaplar.map((hesap) => (
              <ListeSatir
                key={hesap.id}
                href={`/hesap/${hesap.id}`}
                sol={<SatirIkonu hesap={hesap} />}
                sag={<TutarSutunu tutar={hesap.bakiye} gun={hesap.sonSnapshot} />}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-body">{hesap.ad}</span>
                  {!hesap.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {HESAP_TIPI_ADI[hesap.tip]} · {hesap.kurum}
                </span>
              </ListeSatir>
            ))}
          </ListeGrup>
        )}

        {/* 3. Credit cards, not included in the total */}
        {kartlar.length > 0 && (
          <ListeGrup
            baslik="Kredi kartları"
            dipnot="Borç. Yukarıdaki toplam nakde katılmaz; net servete negatif girer."
          >
            {kartlar.map((kart) => (
              <ListeSatir
                key={kart.id}
                href={`/hesap/${kart.id}`}
                sol={<SatirIkonu hesap={kart} />}
                sag={<TutarSutunu tutar={kart.bakiye} gun={kart.sonSnapshot} />}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-body">{kart.ad}</span>
                  {!kart.netDegereDahil && <Rozet>Net servete girmiyor</Rozet>}
                </span>
                <span className="block truncate text-footnote text-[var(--label-2)]">
                  {HESAP_TIPI_ADI[kart.tip]} · {kart.kurum}
                </span>
              </ListeSatir>
            ))}
          </ListeGrup>
        )}

        <ListeGrup>
          <ListeSatir
            href="/ayarlar/hesaplar"
            sol={
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--fill-3)] text-[var(--label-2)]"
              >
                <Ikon ad="settings" boy={16} />
              </span>
            }
          >
            <span className="block text-body text-[var(--blue-metin)]">Hesapları yönet</span>
            <span className="block text-footnote text-[var(--label-2)]">
              Ayarlar → Hesaplar · yatırım hesapları ve arşiv de orada
            </span>
          </ListeSatir>
        </ListeGrup>
      </div>
    </Sayfa>
  );
}
