import { Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";

/**
 * Adaptif kabuk: masaüstünde sidebar'lı dashboard, mobilde tab bar'lı uygulama.
 * Aynı route'lar, farklı kabuk.
 */
export default function UygulamaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh" style={{ background: "var(--bg-grouped)" }}>
      <Sidebar />
      <main className="md:ml-60">
        <div className="mx-auto max-w-3xl px-4 pb-32 md:max-w-none md:px-8 md:pb-12">
          {children}
        </div>
      </main>
      <TabBar />
    </div>
  );
}
