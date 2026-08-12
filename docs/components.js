/* Bileşen kütüphanesi — davranış katmanı.
   Uygulamanın kendi tekniklerini kullanır: kayan gösterge (translateX),
   scroll-spy (IntersectionObserver), native <dialog>.

   ⚠️ Klasik script, ES modül DEĞİL. Modül importları `file://` üzerinden
   CORS ile bloklanır; bu doküman çift tıklamayla açılabilmeli.
   `IKONLAR` ikonlar.js tarafından globalThis'e konur. */

const AD = "http://www.w3.org/2000/svg";

/**
 * Uygulamadaki `Ikon` bileşeninin karşılığı.
 * Kanvas ikondan ikona değişir: sette çoğu 24, bir kısmı 512 tabanlı.
 */
function ikonYap(ad, boy = 20, etiket) {
  const ikon = IKONLAR[ad];
  const kutu = ikon?.kutu ?? 24;
  const svg = document.createElementNS(AD, "svg");
  // Sınıf ver: CSS'te çıplak `svg` element seçicisi kullanmak, aynı öğeyi
  // hedefleyemeyecek kurallar arasında bile azalan-özgüllük uyarısı üretiyor.
  svg.setAttribute("class", "ikon");
  svg.setAttribute("width", boy);
  svg.setAttribute("height", boy);
  svg.setAttribute("viewBox", `0 0 ${kutu} ${kutu}`);
  svg.setAttribute("fill", "currentColor");
  if (etiket) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", etiket);
  } else {
    svg.setAttribute("aria-hidden", "true");
  }

  for (const d of ikon?.yollar ?? []) {
    const p = document.createElementNS(AD, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

/* ── data-ikon="ad" olan her yere ikonu bas ── */
for (const el of document.querySelectorAll("[data-ikon]")) {
  el.prepend(ikonYap(el.dataset.ikon, Number(el.dataset.boy) || 20, el.dataset.etiket));
}

/* ── İkon kataloğu ── */
const katalog = document.getElementById("ikon-katalog");
if (katalog) {
  for (const ad of Object.keys(IKONLAR).sort()) {
    const kutu = document.createElement("div");
    kutu.className = "ikon-kutu";
    kutu.appendChild(ikonYap(ad, 24));
    const etiket = document.createElement("code");
    etiket.textContent = ad;
    kutu.appendChild(etiket);
    katalog.appendChild(kutu);
  }
  document.getElementById("ikon-sayi").textContent = Object.keys(IKONLAR).length;
}

/* ── Tema: sistem → açık → koyu ── */
const kok = document.documentElement;
document.getElementById("tema")?.addEventListener("click", () => {
  const sira = ["sistem", "acik", "koyu"];
  kok.dataset.tema = sira[(sira.indexOf(kok.dataset.tema) + 1) % 3];
  document.getElementById("tema-ad").textContent = { sistem: "Sistem", acik: "Açık", koyu: "Koyu" }[
    kok.dataset.tema
  ];
});

/**
 * Kayan gösterge — segmentli kontrol ve tab bar aynı deseni paylaşır:
 * gösterge tek bir öğedir ve seçili indekse `translateX(%n00)` ile gider.
 * Genişlik yüzdeyle verildiği için segment sayısından bağımsız çalışır.
 */
function kayanGosterge(kap, gostergeSecici, ogeSecici, aktifKontrol) {
  const gosterge = kap.querySelector(gostergeSecici);
  const ogeler = [...kap.querySelectorAll(ogeSecici)];
  if (!gosterge || ogeler.length === 0) return () => {};

  // Kabın iç boşluğunun iki katı düşülür (segment 2px, tab bar 4px)
  const bosluk = 2 * Number.parseFloat(getComputedStyle(kap).paddingLeft || "0");
  gosterge.style.width = `calc((100% - ${bosluk}px) / ${ogeler.length})`;
  const tasi = () => {
    const i = ogeler.findIndex(aktifKontrol);
    if (i >= 0) gosterge.style.transform = `translateX(${i * 100}%)`;
  };
  tasi();
  return tasi;
}

/* Segmentli kontroller */
for (const kap of document.querySelectorAll(".segment-kap")) {
  const tasi = kayanGosterge(
    kap,
    ".segment-gosterge",
    "label",
    (l) => l.querySelector("input")?.checked,
  );
  kap.addEventListener("change", tasi);
}

/* Tab bar — tıklayınca seçim kapsülü kayar (demo; uygulamada rota belirler) */
for (const kapsul of document.querySelectorAll(".tabbar .kapsul")) {
  const tasi = kayanGosterge(kapsul, ".secim", "a.sekme", (a) => a.hasAttribute("aria-current"));
  kapsul.addEventListener("click", (olay) => {
    const sekme = olay.target.closest("a.sekme");
    if (!sekme) return;
    olay.preventDefault();
    for (const a of kapsul.querySelectorAll("a.sekme")) a.removeAttribute("aria-current");
    sekme.setAttribute("aria-current", "page");
    tasi();
  });
}

/* ── Şifre göster/gizle ── */
const sf = document.getElementById("sf");
document.getElementById("sfBtn")?.addEventListener("click", (e) => {
  const gorunur = sf.type === "text";
  sf.type = gorunur ? "password" : "text";
  const btn = e.currentTarget;
  btn.setAttribute("aria-pressed", String(!gorunur));
  btn.setAttribute("aria-label", gorunur ? "Şifreyi göster" : "Şifreyi gizle");
  btn.replaceChildren(ikonYap(gorunur ? "eye" : "eye-crossed", 18));
});

/* ── Sheet — native <dialog> ──
   ⚠️ id "sheet" DEĞİL: o, bölümün çapası olarak kullanılıyor ve aynı id
   iki kez geçerse getElementById yanlış düğümü döndürür. */
const sheet = document.getElementById("islem-sheet");
if (sheet) {
  document.getElementById("sheetAc")?.addEventListener("click", () => sheet.showModal());
  document.getElementById("sheetKapat")?.addEventListener("click", () => sheet.close());
  // <dialog>'un backdrop'u ayrı düğüm değil; tıklama dialog'un kendisine gelir
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) sheet.close();
  });
}

