"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { useOrnekVeri } from "@/components/layout/kabuk";
import { Sayfa } from "@/components/layout/sayfa";
import { BosDurum } from "@/components/ui/bos-durum";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { SifreGirdi } from "@/components/ui/sifre-girdi";
import { gorelizaman } from "@/lib/bicimle";
import { oturumlar } from "@/lib/ornek-ayarlar";

/** Minimum password length. */
const EN_AZ_KARAKTER = 12;

/**
 * Security: change the password and review open sessions. There is no password reset by email;
 * the admin sets a new one.
 */
export default function GuvenlikAyarlariSayfasi() {
  const [yeni, setYeni] = useState("");
  const [tekrar, setTekrar] = useState("");

  const kisa = yeni.length > 0 && yeni.length < EN_AZ_KARAKTER;
  const uyusmuyor = tekrar.length > 0 && tekrar !== yeni;
  const gecerli = yeni.length >= EN_AZ_KARAKTER && tekrar === yeni;

  /* Sample sessions are shown to admins only, see `lib/ornek-veri-kapisi.ts`. */
  const gorunenOturumlar = useOrnekVeri() ? oturumlar : [];
  const digerleri = gorunenOturumlar.filter((o) => !o.buCihaz);

  return (
    <Sayfa baslik="Güvenlik" geri={{ href: "/ayarlar", etiket: "Ayarlar" }} ekleButonu={false}>
      <div className="flex flex-col gap-6">
        <ListeGrup
          baslik="Şifreni değiştir"
          dipnot={`En az ${EN_AZ_KARAKTER} karakter. Şifreni değiştirdiğinde diğer cihazlardaki oturumların kapanır.`}
        >
          <div className="flex flex-col gap-4 px-5 py-4">
            <SifreGirdi etiket="Mevcut şifren" autoComplete="current-password" />
            <SifreGirdi
              etiket="Yeni şifre"
              autoComplete="new-password"
              value={yeni}
              onChange={(o) => setYeni(o.target.value)}
              hata={kisa ? `En az ${EN_AZ_KARAKTER} karakter olmalı` : undefined}
            />
            <SifreGirdi
              etiket="Yeni şifre (tekrar)"
              autoComplete="new-password"
              value={tekrar}
              onChange={(o) => setTekrar(o.target.value)}
              hata={uyusmuyor ? "İki şifre aynı değil" : undefined}
            />
            <div>
              <Buton disabled={!gecerli}>Şifreyi güncelle</Buton>
            </div>
          </div>
        </ListeGrup>

        <ListeGrup
          baslik="Açık oturumlar"
          dipnot="Tanımadığın bir cihaz görüyorsan önce onu kapat, sonra şifreni değiştir. Konum IP'den tahmin edilir — seyahatte ya da farklı bir bağlantıda beklenenden başka bir şehir görünebilir."
        >
          {gorunenOturumlar.length === 0 && (
            <BosDurum
              ikon={<Ikon ad="shield-check" boy={40} />}
              baslik="Kayıtlı oturum yok"
              aciklama="Bu bölüm hesabında açık olan cihazları listeler. Şifreni değiştirdiğinde diğer cihazlardaki oturumlar kapanır."
            />
          )}
          {gorunenOturumlar.map((oturum) => (
            <ListeSatir
              key={oturum.id}
              chevronlu={false}
              sol={
                <Ikon
                  ad={oturum.buCihaz ? "shield-check" : "clock"}
                  boy={18}
                  className={
                    oturum.buCihaz
                      ? "shrink-0 text-[var(--green-metin)]"
                      : "shrink-0 text-[var(--label-3)]"
                  }
                />
              }
              sag={
                oturum.buCihaz ? (
                  <Rozet ton="pozitif">Bu cihaz</Rozet>
                ) : (
                  <Buton boy="sm" gorunum="yikici-renkli">
                    Kapat
                  </Buton>
                )
              }
            >
              <span className="block text-body">
                {oturum.cihaz} · {oturum.tarayici}
              </span>
              <span className="block text-footnote text-[var(--label-2)]">
                {oturum.konum} · {gorelizaman(oturum.sonGorulme)}
              </span>
            </ListeSatir>
          ))}
        </ListeGrup>

        {digerleri.length > 0 && (
          <ListeGrup>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-center gap-2 px-5 py-[11px] text-body font-[590] text-[var(--red-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
            >
              <Ikon ad="exit" boy={16} />
              Diğer {digerleri.length} oturumu kapat
            </button>
          </ListeGrup>
        )}

        <p className="pb-2 text-footnote text-[var(--label-2)]">
          Şifreni unutursan sıfırlama bağlantısı gönderilemez — bu uygulama e-posta adresi
          toplamıyor. Yöneticinden yeni bir şifre iste.
        </p>
      </div>
    </Sayfa>
  );
}
