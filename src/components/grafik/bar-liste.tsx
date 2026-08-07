import { pay, tl } from "@/lib/bicimle";
import { type Kurus, kurusaCevir } from "@/lib/para";
import { sinif } from "@/lib/sinif";
import { type Dilim, dilimleriHesapla, VARSAYILAN_EN_FAZLA } from "./seri";

/*
 * Bar listesi — kategori dağılımı (YOL-HARITASI §6: "mobilde donut'tan çok
 * daha okunaklı"). Donut'la aynı veriyi ve aynı paleti kullanır; hangisinin
 * gösterileceğini yer darlığı belirler.
 *
 * Çubuk metnin ARKASINDA ve düşük opaklıkta: etiket `--label` ile yazıldığı
 * için kontrast tam kalır ve "doygun zemin üstünde metin" sorunu hiç doğmaz.
 * Çubuk tek taşıyıcı değil — tutar ve pay her satırda metin olarak duruyor
 * (WCAG 1.4.1).
 *
 * ⚠️ Ölçek EN BÜYÜK dilime göre, toplama göre değil: amaç payları değil
 * büyüklükleri karşılaştırmak. Pay zaten sağdaki yüzdede yazıyor.
 */

interface BarListeProps {
  dilimler: readonly Dilim[];
  enFazla?: number;
  className?: string;
}

const kurusa = (n: number): Kurus => kurusaCevir(n / 100);

export function BarListe({ dilimler, enFazla = VARSAYILAN_EN_FAZLA, className }: BarListeProps) {
  const { dilimler: hesaplanan } = dilimleriHesapla(dilimler, enFazla);
  if (hesaplanan.length === 0) return null;

  // biome-ignore lint/style/noNonNullAssertion: dilimleriHesapla büyükten küçüğe sıralar
  const enBuyuk = hesaplanan[0]!.deger;

  return (
    <ul className={sinif("space-y-1.5", className)}>
      {hesaplanan.map((d) => (
        <li key={d.ad} className="relative flex items-center gap-3 overflow-hidden rounded-ios-sm">
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 rounded-ios-sm"
            style={{
              width: `${(d.deger / enBuyuk) * 100}%`,
              background: `color-mix(in srgb, ${d.renk} 22%, transparent)`,
            }}
          />
          <span className="relative min-w-0 flex-1 truncate py-2 pl-2.5 text-subhead">{d.ad}</span>
          <span className="num relative shrink-0 text-subhead tabular-nums text-[var(--label-2)]">
            {tl(kurusa(d.deger))}
          </span>
          <span className="num relative w-14 shrink-0 pr-2.5 text-right text-subhead font-[590] tabular-nums">
            {pay(d.oran)}
          </span>
        </li>
      ))}
    </ul>
  );
}
