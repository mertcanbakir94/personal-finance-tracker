"use client";

import { useState } from "react";
import { CipGrup } from "@/components/form/secim";
import { type BildirimGirdisi, useBildirim } from "@/components/layout/bildirimler";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { yatirimGuncelle, yatirimSat, yatirimSil } from "@/features/yatirimlar/actions";
import { EN_UZUN_NOT } from "@/features/yatirimlar/tipler";
import { bugunIso, tarihUzun, tl, tlFiyat } from "@/lib/bicimle";
import { FON_ONDALIK, paraMikroya } from "@/lib/para-girisi";
import { LOT_ISLEM_ADI, type Lot, type VarlikSinifi } from "@/lib/portfoy-veri";

/**
 * Lot satırının eylemleri — **Düzenle · Sat · Sil**.
 *
 * 🔴 ÜÇÜ ÜÇ FARKLI ŞEY. En kolay karıştırılan ayrım bu, o yüzden ekranda da
 *    ayrı ayrı anlatılıyor:
 *
 *    · **Düzenle** — kaydı DÜZELTİR. Yanlış adet ya da fiyat girmişsin.
 *    · **Sat**     — GERÇEKLEŞMİŞ bir olay. Yeni bir satış kaydı doğar, geçmişte
 *                    kalır, adedi düşürür ve K/Z'yi realize eder.
 *    · **Sil**     — kayıt HİÇ OLMAMIŞ olur. Yanlışlıkla eklediğin içindir.
 *
 *    Satışı silmeyle karıştırmak en pahalı hata olurdu: sattığın bir hisseyi
 *    silmek, o kârı hiç kazanmamış gibi göstermek demek. Silme onayı bu yüzden
 *    kullanıcıyı açıkça "Sat"a yönlendiriyor.
 *
 * 🔴 LOTUN KENDİ SAYFASI YOK — `site-haritasi.md:280` iki seviye sınırı koyuyor
 *    (`/portfoy/[sembol]/lot/[id]` bilerek yok). Eylemler bu yüzden sheet'te
 *    (`:248`), silme çift onaylı (`:250`).
 */

type Mod = "menu" | "duzenle" | "sat" | "sil";

const ISLEM_SECENEKLERI = [
  { deger: "alis", etiket: "Alış" },
  { deger: "satis", etiket: "Satış" },
  { deger: "temettu", etiket: "Temettü" },
];

interface LotEylemSheetProps {
  lot: Lot;
  birim: string;
  /** Fiyat girdisinin ondalık sayısını belirliyor — fon NAV'ı 6 hane taşır. */
  sinif: VarlikSinifi;
  acik: boolean;
  kapat: () => void;
  /**
   * Yalnızca BAŞARILI silmeden sonra çağrılır — iptal ya da hata durumunda
   * değil. Çağıran, son lot silindiyse sayfadan çıkmak için kullanıyor:
   * pozisyon ortadan kalkınca detay sayfası `notFound()`a düşüyor ve kullanıcı
   * ölü bir 404'te kalıyordu.
   */
  silindi?: () => void;
}

/**
 * Adet → alanın başlangıç metni, TÜRKÇE yazımla ("0,4", "1234").
 *
 * 🔴 `String(adet)` DEĞİL: "1.234" üretiyordu. Sunucu artık noktayı binlik
 * okuyor (`para.ts › adetMetniniCoz`) — 1,234 paylık lotu düzenleyen
 * kullanıcıya dokunmadan 1234 pay kaydedilirdi. Gruplama da yok: "1.234"
 * yine binlik mi ondalık mı sorusunu açardı.
 */
