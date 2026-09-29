import { NextResponse } from "next/server";
import {
  ADAY_SINIRI,
  type KatalogSonucu,
  katalogSinifiMi,
  SONUC_SINIRI,
} from "@/features/enstrumanlar/tipler";
import { aramaDeseni, aramaNormalize, likeKacir } from "@/lib/arama";
import { oturumProfili } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

/**
 * Enstrüman kataloğu araması — "yatırım ekle" ekranının sembol kutusu.
 *
 * 🔴 NEDEN SUNUCUDAN, TARAYICIDAN DEĞİL
 *
 * İlk sürüm sorguyu tarayıcıdan doğrudan Supabase'e atıyordu ve CSP tarafından
 * engellendi (ölçüldü, 12 Ağu 2026):
 *
 *     Refused to connect … violates directive: "connect-src 'self' ws:"
 *
 * `proxy.ts` bunu bilerek böyle kuruyor — tarayıcı Supabase'e hiç bağlanmaz.
 * AGENTS §5 de aynı yöne bakıyor: veri çekme sunucuda. Bu uç o iki kuralın
 * karşılığı; `lib/supabase/client.ts` bu yüzden hâlâ kullanılmıyor.
 *
 * 🔴 HIZ SINIRI YOK — ve bu bilinçli. `api/piyasa` sınırlı çünkü DIŞ servisleri
 *    çağırıyor; oradaki risk kendi IP'mizin engellenmesi. Burası kendi
 *    veritabanımızdan okuyor, istemci zaten 220 ms geciktiriyor ve
 *    `hizSiniriAsildi` penceresi 5 istek/dakika — yazarak arayan bir kullanıcıyı
 *    ikinci kelimede kilitlerdi.
 *
 * 🔴 `service_role` KULLANILMIYOR. Kullanıcının kendi oturumuyla okunuyor, yani
 *    RLS ikinci savunma hattı olarak devrede kalıyor.
 */

/**
 * Sonuçları alaka sırasına dizer.
 *
 * Postgres tarafında sıralamak ifade bazlı `order` isterdi; PostgREST bunu
 * vermiyor. En fazla 80 adayı (iki sorgu × 40) bellekte sıralamak hem basit
 * hem yeterli.
 *
 * Sıra: sembolün tamamı eşleşenler → sembolün başı eşleşenler → sembolün
 * içinde geçenler → yalnızca adında geçenler. "THY" yazan kişi THYAO'yu
 * arıyor, adında "thy" geçen bir fonu değil.
 */
function alakayaGoreSirala(sonuclar: readonly KatalogSonucu[], ham: string): KatalogSonucu[] {
  const q = aramaNormalize(ham.trim());

  const puan = (s: KatalogSonucu): number => {
    const sembol = aramaNormalize(s.sembol);
    if (sembol === q) return 0;
    if (sembol.startsWith(q)) return 1;
    if (sembol.includes(q)) return 2;
    return 3;
  };

  return [...sonuclar].sort((a, b) => puan(a) - puan(b) || a.sembol.localeCompare(b.sembol, "tr"));
}

export async function GET(istek: Request) {
  /* Oturum kontrolü BURADA da var. `proxy.ts` oturumsuz isteği /giris'e
     düşürür ama middleware'e tek savunma hattı olarak güvenmek AGENTS'ın
     yasakladığı şey (`api/piyasa/route.ts` ile aynı gerekçe). */
  const profil = await oturumProfili();
  if (!profil) {
    return NextResponse.json({ hata: "Oturum gerekli" }, { status: 401 });
  }

  const parametreler = new URL(istek.url).searchParams;

  const sinif = parametreler.get("sinif");
  if (!katalogSinifiMi(sinif)) {
    return NextResponse.json({ hata: "Geçersiz sınıf" }, { status: 400 });
  }

  /* Boş sorguda veritabanına HİÇ gidilmez: 3.300 satırın rastgele 8'ini
     göstermek listeyi gürültüye çevirirdi. */
  const ham = parametreler.get("q") ?? "";
  const desen = aramaDeseni(ham);
  if (desen === null) {
    return NextResponse.json({ sonuclar: [] }, { headers: { "cache-control": "no-store" } });
  }

  /*
   * 🔴 İKİ SORGU, TEK DEĞİL. Tek sorgu `ilike('%Q%').limit(40)` idi ve SIRASIZDI:
   * "IS" gibi kısa bir aramada yüzlerce ad eşleşiyor, veritabanı rastgele 40
   * tanesini veriyordu — tam kod eşleşmesi alaka sıralamasına hiç
   * ulaşamayabiliyordu. Kodu `Q` ile BAŞLAYANLAR ayrıca, `sembol` sırasıyla
   * isteniyor: tam eşleşme en kısa olduğu için o listenin ilk satırı.
   */
  const q = aramaNormalize(ham.trim());
  const db = await supabaseSunucu();
  const katalog = () =>
    db.from("enstruman_katalogu").select("sembol, ad, tur").eq("sinif", sinif).eq("aktif", true);
  const [kodla, genel] = await Promise.all([
    katalog()
      .ilike("sembol", `${likeKacir(q)}%`)
      .order("sembol")
      .limit(ADAY_SINIRI),
    katalog().ilike("arama", desen).order("sembol").limit(ADAY_SINIRI),
  ]);

  if (kodla.error || genel.error) {
    /* Gövdeye Postgres mesajı yazılmıyor — kullanıcıya bir şey anlatmaz ve
       şema bilgisi sızdırabilir (`api/piyasa` ile aynı yaklaşım). */
    return NextResponse.json({ hata: "Arama yapılamadı" }, { status: 502 });
  }

  /* Aynı sembol iki listede de olabilir; ilk görülen kalıyor. */
  const adaylar = [...(kodla.data ?? []), ...(genel.data ?? [])].filter(
    (s, i, liste) => liste.findIndex((t) => t.sembol === s.sembol) === i,
  );
  const sonuclar = alakayaGoreSirala(adaylar, ham).slice(0, SONUC_SINIRI);

  // Yanıt kullanıcıya özel bir oturumun arkasında — ara katmanlar saklamasın
  return NextResponse.json({ sonuclar }, { headers: { "cache-control": "no-store" } });
}
