"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Adim, Sihirbaz } from "@/components/form/adim";
import { CipGrup, SecimListesi, type SecimSecenegi } from "@/components/form/secim";
import { Ikon } from "@/components/ikon";
import { useOrnekVeri } from "@/components/layout/kabuk";
import { Alan } from "@/components/ui/alan";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { ParaGirdi } from "@/components/ui/para-girdi";
import { Sheet } from "@/components/ui/sheet";
import { TarihGirdi } from "@/components/ui/tarih-girdi";
import { ALTIN_YERLERI, BANKALAR, bankaAdi } from "@/config/bankalar";
import {
  ANA_URUNLER,
  type AnaUrun,
  altUrunler,
  anaUrunTanimi,
  FIYAT_ETIKETI,
  ISLEM_SECENEKLERI,
  MIKTAR_ETIKETI,
  URUN_NOTU,
} from "@/config/yatirim-taksonomi";
import { bugunIso } from "@/lib/bicimle";
import { KUR_ONDALIK } from "@/lib/para-girisi";
import { pozisyonlar } from "@/lib/portfoy-veri";

/**
 * Yatırım ekle — üç adım: **ne aldın → alt ürün → detaylar**.
 * Tam spesifikasyon: `../../../../03-urun/akislar/ekle-akislari.md` §4.3.
 *
 * 🔴 İLK SORU "NE ALDIN", İŞLEM TİPİ DEĞİL.
 *
 * Eski form ilk satırda `ALIŞ · SATIŞ · TEMETTÜ · BEDELSİZ · BEDELLİ · SPLIT`
 * gösteriyordu. Son üçü BIST kurumsal aksiyonu: girişlerin ~%1'i, üstelik altın,
 * döviz ve vadeli mevduat için tamamen anlamsız. Kullanıcının kafasındaki soru
 * "ne aldım", muhasebe olayının adı değil. Kurumsal aksiyonların yeni yeri
 * `/portfoy/[sembol]` detayı — pozisyon zaten oradayken.
 *
 * 🔴 Adım 1 değişince adım 2 ve 3 sıfırlanır. Döviz→Altın geçişinde "Dolar"
 * seçili kalsaydı "altın · Dolar" gibi imkânsız bir kayıt üretilirdi.
 *
 * 🔴 Kur veya fiyat o tarihte yoksa **1:1 varsayılmaz** (AGENTS §3). Geçmiş
 * tarih seçilince beliren uyarı bu kuralın kullanıcıya bakan yüzü.
 *
 * ⚠️ Faz 1: kayıt yok. Faz 2'de işlem anında kur ve gram altın fiyatı
 * DONDURULACAK (`fx_rate` + `fx_rate_source`).
 */

const ANA_URUN_SECENEKLERI: readonly SecimSecenegi<AnaUrun>[] = ANA_URUNLER.map((u) => ({
  deger: u.anahtar,
  etiket: u.ad,
  aciklama: u.aciklama,
  ikon: u.ikon,
}));

const BANKA_SECENEKLERI: readonly SecimSecenegi<string>[] = BANKALAR.map((b) => ({
  deger: b.anahtar,
  etiket: b.ad,
}));

const ALTIN_YERI_SECENEKLERI: readonly SecimSecenegi<string>[] = ALTIN_YERLERI.map((y) => ({
  deger: y.anahtar,
  etiket: y.ad,
}));

/** Sembol araması yalnızca aynı sınıftaki pozisyonlarda yapılır. */
const ARAMA_SINIFI: Partial<Record<AnaUrun, string>> = { hisse: "hisse", fon: "fon" };

