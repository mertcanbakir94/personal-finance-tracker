import type { Viewport } from "next";
import { Ikon } from "@/components/ikon";
import { TemaAnahtari } from "@/components/ui/tema-anahtari";
import { site } from "@/config/site";
import { GirisFormu } from "./giris-formu";
import { KlavyeIzleyici } from "./klavye-izleyici";
import { TemaRengi } from "./tema-rengi";

export const metadata = { title: "Giriş" };

/** `theme-color` for the sign-in page only. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#827164" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1f31" },
  ],
};

export default async function GirisSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ donus?: string; durum?: string }>;
}) {
  const { donus, durum } = await searchParams;
  return govde(donus, durum === "pasif" ? PASIF_BILGISI : undefined);
}

const PASIF_BILGISI =
  "Hesabın şu an kapalı, oturumun sonlandırıldı. Yeniden açılması için yöneticiyle görüş.";

function govde(donus?: string, bilgi?: string) {
  return (
    <main className="giris-zemin relative min-h-dvh">
      <KlavyeIzleyici />
      <TemaRengi acik="#827164" koyu="#1f1f31" />
      <div className="giris-tema fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-10">
        <TemaAnahtari cam />
      </div>

      <div
        className={[
          "mx-auto flex min-h-dvh flex-col justify-end px-6",
          "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
          "md:grid md:max-w-[900px] md:grid-cols-6 md:content-center md:justify-center md:gap-6 md:px-8 md:pb-0",
          "xl:max-w-[1280px] xl:grid-cols-12",
        ].join(" ")}
      >
        <section
          aria-labelledby="giris-baslik"
          className={[
            "giris-kart glass w-full rounded-ios-xl p-6",
            "translate-y-[calc(-1*var(--klavye,0px))]",
            "transition-transform duration-[var(--sure-normal)] ease-ios motion-reduce:transition-none",
            "md:col-span-4 md:col-start-2 md:p-8",
            "xl:col-start-5",
          ].join(" ")}
        >
          <div className="giris-baslik-kap mb-6 flex flex-col items-center text-center">
            <span
              aria-hidden
              className="giris-marka mb-4 grid size-14 place-items-center rounded-[14px] bg-[var(--blue-aksiyon)] text-white shadow-[0_4px_12px_rgb(0_0_0/0.18)]"
            >
              <Ikon ad="coins" boy={28} />
            </span>
            <h1 id="giris-baslik" className="text-title-2 font-bold tracking-[-0.0173em]">
              {site.ad}
            </h1>
            <p className="giris-alt-baslik mt-1 text-subhead text-[var(--label-2)]">
              Hesabına giriş yap
            </p>
          </div>

          <GirisFormu donus={donus} bilgi={bilgi} />
        </section>
      </div>
    </main>
  );
}
