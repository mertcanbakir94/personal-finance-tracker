"use client";

import { useEffect, useState, useTransition } from "react";
import { Ikon } from "@/components/ikon";
import { useKullanici } from "@/components/layout/kabuk";
import { basHarfler } from "@/components/layout/sidebar";
import { Avatar } from "@/components/ui/avatar";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ListeGrup } from "@/components/ui/liste";
import { Rozet } from "@/components/ui/rozet";
import { SegmentliKontrol } from "@/components/ui/segmentli-kontrol";
import { Sheet } from "@/components/ui/sheet";
import { AVATARLAR, avatariKaldir, avatariUygula, avatarYolu, kayitliAvatar } from "@/lib/avatar";
import { PARA_BIRIMLERI, type ParaBirimi } from "@/lib/ornek-ayarlar";
import { sinif } from "@/lib/sinif";
import { kayitliTema, sistemeBirak, temayiUygula } from "@/lib/tema";
import { adiGuncelle } from "./eylemler";

/** Profile card. On mobile there is no sidebar, so this is where the signed-in user is shown. */
export function ProfilKarti() {
  const kullanici = useKullanici();
  const gorunenAd = kullanici.ad?.trim() || kullanici.kullaniciAdi;

  const [duzenlemede, setDuzenlemede] = useState(false);
  const [taslak, setTaslak] = useState(gorunenAd);
  const [hata, setHata] = useState<string | undefined>();
  const [seciciAcik, setSeciciAcik] = useState(false);
  const [kaydediliyor, basla] = useTransition();

  const temiz = taslak.trim();
  const degisti = temiz !== gorunenAd;

  const duzenlemeyiAc = () => {
    /* `useState` reads its initial value only on mount, so the draft is refreshed when editing
       starts. */
    setTaslak(gorunenAd);
    setHata(undefined);
    setDuzenlemede(true);
  };

  const kaydet = () => {
    if (!degisti) {
      /* Skip the request when nothing changed. */
      setDuzenlemede(false);
      return;
    }
    basla(async () => {
      const sonuc = await adiGuncelle(temiz);
      if (sonuc.hata) {
        /* Keep the editor open on error so the input is not lost. */
        setHata(sonuc.hata);
        return;
      }
      setHata(undefined);
      setDuzenlemede(false);
    });
  };

  return (
    <ListeGrup>
      <div className="flex items-center gap-4 px-5 py-5">
        <button
          type="button"
          onClick={() => setSeciciAcik(true)}
          aria-label="Avatarı değiştir"
          className="group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
        >
          <Avatar ad={gorunenAd} boy="size-16" className="text-title-3" />
          <span
            aria-hidden
            className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-2 border-[var(--bg-card)] bg-[var(--blue-aksiyon)] text-white transition-transform duration-[var(--sure-hizli)] group-hover:scale-110"
          >
            <Ikon ad="pencil" boy={11} />
          </span>
        </button>

        {duzenlemede ? (
          /* A real form, so that Enter submits. */
          <form
            className="flex min-w-0 flex-1 flex-col gap-3"
            onSubmit={(o) => {
              o.preventDefault();
              kaydet();
            }}
          >
            <Girdi
              etiket="Görünen ad"
              value={taslak}
              onChange={(o) => {
                setTaslak(o.target.value);
                if (hata) setHata(undefined);
              }}
              hata={hata}
              maxLength={60}
              autoComplete="off"
              autoFocus
              disabled={kaydediliyor}
            />
            <div className="flex gap-2">
              <Buton type="submit" boy="sm" disabled={temiz === "" || kaydediliyor}>
                {kaydediliyor ? "Kaydediliyor…" : "Kaydet"}
              </Buton>
              <Buton
                type="button"
                boy="sm"
                gorunum="renkli"
                disabled={kaydediliyor}
                onClick={() => {
                  setTaslak(gorunenAd);
                  setHata(undefined);
                  setDuzenlemede(false);
                }}
              >
                Vazgeç
              </Buton>
            </div>
          </form>
        ) : (
          <>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-title-3">{gorunenAd}</p>
              <p className="flex items-center gap-2 text-subhead text-[var(--label-2)]">
                {kullanici.rol === "admin" && <Rozet>Yönetici</Rozet>}
                <span className="truncate">@{kullanici.kullaniciAdi}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={duzenlemeyiAc}
              aria-label="Görünen adı düzenle"
              className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
            >
              <Ikon ad="pencil" boy={16} />
            </button>
          </>
        )}
      </div>

      {/* Unmounted when closed, so the picker re-reads the stored avatar on every opening. */}
      {seciciAcik && <AvatarSecici acik kapat={() => setSeciciAcik(false)} ad={gorunenAd} />}
    </ListeGrup>
  );
}