export function YatirimEkleSheet({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const router = useRouter();
  /* Sembol önerileri örnek pozisyonlardan geliyor — yalnızca yöneticiye
     (`lib/ornek-veri-kapisi.ts`). Alt kullanıcıya başkasının portföyündeki
     sembolleri önermek hem sızıntı hem yanıltıcı. */
  const gorunenPozisyonlar = useOrnekVeri() ? pozisyonlar : [];
  const [aktif, setAktif] = useState(1);
  const [ana, setAna] = useState<AnaUrun | null>(null);
  const [alt, setAlt] = useState<string | null>(null);
  const [altAdi, setAltAdi] = useState<string | null>(null);
  const [sembol, setSembol] = useState("");
  const [islem, setIslem] = useState("alis");
  const [islemTarihi, setIslemTarihi] = useState(bugunIso);
  const [vadeBaslangici, setVadeBaslangici] = useState(bugunIso);
  /* Vade bitişi boş başlıyor — bankanın verdiği tarih, tahmin edilemez. */
  const [vadeBitisi, setVadeBitisi] = useState("");
  const [altinYeri, setAltinYeri] = useState<string | null>(null);
  /* Para maskeleri kontrollü çalışıyor (biçimlenmiş metni geri yazıyorlar),
     bu yüzden bu dört alan artık kontrolsüz değil. */
  const [anapara, setAnapara] = useState("");
  const [temettuTutari, setTemettuTutari] = useState("");
  const [fiyat, setFiyat] = useState("");
  const [komisyon, setKomisyon] = useState("");

  const tanim = ana ? anaUrunTanimi(ana) : null;

  /* Ana ürün değişince alt ürün ve arama kutusu sıfırlanır — yoksa
     "altın · Dolar" gibi imkânsız bir kombinasyon ekranda kalır. */
  const anaSec = (u: AnaUrun) => {
    setAna(u);
    setAlt(null);
    setAltAdi(null);
    setSembol("");
    setIslem("alis");
    setAltinYeri(null);
    setAktif(2);
  };

  const altSec = (anahtar: string, ad: string) => {
    setAlt(anahtar);
    setAltAdi(ad);
    setAktif(3);
  };

  /* Sembol araması: yalnızca aynı sınıftaki pozisyonlar. Boş aramada öneri
     göstermek listeyi gürültüye çeviriyordu. */
  const arama = sembol.trim().toLocaleLowerCase("tr");
  const oneriler =
    ana && arama !== ""
      ? gorunenPozisyonlar.filter(
          (p) =>
            p.sinif === ARAMA_SINIFI[ana] &&
            (p.sembol.toLocaleLowerCase("tr").includes(arama) ||
              p.ad.toLocaleLowerCase("tr").includes(arama)),
        )
      : [];

  const bilinenSembol = gorunenPozisyonlar.some((p) => p.sembol === sembol.toLocaleUpperCase("tr"));
  const gecmisTarih = islemTarihi < bugunIso();
  const temettu = islem === "temettu";
  const hazir = ana !== null && alt !== null;

  return (
    <Sheet acik={acik} kapat={kapat} baslik="Yatırım ekle">
      <Sihirbaz>
        <Adim no={1} baslik="Ne aldın?" ozet={tanim?.ad} acik={aktif === 1} ac={() => setAktif(1)}>
          <SecimListesi
            secenekler={ANA_URUN_SECENEKLERI}
            deger={ana}
            degistir={anaSec}
            etiket="Yatırım ürünü"
          />
        </Adim>

        {ana && tanim && (
          <Adim
            no={2}
            baslik={tanim.altBaslik}
            ozet={altAdi}
            acik={aktif === 2}
            ac={() => setAktif(2)}
            not={URUN_NOTU[ana]}
          >
            {tanim.altSecim === "liste" && (
              <CipGrup
                secenekler={altUrunler(ana).map((a) => ({ deger: a.anahtar, etiket: a.ad }))}
                deger={alt}
                degistir={(anahtar) => {
                  const bulunan = altUrunler(ana).find((a) => a.anahtar === anahtar);
                  altSec(anahtar, bulunan?.ad ?? anahtar);
                }}
                etiket={tanim.altBaslik}
              />
            )}

            {tanim.altSecim === "banka" && (
              <SecimListesi
                secenekler={BANKA_SECENEKLERI}
                deger={alt}
                degistir={(b) => altSec(b, bankaAdi(b))}
                etiket="Banka"
              />
            )}

            {tanim.altSecim === "arama" && (
              <div>
                <Girdi
                  etiket={ana === "hisse" ? "Sembol" : "Fon kodu"}
                  placeholder={ana === "hisse" ? "THYAO, ASELS…" : "TTE, AFA…"}
                  value={sembol}
                  onChange={(o) => setSembol(o.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                />

                {oneriler.length > 0 && (
                  <ul className="mt-2 overflow-hidden rounded-ios-md bg-[var(--fill-3)]">
                    {oneriler.map((p) => (
                      <li key={p.sembol}>
                        <button
                          type="button"
                          onClick={() => {
                            setSembol(p.sembol);
                            altSec(p.sembol, `${p.sembol} · ${p.ad}`);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-3.5 text-left transition-colors duration-[var(--sure-hizli)] last:border-b-0 hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]"
                        >
                          <span className="num shrink-0 text-subhead font-[590]">{p.sembol}</span>
                          <span className="min-w-0 flex-1 truncate text-footnote text-[var(--label-2)]">
                            {p.ad}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {sembol.trim() !== "" && !bilinenSembol && oneriler.length === 0 && (
                  <div className="mt-2 flex flex-col items-start gap-2">
                    <p className="text-footnote text-[var(--label-2)]">
                      Bu sembol kayıtlı değil. Kaydederken sınıfını ve fiyat kaynağını soracağız.
                    </p>
                    <Buton
                      gorunum="renkli"
                      boy="sm"
                      onClick={() => {
                        const kod = sembol.toLocaleUpperCase("tr");
                        altSec(kod, kod);
                      }}
                    >
                      {sembol.toLocaleUpperCase("tr")} ile devam et
                    </Buton>
                  </div>
                )}
              </div>
            )}
          </Adim>
        )}

        {ana && alt && (
          <Adim no={3} baslik="Detaylar" acik={aktif === 3} ac={() => setAktif(3)}>
            <div className="flex flex-col gap-4">
              {ISLEM_SECENEKLERI[ana].length > 0 && (
                <CipGrup
                  secenekler={ISLEM_SECENEKLERI[ana].map((s) => ({
                    deger: s.deger,
                    etiket: s.etiket,
                  }))}
                  deger={islem}
                  degistir={setIslem}
                  etiket="İşlem"
                />
              )}

              {ana === "vadeli" && (
                <>
                  <div className="flex gap-3">
                    <ParaGirdi
                      etiket="Anapara"
                      deger={anapara}
                      degistir={setAnapara}
                      className="flex-1"
                      autoFocus
                    />
                    {/* Faiz oranı PARA DEĞİL — yüzde. Para maskesi burada yanlış
                        olurdu: ₺ işareti ve binlik ayırıcı anlamsız kalır. */}
                    <Girdi
                      etiket="Faiz oranı (%)"
                      inputMode="decimal"
                      placeholder="0,00"
                      className="flex-1"
                      autoComplete="off"
                    />
                  </div>
                  {/* HER GENİŞLİKTE ALT ALTA: yan yana alan sheet'te 225px,
                      takvim paneli alanla birebir olduğu için ızgara hücresi
                      28,7px'e düşüyor (ölçüldü) — 44px eşiğinin çok altı. Alt
                      alta inince alan ~472px, hücre 45,7px.

                      Ölçüm eskiden `cuzdan-ekle-sheet`te de yazılıydı; o dosya
                      11 Ağu 2026'da tarih alanını kaybedip `hesap-ekle-sheet`e
                      dönüştü, gerekçenin tek kopyası burada kaldı. */}
                  <div className="flex flex-col gap-3">
                    <TarihGirdi
                      etiket="Vade başlangıcı"
                      deger={vadeBaslangici}
                      degistir={setVadeBaslangici}
                      className="flex-1"
                    />
                    {/* Varsayılanı YOK: vade sonu bankanın verdiği bir tarih,
                        tahmin edilirse yanlış vade sessizce kaydedilir. */}
                    <TarihGirdi
                      etiket="Vade bitişi"
                      deger={vadeBitisi}
                      degistir={setVadeBitisi}
                      className="flex-1"
                    />
                  </div>
                </>
              )}

              {/* Temettüde adet ve birim fiyat yok: eline geçen tutar var.
                  Gelir listesinden çıkarıldığı için girilecek tek yer burası. */}
              {ana !== "vadeli" && temettu && (
                <div className="flex flex-col gap-3">
                  <ParaGirdi
                    etiket="Temettü tutarı"
                    deger={temettuTutari}
                    degistir={setTemettuTutari}
                    className="flex-1"
                    autoFocus
                  />
                  <TarihGirdi
                    etiket="Tarih"
                    deger={islemTarihi}
                    degistir={setIslemTarihi}
                    className="flex-1"
                  />
                </div>
              )}

              {ana !== "vadeli" && !temettu && (
                <>
                  <div className="flex gap-3">
                    {/* Miktar PARA DEĞİL — adet/gram/pay. Şemada
                        `miktar numeric(20,8)`; 2 ondalığa kırpmak 12,5 gram
                        altını ya da kesirli fon payını bozardı. */}
                    <Girdi
                      etiket={MIKTAR_ETIKETI[ana]}
                      inputMode="decimal"
                      placeholder="0"
                      className="flex-1"
                      autoComplete="off"
                      autoFocus
                    />
                    {/* Dövizde bu alan KUR: 4 ondalık. 2'ye kırpılsa 47,7123 →
                        47,71 olur ve değerlemenin tamamı kayar. */}
                    <ParaGirdi
                      etiket={FIYAT_ETIKETI[ana]}
                      deger={fiyat}
                      degistir={setFiyat}
                      ondalik={ana === "doviz" ? KUR_ONDALIK : undefined}
                      className="flex-1"
                    />
                  </div>

                  <div className="flex flex-col gap-3">
                    <TarihGirdi
                      etiket="Tarih"
                      deger={islemTarihi}
                      degistir={setIslemTarihi}
                      className="flex-1"
                    />
                    {(ana === "hisse" || ana === "fon") && (
                      <ParaGirdi
                        etiket="Komisyon"
                        deger={komisyon}
                        degistir={setKomisyon}
                        className="flex-1"
                      />
                    )}
                    {ana === "doviz" && (
                      <Girdi
                        etiket="Kurum"
                        placeholder="Garanti BBVA"
                        className="flex-1"
                        autoComplete="off"
                      />
                    )}
                  </div>

                  {ana === "hisse" && (
                    <Girdi etiket="Aracı kurum" placeholder="İş Yatırım" autoComplete="off" />
                  )}
                  {ana === "fon" && (
                    <Girdi etiket="Kurum" placeholder="İş Portföy" autoComplete="off" />
                  )}
                </>
              )}

              {/* Fiziksel altında "nerede duruyor" bir muhasebe alanı değil:
                  kasadaki altınla bankadaki altın aynı kalem gibi görünmemeli. */}
              {ana === "altin" && (
                <div>
                  {/* Görünür başlık; grup semantiğini CipGrup'un kendi
                      fieldset'i taşıyor — iç içe fieldset gerekmiyor. */}
                  <p className="mb-2 text-subhead font-[590]">Nerede duruyor</p>
                  <CipGrup
                    secenekler={ALTIN_YERI_SECENEKLERI}
                    deger={altinYeri}
                    degistir={setAltinYeri}
                    etiket="Altının yeri"
                  />
                </div>
              )}

              {/*
                Eksik kur/fiyat uyarısı. Ton sakin ve nötr, çözüm yolu gösteriliyor —
                "bir hata oluştu" değil. Renk tek sinyal değil: ikon da taşıyor.
              */}
              {gecmisTarih && (
                <div className="flex gap-3 rounded-ios-md bg-[color-mix(in_srgb,var(--orange)_12%,transparent)] p-3">
                  <Ikon
                    ad="triangle-warning"
                    boy={18}
                    className="mt-0.5 shrink-0 text-[var(--orange-metin)]"
                  />
                  <p className="text-footnote text-[var(--label)]">
                    <span className="font-[590] text-[var(--orange-metin)]">
                      Geçmiş tarihli işlem.
                    </span>{" "}
                    O günün kuru ve gram altın fiyatı yoksa değer hesaplanamaz — 1:1 varsayılmaz.
                    Eksik günler Ayarlar → Fiyatlar'da listelenir, elle girebilirsin.
                  </p>
                </div>
              )}

              <Alan
                etiket="Açıklama"
                placeholder="Hatırlatma ya da not"
                ipucu="İsteğe bağlı. Örneğin: düğün takısı, satılmayacak."
                autoComplete="off"
              />
            </div>
          </Adim>
        )}
      </Sihirbaz>

      <div className="pt-4">
        {/*
          Kaydettikten sonra Portföy'e gidiliyor (kullanici-akislari.md §4:
          "H → /portfoy — pozisyon güncel"). Sheet'i kapatıp kullanıcıyı
          bulunduğu ekranda bırakmak, girdiği kaydın nereye gittiğini
          göstermeyen sessiz bir son olurdu; hangi ekrandan açılırsa açılsın
          akış aynı yerde bitiyor.
        */}
        <Buton
          boy="lg"
          className="w-full"
          disabled={!hazir}
          onClick={() => {
            kapat();
            router.push("/portfoy");
          }}
        >
          Yatırımı kaydet
        </Buton>
      </div>
    </Sheet>
  );
}
