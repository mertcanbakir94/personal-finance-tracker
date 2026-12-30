"use client";

import { useState, useTransition } from "react";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import { kullaniciOlustur } from "@/features/kullanicilar/actions";
import { KULLANICI_ADI_DESENI } from "@/features/kullanicilar/tipler";
import { SifreKutusu } from "./sifre-kutusu";

/** Duration of the closing animation in ms; the state is reset afterwards. */
const KAPANMA_MS = 300;

/** New user in two steps: form, then the generated password. */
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
    /* The reset waits for the closing animation, and must happen so the password does not stay
       in memory. */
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
            /* An empty field shows no error. Server errors appear only when the format is valid. */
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
