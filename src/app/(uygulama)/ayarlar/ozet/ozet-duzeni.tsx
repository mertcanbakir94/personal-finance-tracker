"use client";

import { useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { Sayfa } from "@/components/layout/sayfa";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { SiralanabilirListe } from "@/components/ui/siralanabilir-liste";
import {
  type OzetWidgetId,
  siraCoz,
  VARSAYILAN_SIRA,
  varsayilanMi,
  widgetTanimi,
} from "@/config/ozet-widgetlari";
import { sinif } from "@/lib/sinif";
import { siraKaydet, varsayilanaDon } from "./eylemler";

/** Tam genişlik eylem satırı — `CikisSatiri` ile aynı geometri (iOS deseni). */
const EYLEM_SATIRI =
  "flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-5 py-[11px] text-left text-body transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]";

/**
 * Özet düzeni — widget kartlarının sırası.
 *
 * 🔴 Ekranın TAMAMI düzenleme modu; ayrıca bir "Düzenle" düğmesi yok. iOS'ta
 * düzenleme modu, aynı listenin hem gezinme hem düzenleme yaptığı yerlerde
 * gerekiyor (HIG: *"In iOS and iPadOS, people must enter an edit mode before
 * they can select table items."*). Burada listenin başka bir işi yok —
 * kullanıcı buraya zaten sırayı değiştirmeye geliyor. Fazladan bir mod
 * anahtarı, Apple'ın "Ana Ekranı Düzenle" ve "Denetim Merkezini Özelleştir"
 * yüzeylerinde de olmadığı gibi, yalnızca bir dokunuş eklerdi.
 *
 * 🔴 Değişiklik ANINDA kaydediliyor, "Kaydet" düğmesi yok. Tek bir tercih için
 * taslak/kaydet modeli kurmak, kullanıcıyı yarım kalmış bir düzenle baş başa
 * bırakma riskini de getirirdi. Bunun karşılığı **geri alma**: HIG *"Prefer
 * letting people undo a drag-and-drop operation."* diyor; son taşıma tek
 * dokunuşla geri alınıyor.
 */
export function OzetDuzeni({ baslangic }: { baslangic: OzetWidgetId[] }) {
  const [sira, setSira] = useState<OzetWidgetId[]>(baslangic);
  /** Tek adımlık geri alma yastığı. `null` = geri alınacak bir şey yok. */
  const [oncekiSira, setOncekiSira] = useState<OzetWidgetId[] | null>(null);
  const [kaydediliyor, basla] = useTransition();

  const uygula = (yeni: OzetWidgetId[], onceki: OzetWidgetId[] | null) => {
    setOncekiSira(onceki);
    setSira(yeni);
    basla(() => {
      void siraKaydet(yeni);
    });
  };

  /* `SiralanabilirListe` ham `string[]` veriyor; aynı doğrulayıcıdan geçirmek
     hem tipi daraltıyor hem de bileşen bir hata yaparsa ekranın eksik
     açılmasını engelliyor. */
  const siraDegisti = (yeni: string[]) => uygula(siraCoz(yeni.join(",")), sira);

  const geriAl = () => {
    if (!oncekiSira) return;
    uygula(oncekiSira, null);
  };

  const sifirla = () => {
    if (varsayilanMi(sira)) return;
    setOncekiSira(sira);
    setSira([...VARSAYILAN_SIRA]);
    basla(() => {
      void varsayilanaDon();
    });
  };

  const satirlar = sira.map((id) => ({ id, etiket: widgetTanimi(id).ad }));
  const varsayilan = varsayilanMi(sira);

  return (
    <Sayfa baslik="Özet düzeni" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      <div className="flex flex-col gap-6">
        {/*
          Başlık ve dipnot `ListeGrup`un "disarida" yerleşimiyle aynı hizada
          (px-5 · mb-2 · mt-2). `SiralanabilirListe` kendi kartını çizdiği için
          `ListeGrup`un içine konamıyor — iç içe iki kart yüzeyi olurdu.
        */}
        <section className="flex flex-col">
          <div className="mb-2 px-5">
            <h2 className="text-headline">Kart sırası</h2>
          </div>

          <SiralanabilirListe
            ogeler={satirlar}
            degistir={siraDegisti}
            etiket="Özet widget sırası"
            satir={(oge) => {
              const w = widgetTanimi(oge.id as OzetWidgetId);
              return (
                <>
                  <span
                    aria-hidden
                    className="grid size-7 shrink-0 place-items-center rounded-[7px] text-white"
                    style={{ background: w.tile }}
                  >
                    <Ikon ad={w.ikon} boy={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-body">{w.ad}</span>
                      {/*
                        Rozet dar ekranda gizli: 375px'te ada 115px kalıyor ve
                        rozet o payı yiyip adı 41px'e düşürüyordu (ölçüldü).
                        Bilgi dipnotta duruyor.

                        🔴 Gizleme SARMALAYICIDA, `Rozet`in `className`inde
                        değil: `lib/sinif.ts` yalnızca birleştirici, `Rozet`
                        kendi `inline-flex`ini yazıyor ve kaynak sırası
                        kazanıyor — `hidden` sessizce etkisiz kalıyordu.
                        `lg:contents` sarmalayıcıyı düzenden kaldırıyor, rozet
                        de kendi sınıflarıyla olduğu gibi kalıyor.
                      */}
                      {w.tamGenislik && (
                        <span className="hidden lg:contents">
                          <Rozet>Tam genişlik</Rozet>
                        </span>
                      )}
                    </span>
                    {/* Açıklama yalnızca geniş ekranda: mobilde satır tek
                        satırlık kalıyor ve ad kırpılmadan sığıyor. */}
                    <span className="hidden truncate text-footnote text-[var(--label-2)] sm:block">
                      {w.aciklama}
                    </span>
                  </span>
                </>
              );
            }}
          />

          <p className="mt-2 px-5 text-footnote text-[var(--label-2)]">
            Tutamağı sürükle ya da ok butonlarını kullan. Klavyeyle: tutamağa odaklan, yukarı ve
            aşağı oklarla taşı. Değişiklik anında kaydedilir.
          </p>
        </section>

        <ListeGrup
          baslik="Geri al"
          dipnot="Veri tazeliği kartı ızgarada tam genişlik kaplar; tek sayılı bir sıraya düştüğünde yanında boşluk kalır."
        >
          <button
            type="button"
            onClick={geriAl}
            aria-disabled={oncekiSira === null}
            className={sinif(
              EYLEM_SATIRI,
              oncekiSira === null ? "text-[var(--label-3)]" : "text-[var(--blue-metin)]",
            )}
          >
            {/* Yatayda aynalanmış yenileme oku = "geri al" (iOS'un undo glifi) */}
            <Ikon ad="refresh" boy={16} className="-scale-x-100 shrink-0" />
            Son taşımayı geri al
          </button>

          <button
            type="button"
            onClick={sifirla}
            aria-disabled={varsayilan}
            className={sinif(
              EYLEM_SATIRI,
              varsayilan ? "text-[var(--label-3)]" : "text-[var(--blue-metin)]",
            )}
          >
            <Ikon ad="list" boy={16} className="shrink-0" />
            Varsayılan sıraya dön
            {varsayilan && (
              <span className="ml-auto text-footnote text-[var(--label-3)]">Zaten varsayılan</span>
            )}
          </button>
        </ListeGrup>

        <ListeGrup dipnot="Sıra bu tarayıcıda saklanır. Başka bir cihazda giriş yaptığında varsayılan sırayla açılır.">
          <ListeSatir
            href="/"
            sol={
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-items-center rounded-[7px] text-white"
                style={{ background: "var(--blue-aksiyon)" }}
              >
                <Ikon ad="home" boy={16} />
              </span>
            }
            sag={
              kaydediliyor ? (
                <span className="text-footnote text-[var(--label-3)]">Kaydediliyor…</span>
              ) : null
            }
          >
            <span className="block text-body">Özet'i gör</span>
            <span className="block truncate text-footnote text-[var(--label-2)]">
              Yeni sırayı ekranda kontrol et
            </span>
          </ListeSatir>
        </ListeGrup>
      </div>
    </Sayfa>
  );
}
