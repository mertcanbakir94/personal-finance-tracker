"use client";

import { useState } from "react";
import { Ikon } from "@/components/ikon";
import { Buton } from "@/components/ui/buton";
import { ListeGrup, ListeSatir } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import type { YonetilenKullanici } from "@/features/kullanicilar/tipler";
import { gorelizaman } from "@/lib/bicimle";
import { KullaniciDuzenleSheet } from "./kullanici-duzenle-sheet";
import { KullaniciEkleSheet } from "./kullanici-ekle-sheet";

/**
 * Alt kullanıcı yönetimi — yalnızca yönetici.
 *
 * Veri sunucudan geliyor (`page.tsx` → `kullanicilariListele`); bu bileşen
 * yalnızca çiziyor ve sheet açıyor. Eylemlerden sonra `revalidatePath` listeyi
 * tazeliyor, burada ayrı bir yerel kopya tutulmuyor — iki gerçek kaynağı olsaydı
 * biri diğerinden sapardı.
 *
 * 🔴 Silme değil **pasifleştirme** varsayılan yol. Pasif hesap ilk istekte
 * oturumsuz sayılır (`oturumProfili`, `aktif_mi !== true` ise null döner) ama
 * verisi durur. Silmek kullanıcının bütün finansal geçmişini de götürür.
 */
export function KullaniciListesi({ kullanicilar }: { kullanicilar: YonetilenKullanici[] }) {
  const [ekleAcik, setEkleAcik] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState<YonetilenKullanici | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {/* Başlık yok: sayfanın kendi başlığı zaten "Kullanıcılar" — kartın
          üstünde ikinci kez yazmak aynı sözcüğü üst üste okutuyordu. */}
      <ListeGrup dipnot="Her kullanıcı yalnızca kendi verisini görür. Yönetici de başkasının hesaplarını göremez — yönetici yetkisi kullanıcı açmak ve kapatmakla sınırlı.">
        {kullanicilar.map((k) => (
          <ListeSatir
            key={k.id}
            chevronlu={false}
            sag={
              <>
                {k.rol === "admin" && <Rozet>Yönetici</Rozet>}
                {!k.aktif && <Rozet ton="negatif">Pasif</Rozet>}
                {/*
                  İkon buton: 44×44 dokunma hedefi, 16px glif (HIG). Metinli
                  "Düzenle" her satırda ~80px yiyordu ve dar ekranda ad ile
                  rozetin yerini alıyordu — profil kartındaki kalemle aynı desen.
                */}
                <button
                  type="button"
                  onClick={() => setDuzenlenen(k)}
                  aria-label={`${k.kullaniciAdi} kullanıcısını düzenle`}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
                >
                  <Ikon ad="pencil" boy={16} />
                </button>
              </>
            }
          >
            {/* Ad boş olabilir (yalnızca kullanıcı adıyla açılmış hesap) — o
                zaman satır adsız kalmasın diye kullanıcı adına düşüyor. */}
            <span className="block truncate text-body">{k.ad ?? k.kullaniciAdi}</span>
            <span className="block truncate text-footnote text-[var(--label-2)]">
              @{k.kullaniciAdi} ·{" "}
              {k.sonGiris === null ? "hiç giriş yapmadı" : `son giriş ${gorelizaman(k.sonGiris)}`}
            </span>
          </ListeSatir>
        ))}
      </ListeGrup>

      {/*
        macOS Sistem Ayarları deseni: eylem kartın İÇİNDE bir satır değil,
        kartın ALTINDA sağa yaslı bir buton (referans: Sistem Ayarları → Odak →
        "Odak Ekle…"). Yatay dolgu yok — buton kartın sağ KENARIYLA hizalanıyor;
        dipnot ise `px-5` ile satır içeriğine hizalı kalıyor, macOS'ta da ikisi
        farklı hizada.

        Kart içindeki eski satır kaldırıldı: orada "ekle" bir liste öğesi gibi
        görünüyordu, oysa listenin bir üyesi değil onun üzerinde çalışan bir
        eylem.
      */}
      <div className="-mt-3 flex justify-end">
        {/*
          `boy="md"` (44px), macOS'un ~24px'lik push butonundan iri. Bilerek:
          bu ekran mobilde de açılıyor ve HIG'in 44px dokunma hedefi ekran
          türüne göre gevşemiyor. `sm` (32px) referansa daha yakın dururdu ama
          parmakla kullanılamazdı.
        */}
        <Buton boy="md" gorunum="renkli" onClick={() => setEkleAcik(true)}>
          <Ikon ad="user-add" />
          Kullanıcı ekle
        </Buton>
      </div>

      {/* Kapanınca monteden çıkar (gerekçe `layout/aksiyon-sheet.tsx`). Burada
          ek bir sebep var: sheet bir kez gösterilen üretilmiş şifreyi tutuyor,
          kapandıktan sonra bellekte kalmamalı. */}
      {ekleAcik && <KullaniciEkleSheet acik kapat={() => setEkleAcik(false)} />}
      <KullaniciDuzenleSheet kullanici={duzenlenen} kapat={() => setDuzenlenen(null)} />
    </div>
  );
}
