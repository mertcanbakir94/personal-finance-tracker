export const metadata = { title: "Özet" };

export default function OzetSayfasi() {
  return (
    <>
      {/* iOS Large Title — 34/41, +0.4pt tracking */}
      <h1 className="pt-1 pb-3.5 text-[34px] leading-[41px] font-bold tracking-[0.0118em]">
        Özet
      </h1>

      <section
        className="rounded-[18px] p-4"
        style={{ background: "var(--bg-card)" }}
      >
        <p className="text-[15px] tracking-[-0.0153em]" style={{ color: "var(--label-2)" }}>
          Net servet
        </p>
        <p className="num my-0.5 text-[34px] leading-[41px] font-bold tracking-[0.0118em]">
          —
        </p>
        <p className="text-[13px] leading-[18px]" style={{ color: "var(--label-2)" }}>
          Henüz hesap eklemedin. İlk hesabını ekle, net servetini görmeye başla.
        </p>
      </section>
    </>
  );
}
