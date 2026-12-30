"use client";

import { useEffect, useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { Sheet } from "@/components/ui/sheet";
import {
  adiDegistir,
  aktifligiDegistir,
  kullaniciSil,
  sifreAta,
} from "@/features/kullanicilar/actions";
import type { YonetilenKullanici } from "@/features/kullanicilar/tipler";
import { SifreKutusu } from "./sifre-kutusu";

const BOLUM = "flex flex-col gap-3 border-t-[0.5px] border-[var(--separator-v)] pt-5";

/**
 * User editing: name, password, active state and deletion. The username and the role cannot be
 * changed.
 */
export function KullaniciDuzenleSheet({
  kullanici,
  kapat,
}: {
  kullanici: YonetilenKullanici | null;
  kapat: () => void;
}) {
  const [ad, setAd] = useState("");
  const [sifre, setSifre] = useState<string | null>(null);
  const [silmeOnayi, setSilmeOnayi] = useState(false);
  const [hata, setHata] = useState<string | undefined>();
  const [islemde, basla] = useTransition();

  /* One sheet is reused for all users, so the state is reset on every opening. */
  useEffect(() => {
    if (!kullanici) return;
    setAd(kullanici.ad ?? "");
    setSifre(null);
    setSilmeOnayi(false);
    setHata(undefined);
  }, [kullanici]);

  if (!kullanici) return null;

  const calistir = (eylem: () => Promise<{ hata?: string }>) => {
    basla(async () => {
      const sonuc = await eylem();
      if (sonuc.hata) {
        setHata(sonuc.hata);
        return;
      }
      setHata(undefined);
      kapat();
    });
  };

  const yeniSifre = () => {
    basla(async () => {
      const sonuc = await sifreAta(kullanici.id);
      if (sonuc.hata || !sonuc.sifre) {
        setHata(sonuc.hata ?? "Şifre atanamadı. Tekrar dene.");
        return;
      }
      setHata(undefined);
      setSifre(sonuc.sifre);
    });
  };

  return (
    <Sheet acik kapat={kapat} baslik={`@${kullanici.kullaniciAdi}`}>
      {sifre !== null ? (
        <SifreKutusu sifre={sifre} bitir={kapat} />
      ) : (
        <div className="flex flex-col gap-5">
          <form
            className="flex flex-col gap-3"
            onSubmit={(o) => {
              o.preventDefault();
              calistir(() => adiDegistir(kullanici.id, ad));
            }}
          >
            <Girdi
              etiket="Görünen ad"
              value={ad}
              onChange={(o) => {
                setAd(o.target.value);
                if (hata) setHata(undefined);
              }}
              maxLength={60}
              autoComplete="off"
              disabled={islemde}
            />
            <Buton
              type="submit"
              boy="sm"
              className="self-start"
              disabled={islemde || ad.trim() === (kullanici.ad ?? "")}
            >
              Adı kaydet
            </Buton>
          </form>

          <div className={BOLUM}>
            <div>
              <p className="text-body">Şifre</p>
              <p className="text-footnote text-[var(--label-2)]">
                Yeni şifre üretilir ve bir kez gösterilir. Eski şifre anında geçersiz olur.
              </p>
            </div>
            <Buton
              boy="sm"
              gorunum="renkli"
              className="self-start"
              onClick={yeniSifre}
              disabled={islemde}
            >
              Yeni şifre ata
            </Buton>
          </div>

          <div className={BOLUM}>
            <div>
              <p className="text-body">{kullanici.aktif ? "Hesabı kapat" : "Hesabı aç"}</p>
              <p className="text-footnote text-[var(--label-2)]">
                {kullanici.benMiyim
                  ? "Kendi hesabını kapatamazsın — sonra geri giremezsin."
                  : kullanici.aktif
                    ? "Oturumu hemen düşer, verisi durur. İstediğinde geri açabilirsin."
                    : "Kullanıcı yeniden giriş yapabilir hâle gelir."}
              </p>
            </div>
            <Buton
              boy="sm"
              gorunum={kullanici.aktif ? "yikici-renkli" : "renkli"}
              className="self-start"
              disabled={islemde || kullanici.benMiyim}
              onClick={() => calistir(() => aktifligiDegistir(kullanici.id, !kullanici.aktif))}
            >
              {kullanici.aktif ? "Pasifleştir" : "Aktifleştir"}
            </Buton>
          </div>

          {/* Admins cannot delete themselves, and deletion needs a second confirmation. */}
          {!kullanici.benMiyim && (
            <div className={BOLUM}>
              {silmeOnayi ? (
                <>
                  <p className="flex items-start gap-2 text-subhead text-[var(--red-metin)]">
                    <Ikon ad="triangle-warning" boy={16} className="mt-0.5 shrink-0" />
                    <span>
                      {kullanici.kullaniciAdi} ve tüm finansal verisi silinsin mi? Geri alamazsın.
                    </span>
                  </p>
                  <div className="flex gap-2">
                    <Buton
                      boy="sm"
                      gorunum="yikici"
                      disabled={islemde}
                      onClick={() => calistir(() => kullaniciSil(kullanici.id))}
                    >
                      {islemde ? "Siliniyor…" : "Kalıcı olarak sil"}
                    </Buton>
                    <Buton boy="sm" gorunum="renkli" onClick={() => setSilmeOnayi(false)}>
                      Vazgeç
                    </Buton>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-body">Kullanıcıyı sil</p>
                    <p className="text-footnote text-[var(--label-2)]">
                      Hesapları, işlemleri ve geçmişi de gider. Yalnızca erişimi kesmek istiyorsan
                      pasifleştir.
                    </p>
                  </div>
                  <Buton
                    boy="sm"
                    gorunum="yikici-renkli"
                    className="self-start"
                    onClick={() => setSilmeOnayi(true)}
                  >
                    <Ikon ad="trash" />
                    Kullanıcıyı sil
                  </Buton>
                </>
              )}
            </div>
          )}

          {hata && <p className="text-footnote text-[var(--red-metin)]">{hata}</p>}
        </div>
      )}
    </Sheet>
  );
}