/** Avatar picker with a fixed set. Uploads are intentionally not supported. */
function AvatarSecici({ acik, kapat, ad }: { acik: boolean; kapat: () => void; ad: string }) {
  const [secili, setSecili] = useState<string | null>(null);

  /* The choice is stored in `localStorage`, which can only be read after mount. */
  useEffect(() => {
    if (acik) setSecili(kayitliAvatar());
  }, [acik]);

  const sec = (id: string) => {
    avatariUygula(id);
    setSecili(id);
  };

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Avatar seç">
      <div className="flex flex-col gap-4">
        <ul className="grid grid-cols-5 gap-3 p-1 sm:grid-cols-7">
          <li>
            <button
              type="button"
              onClick={() => {
                avatariKaldir();
                setSecili(null);
              }}
              aria-pressed={secili === null}
              aria-label="Baş harfleri kullan"
              className={sinif(
                "relative grid aspect-square w-full place-items-center rounded-full",
                "bg-[var(--fill-2)] text-[15px] font-[590] text-[var(--label)]",
                "transition-transform duration-[var(--sure-hizli)] hover:scale-105",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                secili === null &&
                  "outline outline-2 outline-offset-2 outline-[var(--blue-aksiyon)]",
              )}
            >
              {basHarfler(ad)}
              {secili === null && (
                <span
                  aria-hidden
                  className="absolute -bottom-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-[var(--blue-aksiyon)] text-white"
                >
                  <Ikon ad="check" boy={11} />
                </span>
              )}
            </button>
          </li>

          {AVATARLAR.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => sec(id)}
                aria-pressed={secili === id}
                aria-label={`Avatar ${id.slice(1)}`}
                className={sinif(
                  "relative aspect-square w-full rounded-full bg-cover bg-center",
                  "transition-transform duration-[var(--sure-hizli)] hover:scale-105",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                  secili === id &&
                    "outline outline-2 outline-offset-2 outline-[var(--blue-aksiyon)]",
                )}
                style={{ backgroundImage: `url(${avatarYolu(id)})` }}
              >
                {secili === id && (
                  <span
                    aria-hidden
                    className="absolute -bottom-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-[var(--blue-aksiyon)] text-white"
                  >
                    <Ikon ad="check" boy={11} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

type GorunumSecimi = "sistem" | "acik" | "koyu";

const GORUNUM_SECENEKLERI = [
  { deger: "sistem" as const, etiket: "Sistem" },
  { deger: "acik" as const, etiket: "Açık" },
  { deger: "koyu" as const, etiket: "Koyu" },
];

/** Appearance and base currency. The appearance has three states: system, light and dark. */
export function GenelBolum() {
  /* The server does not know the theme, so rendering starts with "system" to avoid a hydration
     mismatch. */
  const [gorunum, setGorunum] = useState<GorunumSecimi>("sistem");
  const [paraBirimi, setParaBirimi] = useState<ParaBirimi>("TRY");

  useEffect(() => {
    setGorunum(kayitliTema() ?? "sistem");
  }, []);

  const gorunumuDegistir = (secim: GorunumSecimi) => {
    setGorunum(secim);
    if (secim === "sistem") sistemeBirak();
    else temayiUygula(secim);
  };

  return (
    <ListeGrup baslik="Genel">
      <div className="flex flex-col gap-3 px-5 py-4">
        <div>
          <p className="text-body">Görünüm</p>
          <p className="text-footnote text-[var(--label-2)]">
            Sistem seçiliyken cihazının açık/koyu ayarını izler
          </p>
        </div>
        <SegmentliKontrol
          etiket="Görünüm"
          secenekler={GORUNUM_SECENEKLERI}
          deger={gorunum}
          degistir={gorunumuDegistir}
          className="max-w-xs"
        />
      </div>

      <div className="flex flex-col gap-3 border-t-[0.5px] border-[var(--separator-v)] px-5 py-4">
        <div>
          <p className="text-body">Ana para birimi</p>
          <p className="text-footnote text-[var(--label-2)]">
            Net servetin hangi birimde okunacağı. Kayıtlar kendi para biriminde kalır; dönüşüm
            yalnızca gösterimde yapılır.
          </p>
        </div>
        <SegmentliKontrol
          etiket="Ana para birimi"
          secenekler={PARA_BIRIMLERI}
          deger={paraBirimi}
          degistir={setParaBirimi}
          className="max-w-xs"
        />
      </div>
    </ListeGrup>
  );
}

/** Sign-out row, hidden on desktop where the sidebar has the same action. */
export function CikisSatiri({ cikisYap }: { cikisYap: () => void }) {
  return (
    <ListeGrup className="md:hidden">
      <button
        type="button"
        onClick={cikisYap}
        className="flex min-h-11 w-full items-center justify-center gap-2 px-5 py-[11px] text-body font-[590] text-[var(--red-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)] active:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
      >
        <Ikon ad="exit" boy={16} />
        Çıkış yap
      </button>
    </ListeGrup>
  );
}
