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
 * User management, admins only. The list comes from the server and is refreshed with
 * `revalidatePath`.
 */
export function KullaniciListesi({ kullanicilar }: { kullanicilar: YonetilenKullanici[] }) {
  const [ekleAcik, setEkleAcik] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState<YonetilenKullanici | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <ListeGrup dipnot="Her kullanıcı yalnızca kendi verisini görür. Yönetici de başkasının hesaplarını göremez — yönetici yetkisi kullanıcı açmak ve kapatmakla sınırlı.">
        {kullanicilar.map((k) => (
          <ListeSatir
            key={k.id}
            chevronlu={false}
            sag={
              <>
                {k.rol === "admin" && <Rozet>Yönetici</Rozet>}
                {!k.aktif && <Rozet ton="negatif">Pasif</Rozet>}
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
            {/* The display name can be empty; the username is shown instead. */}
            <span className="block truncate text-body">{k.ad ?? k.kullaniciAdi}</span>
            <span className="block truncate text-footnote text-[var(--label-2)]">
              @{k.kullaniciAdi} ·{" "}
              {k.sonGiris === null ? "hiç giriş yapmadı" : `son giriş ${gorelizaman(k.sonGiris)}`}
            </span>
          </ListeSatir>
        ))}
      </ListeGrup>

      <div className="-mt-3 flex justify-end">
        <Buton boy="md" gorunum="renkli" onClick={() => setEkleAcik(true)}>
          <Ikon ad="user-add" />
          Kullanıcı ekle
        </Buton>
      </div>

      {/* Unmounted when closed, because the sheet holds a one-time password. */}
      {ekleAcik && <KullaniciEkleSheet acik kapat={() => setEkleAcik(false)} />}
      <KullaniciDuzenleSheet kullanici={duzenlenen} kapat={() => setDuzenlenen(null)} />
    </div>
  );
}
