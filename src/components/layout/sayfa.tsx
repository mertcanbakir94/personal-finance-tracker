"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Ikon } from "@/components/ikon";
import { useAksiyon, useKullanici } from "@/components/layout/kabuk";
import { UstBar } from "@/components/layout/ust-bar";
import { Avatar } from "@/components/ui/avatar";
import { Buton } from "@/components/ui/buton";

/** Identity badge that links to the settings. */
function ProfilButonu() {
  const kullanici = useKullanici();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  return (
    <Link
      href="/ayarlar"
      aria-label={`${gorunenAd} · Ayarlar`}
      className="grid size-11 place-items-center rounded-full text-[var(--label-vib)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] md:hidden"
    >
      <Avatar ad={gorunenAd} boy="size-10" className="text-[15px]" />
    </Link>
  );
}

interface SayfaProps {
  baslik: string;
  aksiyon?: ReactNode;
  buyukBaslik?: boolean;
  geri?: { href: string; etiket: string };
  ekleButonu?: boolean;
  children: ReactNode;
}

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
