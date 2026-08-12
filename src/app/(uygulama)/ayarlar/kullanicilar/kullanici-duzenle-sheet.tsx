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

/** Bölümleri ayıran ince çizgi — dört eylem grubunda da aynı. */
const BOLUM = "flex flex-col gap-3 border-t-[0.5px] border-[var(--separator-v)] pt-5";

/**
 * Kullanıcı düzenleme — ad, şifre, aktiflik, silme.
 *
 * Kullanıcı adı ve rol burada YOK, bilinçli olarak:
 *   · Kullanıcı adı kimliğin kendisi; değişirse geçmiş kayıtların kime ait
 *     olduğu okunamaz hâle gelir. RLS politikası da onu sabitliyor.
 *   · Rol değişimi hâlâ açık bir ürün sorusu (akış dokümanı §11.2) — "ikinci
 *     yönetici olacak mı" kararı verilmeden yetki yükseltme düğmesi konmaz.
 *
 * 🔴 Yıkıcı eylemler kendine uygulanamaz: yönetici kendini kapatırsa geri
 * giremez (şifremi-unuttum yok), silerse hiç dönemez. Sunucu da aynı kuralı
 * uyguluyor — buradaki engelleme kolaylık, kapı değil.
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

  /* Sheet tek örnek, kullanıcı değişerek geliyor — durum her açılışta yeniden
     kurulmalı, yoksa bir öncekinin adı ve açık kalmış silme onayı yeni
     kullanıcıya taşınır. */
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
        /* Hata varken sheet AÇIK kalıyor: kapatmak "oldu" izlenimi verirdi. */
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

          {/*
            Silme kendine kapalı ve tek dokunuşla olmuyor. Onay metni mikro-copy
            kuralına uyuyor: ne olacağını ve geri alınamayacağını SÖYLÜYOR,
            "emin misin?" diye sormuyor (akış dokümanı §10).
          */}
          {!kullanici.benMiyim && (
            <div className={BOLUM}>
              {silmeOnayi ? (
                <>
                  <p className="flex items-start gap-2 text-subhead text-[var(--red-metin)]">
                    <Ikon ad="triangle-warning" boy={16} className="mt-0.5 shrink-0" />
                    <span>
                      {kullanici.kullaniciAdi} kullanıcısı ve tüm finansal verisi silinsin mi? Bu
                      geri alınamaz.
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