/* ── Bildirim demosu — `layout/bildirimler.tsx`in doküman karşılığı ──
   Aynı sözleşme: sağ üstte sabit yığın, ton başına süre, CSS animasyonuyla
   ömür sayacı, `animationend` ile kapanış. React yerine düz DOM. */
const BILDIRIM_SURE = { basari: 4000, bilgi: 4000, uyari: 7000, hata: 7000 };
const BILDIRIM_IKON = {
  basari: "check",
  hata: "circle-xmark",
  uyari: "triangle-warning",
  bilgi: "info",
};
const BILDIRIM_METNI = {
  basari: ["Yatırım eklendi", "THYAO · 25 adet"],
  hata: ["Kayıt silinemedi", "Bağlantı koptu, tekrar dene"],
  uyari: ["Kayıt silindi", "THYAO · Alış"],
  bilgi: ["Fiyatlar güncellendi", "BIST kapanışı · 11 Ağu"],
};
const BILDIRIM_EN_COK = 3;

const bildirimDugmeleri = document.querySelectorAll("[data-bildirim]");
if (bildirimDugmeleri.length) {
  // Kap HER ZAMAN monte: canlı bölge duyuru anında doğarsa ekran okuyucu okumaz.
  const yigin = document.createElement("div");
  yigin.className = "bildirim-yigin";
  document.body.appendChild(yigin);

  const bildirimYap = (ton) => {
    const [baslik, alt] = BILDIRIM_METNI[ton];

    /* 🔴 ANİMASYON KARTIN KENDİSİNDE, sarmalayıcıda DEĞİL. `transform` alan
       eleman kendi backdrop root'unu kurar; sarmalayıcıda olsaydı camın
       `backdrop-filter`ı sayfayı değil sarmalayıcının boş içeriğini örnekler
       ve efekt tümüyle kaybolurdu (uygulamada bu hata bir kez yapıldı). */
    const kart = document.createElement("output");
    kart.className = `bildirim bildirim--${ton} glass bildirim-giris`;
    kart.style.setProperty("--bildirim-sure", `${BILDIRIM_SURE[ton]}ms`);
    // Hata kesintili duyurulur, gerisi kibar — uygulamadaki kuralın aynısı.
    kart.setAttribute("role", ton === "hata" ? "alert" : "status");
    kart.setAttribute("aria-live", ton === "hata" ? "assertive" : "polite");

    const yuva = document.createElement("span");
    yuva.className = "bildirim__yuva";
    yuva.appendChild(ikonYap(BILDIRIM_IKON[ton], 20));

    const metin = document.createElement("span");
    metin.className = "bildirim__metin";
    const b = document.createElement("span");
    b.className = "bildirim__baslik";
    b.textContent = baslik;
    const a = document.createElement("span");
    a.className = "bildirim__alt";
    a.textContent = alt;
    metin.append(b, a);

    kart.append(yuva, metin);

    const kapat = () => kart.remove();
    kart.addEventListener("click", kapat);
    // Yalnızca ömür animasyonu kapatır; giriş animasyonu da aynı düğümden gelir.
    kart.addEventListener("animationend", (e) => {
      if (e.animationName === "bildirim-omur") kapat();
    });

    yigin.appendChild(kart);
    while (yigin.children.length > BILDIRIM_EN_COK) yigin.firstElementChild.remove();
  };

  for (const d of bildirimDugmeleri) {
    d.addEventListener("click", () => bildirimYap(d.dataset.bildirim));
  }
  // Klavye yolu: Esc hepsini kapatır (kart bilerek odaklanabilir değil).
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") yigin.replaceChildren();
  });
}

/* ── Yan menü scroll-spy — UstBar bileşeniyle aynı teknik ──
   Scroll dinleyicisi her karede tetiklenir ve jank üretir; observer
   yalnızca bölüm eşiği geçerken uyanır. */
const bolumler = [...document.querySelectorAll(".bolum[id]")];
const menuBaglari = new Map(
  [...document.querySelectorAll(".yan a[href^='#']")].map((a) => [
    a.getAttribute("href").slice(1),
    a,
  ]),
);
if (bolumler.length && menuBaglari.size) {
  const gorunur = new Set();
  const isaretle = () => {
    const ilk = bolumler.find((b) => gorunur.has(b.id));
    for (const a of menuBaglari.values()) a.removeAttribute("aria-current");
    if (ilk) menuBaglari.get(ilk.id)?.setAttribute("aria-current", "true");
  };
  const gozlemci = new IntersectionObserver(
    (girisler) => {
      for (const g of girisler) {
        if (g.isIntersecting) gorunur.add(g.target.id);
        else gorunur.delete(g.target.id);
      }
      isaretle();
    },
    { rootMargin: "-72px 0px -70% 0px" },
  );
  for (const b of bolumler) gozlemci.observe(b);
}