const adetMetni = (adet: number): string =>
  adet === 0 ? "" : adet.toLocaleString("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });

export function LotEylemSheet({ lot, birim, sinif, acik, kapat, silindi }: LotEylemSheetProps) {
  const bildir = useBildirim();
  const [mod, setMod] = useState<Mod>("menu");
  const [islem, setIslem] = useState<string>(lot.islem);
  const [adet, setAdet] = useState(adetMetni(lot.adet));
  const [fiyat, setFiyat] = useState("");
  const [tarih, setTarih] = useState(lot.tarih);
  const [not, setNot] = useState(lot.not ?? "");
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /*
   * 🔴 SATIŞ TARİHİ BUGÜN, lotun tarihi değil. Alan önce `lot.tarih` ile
   * başlıyordu: Mart'ta alınan hisse Eylül'de satılınca satış sessizce Mart'a
   * yazılıyor, aradaki aylarda pozisyon yokmuş gibi görünüyordu. Düzenlemede
   * ise doğru başlangıç lotun kendi tarihi.
   */
  const modaGec = (yeni: Mod) => {
    if (yeni === "sat") setTarih(bugunIso());
    if (yeni === "duzenle") setTarih(lot.tarih);
    setHata(null);
    setMod(yeni);
  };

  const kapatVeSifirla = () => {
    setMod("menu");
    setHata(null);
    kapat();
  };

  /**
   * Ortak koşu: hata varsa göster, yoksa kapat ve onay bildirimi gönder.
   *
   * 🔴 HATA SHEET'İN İÇİNDE KALIYOR, bildirime çıkmıyor — HIG: "Use an alert —
   * not a notification — to display an error message." Kullanıcı burada bir
   * girdiyi düzeltecek; mesaj alanların yanında durmalı.
   *
   * 🔴 ONAY SHEET KAPANDIKTAN SONRA. Kapanan yüzeyin üstünde beliren bir kart
   * hangisinin hangisini kapattığını okunmaz hâle getirirdi.
   */
  const yurut = async (is: () => Promise<{ hata?: string }>, onay: BildirimGirdisi) => {
    setCalisiyor(true);
    setHata(null);
    const sonuc = await is();
    setCalisiyor(false);
    if (sonuc.hata !== undefined) {
      setHata(sonuc.hata);
      return;
    }
    kapatVeSifirla();
    bildir(onay);
  };

  /* 🔴 KURUŞ DEĞİL MİKRO-LİRA. `paraKurusa` fonun 6 ondalığını daha sunucuya
     varmadan siliyordu (`lib/para.ts › BirimFiyat`). */
  const mikroVeya = (metin: string): string | null => {
    const m = paraMikroya(metin);
    return m === null || m <= 0n ? null : m.toString();
  };

  const duzenlemeyiKaydet = () =>
    yurut(
      async () => {
        const mikro = mikroVeya(fiyat);
        if (mikro === null) return { hata: "Fiyat geçersiz." };
        return yatirimGuncelle(lot.id, {
          islem: islem === "satis" ? "satis" : islem === "temettu" ? "temettu" : "alis",
          tarih,
          miktarMetni: adet,
          mikroMetni: mikro,
          notMetni: not,
        });
      },
      { ton: "basari", baslik: "Lot güncellendi", aciklama: `${lot.sembol} · ${tarihUzun(tarih)}` },
    );

  const satisiKaydet = () =>
    yurut(
      async () => {
        const mikro = mikroVeya(fiyat);
        if (mikro === null) return { hata: "Satış fiyatı geçersiz." };
        return yatirimSat(lot.id, adet, mikro, tarih);
      },
      { ton: "basari", baslik: "Satış kaydedildi", aciklama: `${lot.sembol} · ${adet} ${birim}` },
    );

  const baslik =
    mod === "duzenle"
      ? "Kaydı düzenle"
      : mod === "sat"
        ? "Sat"
        : mod === "sil"
          ? "Kaydı sil"
          : `${lot.sembol} · kayıt`;

  return (
    <Sheet acik={acik} kapat={kapatVeSifirla} baslik={baslik} boy="yarim">
      <div className="flex flex-col gap-4">
        {/* Hangi kayıt üzerinde çalışıldığı her modda görünür — üç eylem de
            kalıcı sonuç doğuruyor, kullanıcı neye baktığını bilmeli. */}
        <p className="text-footnote text-[var(--label-2)]">
          {tarihUzun(lot.tarih)} ·{" "}
          {lot.islem === "temettu"
            ? tl(lot.tutar ?? 0n)
            : `${lot.adet.toLocaleString("tr-TR")} ${birim} × ${tlFiyat(lot.birimFiyat ?? 0n)}`}
        </p>

        {mod === "menu" && (
          <div className="flex flex-col gap-2">
            <Buton boy="lg" className="w-full" onClick={() => modaGec("duzenle")}>
              Düzenle
            </Buton>
            {/* Temettünün satışı olmaz — adet taşımıyor. */}
            {lot.islem !== "temettu" && (
              <Buton gorunum="renkli" boy="lg" className="w-full" onClick={() => modaGec("sat")}>
                Sat
              </Buton>
            )}
            <Buton gorunum="yikici" boy="lg" className="w-full" onClick={() => modaGec("sil")}>
              Sil
            </Buton>
          </div>
        )}

        {(mod === "duzenle" || mod === "sat") && (
          <div className="flex flex-col gap-4">
            {mod === "duzenle" && (
              <CipGrup
                secenekler={ISLEM_SECENEKLERI}
                deger={islem}
                degistir={setIslem}
                etiket="İşlem"
              />
            )}

            <div className="flex gap-3">
              {(mod === "sat" || islem !== "temettu") && (
                <Girdi
                  etiket={mod === "sat" ? "Satılan adet" : "Adet"}
                  inputMode="decimal"
                  placeholder="0"
                  className="flex-1"
                  value={adet}
                  onChange={(o) => setAdet(o.target.value)}
                  autoComplete="off"
                />
              )}
              <ParaGirdi
                etiket={
                  mod === "sat" ? "Satış fiyatı" : islem === "temettu" ? "Tutar" : "Birim fiyat"
                }
                deger={fiyat}
                degistir={setFiyat}
                ondalik={sinif === "fon" ? FON_ONDALIK : undefined}
                className="flex-1"
              />
            </div>

            <TarihGirdi etiket="Tarih" deger={tarih} degistir={setTarih} enGec={bugunIso()} />

            {/* Not yalnızca düzenlemede: gönderilmezse sunucu dokunmuyor,
                yani satış mevcut açıklamayı silmiyor (`yatirimGuncelle`). */}
            {mod === "duzenle" && (
              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Boş bırakırsan mevcut açıklama silinir."
                autoComplete="off"
                value={not}
                onChange={(o) => setNot(o.target.value)}
                maxLength={EN_UZUN_NOT}
              />
            )}

            {mod === "sat" && (
              <p className="text-footnote text-[var(--label-2)]">
                Satış yeni bir kayıt olarak eklenir; bu lot geçmişte kalır. Kâr/zarar gerçekleşir ve
                pozisyon sayfasında görünür.
              </p>
            )}

            <div className="flex gap-2">
              <Buton gorunum="renkli" boy="lg" className="flex-1" onClick={() => modaGec("menu")}>
                Vazgeç
              </Buton>
              <Buton
                gorunum="renkli"
                boy="lg"
                className="flex-1"
                disabled={calisiyor}
                onClick={mod === "sat" ? satisiKaydet : duzenlemeyiKaydet}
              >
                {calisiyor ? "Kaydediliyor…" : mod === "sat" ? "Satışı kaydet" : "Kaydet"}
              </Buton>
            </div>
          </div>
        )}

        {mod === "sil" && (
          <div className="flex flex-col gap-4">
            {/* Somut sonuç yazılıyor — "Emin misiniz?" hiçbir şey anlatmıyor.
                "Geri alamazsın" kalıbı projedeki üç yıkıcı onayda da birebir
                aynı: mikro-copy'de tutarlılık cümle çeşitliliğinden önce gelir,
                kullanıcı aynı sonucu her yerde aynı cümleden tanımalı
                (`ayarlar/veri/sifirla-karti.tsx`, `ayarlar/kullanicilar`). */}
            <p className="text-footnote text-[var(--label)]">
              Kayıt silinir ve ortalama maliyetin yeniden hesaplanır. Geri alamazsın.
            </p>
            <p className="text-footnote text-[var(--label-2)]">
              Hisseyi gerçekten sattıysan silme; bunun yerine{" "}
              <span className="font-[590]">Sat</span>'a bas, kâr/zararın geçmişte kalsın.
            </p>
            <div className="flex gap-2">
              <Buton gorunum="renkli" boy="lg" className="flex-1" onClick={() => modaGec("menu")}>
                Vazgeç
              </Buton>
              <Buton
                gorunum="yikici-renkli"
                boy="lg"
                className="flex-1"
                disabled={calisiyor}
                onClick={() =>
                  yurut(
                    async () => {
                      const sonuc = await yatirimSil(lot.id);
                      /* Yönlendirme kararı ÇAĞIRANDA: kaç lot kaldığını o
                       biliyor. Burada `router.push` çağırmak, sheet'i sayfa
                       yapısına bağımlı kılardı. */
                      if (sonuc.hata === undefined) silindi?.();
                      return sonuc;
                    },
                    {
                      /* Silme geri alınamıyor; ton "uyarı" çünkü haber iyi bir
                       sonuç değil, tamamlanmış bir kayıp. Süresi de daha uzun
                       (`bildirimler.ts › SURE`). */
                      ton: "uyari",
                      baslik: "Kayıt silindi",
                      aciklama: `${lot.sembol} · ${LOT_ISLEM_ADI[lot.islem]}`,
                    },
                  )
                }
              >
                {calisiyor ? "Siliniyor…" : "Kaydı sil"}
              </Buton>
            </div>
          </div>
        )}

        {hata !== null && <p className="text-footnote text-[var(--red-metin)]">{hata}</p>}
      </div>
    </Sheet>
  );
}
