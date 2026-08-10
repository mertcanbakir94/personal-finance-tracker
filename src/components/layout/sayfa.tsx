"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { useAksiyon, useKullanici } from "@/components/layout/kabuk";
import { UstBar } from "@/components/layout/ust-bar";
import { Avatar } from "@/components/ui/avatar";
import { Buton } from "@/components/ui/buton";

/**
 * Kimlik rozeti — oturumdaki kullanıcıyı gösterir, dokununca Ayarlar'a gider.
 * Baş harf rozeti; avatar fotoğrafı yok, e-posta hiç toplanmadığı için
 * gravatar benzeri bir kaynak da yok.
 *
 * Masaüstünde gizli: orada aynı bilgi sidebar'ın üstündeki profil satırında
 * zaten duruyor, ikisi birden gösterilirse iki farklı "profil" varmış gibi olur.
 *
 * ⚠️ 10 Ağu 2026'dan beri Ayarlar **mobil tab bar'da da bir sekme**
 * (`config/navigasyon.ts › SEKMELER`). Yani mobilde /ayarlar'a iki giriş var:
 * bu rozet ve sekme. Rozet duruyor çünkü işi yalnızca gezinme değil — mobilde
 * sidebar olmadığından oturumdaki kullanıcının kim olduğunu gösteren tek yer
 * burası. Salt gezinme olsaydı "bir eylemin tek kanonik yeri olur" kuralı
 * gereği kaldırılırdı; kaldırma kararı kullanıcıya bırakıldı.
 */
function ProfilButonu() {
  const kullanici = useKullanici();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  return (
    <Link
      href="/ayarlar"
      aria-label={`${gorunenAd} · Ayarlar`}
      // 44×44 dokunma hedefi: görsel rozet 32 ama tıklama alanı HIG eşiğinde
      className="grid size-11 place-items-center rounded-full text-[var(--label-vib)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] md:hidden"
    >
      {/*
        Mobilde avatar 32 → 36 → 40. NavBar 92px yüksekliğinde ve yanındaki
        large title 34px; 36'da rozet hâlâ küçük kalıyordu.
        40, sarmalayıcının 44px'lik dokunma hedefine sığan en büyük değer —
        her kenarda 2px pay kalıyor. Daha büyütmek ya hedefi şişirir ya da
        HIG'in 44 eşiğini bozar.
      */}
      <Avatar ad={gorunenAd} boy="size-10" className="text-[15px]" />
    </Link>
  );
}

interface SayfaProps {
  baslik: string;
  /** Başlığın sağındaki sayfaya özgü aksiyon — profil ikonunun solunda durur */
  aksiyon?: ReactNode;
  /** iOS large title deseni; detay sayfalarında kapatılır */
  buyukBaslik?: boolean;
  /** Verilirse başlığın solunda iOS geri butonu çıkar */
  geri?: { href: string; etiket: string };
  /**
   * Genel **Ekle** butonu. Ayarlar ağacında kapalı: oradaki her ekranın kendi
   * ekleme fiili var ("Hesap ekle", "Kullanıcı ekle") ve global bir "Ekle"
   * onların yanında ikinci bir birincil aksiyon olurdu (HIG bunu istemiyor).
   */
  ekleButonu?: boolean;
  children: ReactNode;
}

/**
 * iOS geri butonu — chevron + gidilecek ekranın adı.
 *
 * Etiket "Geri" değil hedefin ADI: HIG geri butonunun nereye götürdüğünü
 * söylemesini ister, kullanıcı yığında nerede olduğunu böyle bilir.
 *
 * ⚠️ Etiket dar ekranda GİZLENMİYOR. Önce `hidden sm:inline` ile düşürülmüştü;
 * 375px'te buton 36×44'e iniyordu, yani HIG'in 44×44 dokunma hedefinin
 * altında (ölçüldü). iPhone'da iOS de etiketi göstermeye devam eder — yer
 * var, başlık `truncate` ile kendi payına çekiliyor.
 */
function GeriButonu({ href, etiket }: { href: string; etiket: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 flex h-11 items-center gap-1 rounded-ios-sm pl-2 pr-3 text-body text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
    >
      <Ikon ad="angle-right" boy={16} className="rotate-180" />
      {etiket}
    </Link>
  );
}

/**
 * Sayfa kabuğu — NavBar + içerik. Her sayfa kendi `UstBar`'ını kurmak yerine
 * bunu kullanır ki profil ikonu tek bir yerde tanımlansın; aksi hâlde bir
 * ekranda unutulur ve Ayarlar oradan erişilemez olur.
 */
export function Sayfa({
  baslik,
  aksiyon,
  buyukBaslik = true,
  geri,
  ekleButonu = true,
  children,
}: SayfaProps) {
  const ac = useAksiyon();

  return (
    <>
      <UstBar
        baslik={baslik}
        buyukBaslik={buyukBaslik}
        geri={geri && <GeriButonu href={geri.href} etiket={geri.etiket} />}
        sagAksiyon={
          <>
            {aksiyon}
            <ProfilButonu />
          </>
        }
        buyukBaslikAksiyon={
          /*
           * Birincil aksiyon sayfanın sağ üst köşesinde, başlığın hizasında.
           * Mobilde gizli: ayrık **+** butonu zaten tab bar'da duruyor ve HIG
           * aynı ekranda iki birincil aksiyon butonu istemiyor.
           */
          /*
           * Gizleme sarmalayıcıda: `Buton` kendi `inline-flex`'ini yazıyor ve
           * `sinif()` düz bir birleştirici olduğu için `hidden` sınıfı sırayla
           * kazanamıyor — 375px'te buton yine görünüyordu (ölçüldü).
           */
          ekleButonu && (
            <span className="hidden md:block">
              <Buton onClick={() => ac()}>
                <Ikon ad="plus" />
                Ekle
              </Buton>
            </span>
          )
        }
      />
      {children}
    </>
  );
}
