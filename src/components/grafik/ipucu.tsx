import { tl } from "@/lib/bicimle";
import { type Kurus, kurusaCevir } from "@/lib/para";

/*
 * Recharts grafiklerinin ortak ipucu kutusu — Apple yüzeyi.
 *
 * Recharts'ın varsayılanı beyaz kutu + gri kenarlık; dark mode'da okunmuyor ve
 * tasarım diline uymuyor. Tek yerde tanımlanıp bütün grafiklere `content`
 * olarak veriliyor.
 *
 * `glass` DEĞİL düz kart: materyal, arkasındaki hareketli veriyi bulanıklaştırıp
 * okunaksız hâle getiriyor. Liquid Glass sabit zeminler için.
 */

export interface IpucuSatiri {
  ad: string;
  renk: string;
  /** Kuruş */
  deger: number;
}

interface IpucuProps {
  baslik?: string;
  satirlar: readonly IpucuSatiri[];
  /** Yığın grafiklerde net toplam — işaretli yığında asıl okunan sayı */
  toplam?: number;
}

const kurusa = (n: number): Kurus => kurusaCevir(n / 100);

export function Ipucu({ baslik, satirlar, toplam }: IpucuProps) {
  return (
    <div className="min-w-40 rounded-ios-md bg-[var(--bg-card)] px-3 py-2 shadow-[0_6px_20px_rgb(0_0_0/0.18)]">
      {baslik && <p className="mb-1 text-caption-1 text-[var(--label-2)]">{baslik}</p>}
      <ul className="space-y-0.5">
        {satirlar.map((s) => (
          <li key={s.ad} className="flex items-center gap-2 text-subhead">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full"
              style={{ background: s.renk }}
            />
            <span className="min-w-0 flex-1 truncate text-[var(--label-2)]">{s.ad}</span>
            <span className="num shrink-0 font-[590] tabular-nums">{tl(kurusa(s.deger))}</span>
          </li>
        ))}
      </ul>
      {toplam !== undefined && (
        <p className="mt-1 flex items-center justify-between gap-2 border-t-[0.5px] border-[var(--separator-v)] pt-1 text-subhead">
          <span className="text-[var(--label-2)]">Net</span>
          <span className="num font-[590] tabular-nums">{tl(kurusa(toplam))}</span>
        </p>
      )}
    </div>
  );
}
