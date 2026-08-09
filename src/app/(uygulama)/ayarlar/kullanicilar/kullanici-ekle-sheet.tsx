"use client";

import { useState, useTransition } from "react";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import { kullaniciOlustur } from "@/features/kullanicilar/actions";
import { KULLANICI_ADI_DESENI } from "@/features/kullanicilar/tipler";
import { SifreKutusu } from "./sifre-kutusu";

/** Sheet kapanma animasyonunun süresi — durum ondan sonra sıfırlanıyor. */
const KAPANMA_MS = 300;

/**
 * Yeni alt kullanıcı.
 *
 * İki aşamalı: form → şifre. Şifre görünürken form geri gelmiyor, çünkü o
 * noktada kullanıcı zaten oluşmuş durumda; formu açık bırakmak "kaydetmedim
 * galiba" diye ikinci bir hesap açtırırdı.
 *
 * Kullanıcı adı sunucuda TEKRAR doğrulanıyor — buradaki desen anında geri
 * bildirim için, kapı değil.
 */
export function KullaniciEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const [kullaniciAdi, setKullaniciAdi] = useState("");
  const [ad, setAd] = useState("");
  const [sifre, setSifre] = useState<string | null>(null);
  const [hata, setHata] = useState<string | undefined>();
  const [gonderiliyor, basla] = useTransition();

  const temizAd = kullaniciAdi.trim().toLowerCase();
  const gecerli = KULLANICI_ADI_DESENI.test(temizAd);

  const kapatVeSifirla = () => {
    kapat();
    /* Sıfırlama gecikmeli: sheet kapanma animasyonu sırasında hâlâ görünür ve
       alanların bir anda boşalması göze çarpıyor. Yine de sıfırlanmak ZORUNDA —
       sonraki açılışta bir önceki kullanıcının adı duruyor olamaz. */
    setTimeout(() => {
      setKullaniciAdi("");
      setAd("");
      setSifre(null);
      setHata(undefined);
    }, KAPANMA_MS);
  };

  const olustur = () => {
    basla(async () => {
      const sonuc = await kullaniciOlustur({ kullaniciAdi: temizAd, ad });
      if (sonuc.hata || !sonuc.sifre) {
        setHata(sonuc.hata ?? "Kullanıcı oluşturulamadı. Tekrar dene.");
        return;
      }
      setHata(undefined);
      setSifre(sonuc.sifre);
    });
  };

  return (
    <Sheet acik={acik} kapat={kapatVeSifirla} baslik="Kullanıcı ekle">
      {sifre === null ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(o) => {
            o.preventDefault();
            if (gecerli && !gonderiliyor) olustur();
          }}
        >
          <Girdi
            etiket="Kullanıcı adı"
            value={kullaniciAdi}
            onChange={(o) => {
              setKullaniciAdi(o.target.value);
              if (hata) setHata(undefined);
            }}
            /* Alan boşken kızarma yok: henüz yanlış yapmamış birini uyarmak
               olurdu. Sunucudan gelen hata (ad alınmış) desen geçerliyken
               gösteriliyor. */
            hata={temizAd !== "" && !gecerli ? "3-32 karakter; küçük harf, rakam ve _" : hata}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="küçük harf, boşluksuz"
            disabled={gonderiliyor}
          />
          <Girdi
            etiket="Görünen ad"
            value={ad}
            onChange={(o) => setAd(o.target.value)}
            autoComplete="off"
            maxLength={60}
            disabled={gonderiliyor}
          />

          <p className="text-footnote text-[var(--label-2)]">
            Şifre otomatik üretilir ve bir kez gösterilir. Kullanıcı adı sonradan değiştirilemez.
          </p>

          <div className="pt-1">
            <Buton type="submit" boy="lg" className="w-full" disabled={!gecerli || gonderiliyor}>
              {gonderiliyor ? "Oluşturuluyor…" : "Kullanıcıyı oluştur"}
            </Buton>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-body">
            <span className="font-[590]">{temizAd}</span> oluşturuldu.
          </p>
          <SifreKutusu sifre={sifre} bitir={kapatVeSifirla} />
        </div>
      )}
    </Sheet>
  );
}
