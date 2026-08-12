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

/**
 * Kimlik kartı — Ayarlar'ın en üstü.
 *
 * iOS'ta Ayarlar'ın ilk satırı her zaman "sen kimsin"dir. Burada ek bir
 * gerekçesi var: masaüstünde bu bilgi sidebar'ın profil satırında duruyor ama
 * **mobilde sidebar yok** — kullanıcının hangi hesapla girdiğini görebildiği
 * tek yer burası.
 *
 * Ad `profiller.ad`'a yazılıyor (`adiGuncelle`). Kullanıcı adı, rol ve aktiflik
 * buradan DEĞİŞTİRİLEMEZ — onları RLS politikası `with check` ile sabitliyor.
 */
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
    /* Taslağı BURADA tazeliyoruz: `useState(gorunenAd)` yalnızca ilk mount'ta
       çalışır, kaydedilen ad ise sonradan sunucudan geliyor. Tazelenmezse
       ikinci düzenlemede alan eski adla açılırdı. */
    setTaslak(gorunenAd);
    setHata(undefined);
    setDuzenlemede(true);
  };

  const kaydet = () => {
    if (!degisti) {
      /* Değişiklik yoksa ağa hiç çıkma — kullanıcı için sonuç aynı. */
      setDuzenlemede(false);
      return;
    }
    basla(async () => {
      const sonuc = await adiGuncelle(temiz);
      if (sonuc.hata) {
        /* 🔴 Hata varken düzenleme MODU AÇIK kalıyor: alanı kapatmak
           kullanıcının yazdığını silip "kaydedildi" izlenimi verirdi. */
        setHata(sonuc.hata);
        return;
      }
      setHata(undefined);
      setDuzenlemede(false);
    });
  };

  return (
    <ListeGrup>
      {/*
        `flex-wrap` KALKTI. Daha önce şarttı: rozet ve metinli "Düzenle" birlikte
        ~180px yiyor, 375px'te metne 35px kalıyor ve ad tek harfe iniyordu
        (ölçülmüştü). Rozet artık kullanıcı adı satırında, buton da 44px'lik bir
        ikon — sağ taraf 180px'ten 44'e indi, sarmaya gerek kalmadı. Tek satır
        kalması avatarla butonun hizasını da garantiliyor.
      */}
      <div className="flex items-center gap-4 px-5 py-5">
        {/*
          Avatarın kendisi seçiciyi açıyor — iOS'ta da profil fotoğrafına
          dokunmak onu değiştirir. Ayrı bir "Avatar değiştir" satırı aynı işi
          bir dokunuş uzağa taşırdı.
        */}
        <button
          type="button"
          onClick={() => setSeciciAcik(true)}
          aria-label="Avatarı değiştir"
          className="group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]"
        >
          <Avatar ad={gorunenAd} boy="size-16" className="text-title-3" />
          {/* Kalem rozeti: avatarın tıklanabilir olduğunu söyleyen tek işaret */}
          <span
            aria-hidden
            className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full border-2 border-[var(--bg-card)] bg-[var(--blue-aksiyon)] text-white transition-transform duration-[var(--sure-hizli)] group-hover:scale-110"
          >
            <Ikon ad="pencil" boy={11} />
          </span>
        </button>

        {duzenlemede ? (
          /*
            Gerçek bir `form`: tek satırlık bir alanda Enter'a basmak kaydetmek
            demektir. `div` içindeyken Enter hiçbir şey yapmıyor, kullanıcı da
            fareye uzanmak zorunda kalıyordu.
          */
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
                /* Yazmaya başlayınca eski hata mesajı düşsün — ekranda duran
                   uyarı artık geçerli olmayan bir değere aitti. */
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
              {/*
                Rozet kullanıcı adının ÖNÜNDE: ikisi de kimliğin parçası ve aynı
                satırda okunuyorlar. Sağ tarafta dururken ayrı bir aksiyon
                grubuna aitmiş gibi görünüyordu.

                Rozet yalnızca yöneticide. "Kullanıcı" rozeti basmak bilgi
                taşımaz — herkes kullanıcı; işaretlenmesi gereken ayrıcalıktır.
              */}
              <p className="flex items-center gap-2 text-subhead text-[var(--label-2)]">
                {kullanici.rol === "admin" && <Rozet>Yönetici</Rozet>}
                <span className="truncate">@{kullanici.kullaniciAdi}</span>
              </p>
            </div>

            {/*
              İkon buton: 44×44 dokunma hedefi, 16px glif (HIG). Metinli
              butondan çok daha dar olduğu için ada kalan yer büyüyor — 375px'te
              ad artık kırpılmıyor. Satır `items-center` olduğu için avatarın
              tam hizasında duruyor.
            */}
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

      {/* Kapanınca monteden çıkar (gerekçe `layout/aksiyon-sheet.tsx`) — seçici
          her açılışta kayıtlı avatarı yeniden okur. */}
      {seciciAcik && <AvatarSecici acik kapat={() => setSeciciAcik(false)} ad={gorunenAd} />}
    </ListeGrup>
  );
}

/**
 * Avatar seçici — 28 memoji, YÜKLEME YOK.
 *
 * 🔴 Yükleme bilinçli olarak dışarıda: kullanıcı fotoğrafı depolamak bu
 * uygulamanın hiç istemediği bir sorumluluk (saklama, boyutlandırma, içerik
 * denetimi, silme hakkı). Sabit bir setten seçmek aynı kişiselleştirmeyi
 * sıfır veri sorumluluğuyla veriyor.
 *
 * Seçili olan mavi halka + tik ile işaretli — renk tek sinyal değil (HIG).
 */
function AvatarSecici({ acik, kapat, ad }: { acik: boolean; kapat: () => void; ad: string }) {
  const [secili, setSecili] = useState<string | null>(null);

  /* Kayıt `localStorage`'ta; render sırasında okunamaz (sunucuda yok), mount'ta
     okunuyor. İlk boyamayı bu değil, layout'taki bloklayıcı betik çiziyor. */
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
        {/*
          `p-1`: seçili hücrenin halkası `outline-2` + `outline-offset-2` ile
          4px dışarı taşıyor; sheet ise `overflow-hidden` olduğu için ilk
          sütunun halkası sol kenardan kırpılıyordu (ölçüldü). Izgaranın kendi
          iç dolgusu bu payı veriyor — sheet'in dolgusunu büyütmek diğer
          içerikleri de kaydırırdı.
        */}
        <ul className="grid grid-cols-5 gap-3 p-1 sm:grid-cols-7">
          {/*
            🔴 "Baş harfleri kullan" ızgaranın İLK hücresi, altta ayrı bir
            buton değil. Seçimi geri almak da bir seçim; aynı ızgarada, aynı
            biçimde ve aynı işaretlerle (halka + tik) durması gerekiyor.
            Aşağıda ayrı bir satırdayken listeden kopuk, ikinci sınıf bir
            eylem gibi duruyordu.
          */}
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

/**
 * Görünüm + ana para birimi.
 *
 * 🔴 Görünüm ÜÇ durumlu, iki değil. Sidebar'daki güneş/ay anahtarı hızlı
 * geçiş için; oraya "sistem" durumu sıkıştırılamaz ve bir kez dokunan
 * kullanıcı bir daha işletim sistemine dönemez. Ayarlar kanonik yer olduğu
 * için üçüncü durum burada yaşıyor — macOS'un Görünüm segmentiyle aynı.
 */
export function GenelBolum() {
  /*
   * Sunucu kullanıcının temasını bilemez. "sistem" ile başlayıp mount'ta
   * düzeltmek hidrasyon uyuşmazlığını engelliyor; segment göstergesi transform
   * ile kaydığı için düzeltme sıçrama değil kısa bir kayma olarak görünüyor.
   */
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
      {/*
        Segmentli kontrol satırın SAĞINA sığmıyor: üç segment + etiket 375px'te
        birbirini eziyor. Etiket üstte, kontrol altta tam genişlikte — iOS'un
        da dar bağlamda yaptığı yerleşim.
      */}
      {/*
        Kontroller `max-w-xs` ile sınırlı. Kart genişliğine yayıldıklarında
        masaüstünde ~530px'e uzuyorlardı; segmentli kontrol iOS'ta bir
        seçicidir, bir araç çubuğu değil — o genişlikte gösterge de kayarken
        abartılı bir yol kat ediyordu (ölçüldü).
      */}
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

/**
 * Çıkış — kartın içinde tek satır, ortalanmış kırmızı metin (iOS deseni).
 *
 * Onay sorulmuyor: eylemin bedeli yeniden giriş yapmak, yani geri dönüşü var.
 * Onay diyaloğu burada gereksiz sürtünme olurdu.
 *
 * 🔴 Masaüstünde GİZLİ. Orada sidebar'ın altında birebir aynı eylem zaten
 * duruyor; ikisi birden görünürken ekranda iki ayrı "çıkış" varmış gibi
 * oluyordu. `ProfilButonu`'nun `md:hidden` gerekçesiyle aynı: bir eylemin tek
 * bir kanonik yeri olur.
 */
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
