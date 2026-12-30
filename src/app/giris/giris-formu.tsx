"use client";

import { useActionState } from "react";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { SifreGirdi } from "@/components/ui/sifre-girdi";
import { type GirisDurumu, girisYap } from "./eylemler";

const BASLANGIC: GirisDurumu = {};

/** Sign-in form with username and password only. The server derives the internal email address. */
export function GirisFormu({ donus, bilgi }: { donus?: string; bilgi?: string }) {
  const [durum, eylem, bekliyor] = useActionState(girisYap, BASLANGIC);

  return (
    <form action={eylem} className="space-y-4">
      {donus && <input type="hidden" name="donus" value={donus} />}
      <Girdi
        etiket="Kullanıcı adı"
        name="kullaniciAdi"
        pattern="[a-z0-9_]{3,32}"
        required
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="kullanici_adi"
      />

      <SifreGirdi etiket="Şifre" name="sifre" required autoComplete="current-password" />

      {bilgi && !durum.hata && (
        <p
          role="status"
          className="rounded-ios-md bg-[var(--fill-2)] px-3 py-2.5 text-footnote text-[var(--label)]"
        >
          {bilgi}
        </p>
      )}

      {durum.hata && (
        <p
          role="alert"
          className="rounded-ios-md bg-[color-mix(in_srgb,var(--red)_15%,transparent)] px-3 py-2.5 text-footnote text-[var(--red-metin)]"
        >
          {durum.hata}
        </p>
      )}

      <Buton type="submit" boy="lg" disabled={bekliyor} className="w-full">
        {bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}
      </Buton>
    </form>
  );
}
