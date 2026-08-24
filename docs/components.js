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

/* ── Hareket fiziği — `src/lib/yay.ts`in doküman karşılığı ──────────────
   Aynı denklem, aynı sabitler. Buradaki kopya dokümanın bağımsız açılabilmesi
   için var (klasik script, import yok); sayı değişirse İKİSİ birden değişir.

   Apple fizik üçlüsünü iki tasarımcı parametresine indirdi:
     sönüm (damping) 1,0 → taşma yok · <1 → taşar
     tepki (response, sn) → hedefe ne kadar çabuk varıldığı. SÜRE DEĞİL. */
const YAY_SHEET = { sonum: 0.8, tepki: 0.3 };

/** Kaydırmanın nerede duracağını hızdan kestir — Apple'ın üstel sönüm biçimi. */
function izdusum(hiz, yavaslama = 0.998) {
  return ((hiz / 1000) * yavaslama) / (1 - yavaslama);
}

/** Sınırın ötesinde artan direnç — iOS rubber-band'i. */
function lastik(tasma, olcu, sabit = 0.55) {
  return (tasma * olcu * sabit) / (olcu + sabit * Math.abs(tasma));
}

/** Tek eksende yay; iptal fonksiyonu döndürür (kesilebilirlik bunun için). */
function yayla(baslangic, hedef, uygula, ayar, bitti) {
  const omega = (2 * Math.PI) / ayar.tepki;
  let x = baslangic - hedef;
  let v = ayar.hiz ?? 0;
  let onceki = 0;
  let kare = 0;
  let iptal = false;

  const adim = (zaman) => {
    if (iptal) return;
    if (onceki === 0) {
      onceki = zaman;
      kare = requestAnimationFrame(adim);
      return;
    }
    // Sekme arka plandayken kareler arası saniyeler olabiliyor; sınırsız
    // bırakılırsa entegrasyon patlar ve öğe ekrandan fırlar.
    const dt = Math.min((zaman - onceki) / 1000, 1 / 30);
    onceki = zaman;
    const ivme = -omega * omega * x - 2 * ayar.sonum * omega * v;
    v += ivme * dt;
    x += v * dt;
    if (Math.abs(x) < 0.5 && Math.abs(v) < 10) {
      uygula(hedef);
      bitti?.();
      return;
    }
    uygula(hedef + x);
    kare = requestAnimationFrame(adim);
  };

  kare = requestAnimationFrame(adim);
  return () => {
    iptal = true;
    if (kare !== 0) cancelAnimationFrame(kare);
  };
}

const hareketKisitli = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── Sheet — native <dialog> + sürükleyip kapatma ──
   ⚠️ id "sheet" DEĞİL: o, bölümün çapası olarak kullanılıyor ve aynı id
   iki kez geçerse getElementById yanlış düğümü döndürür.

   🔴 GRABBER ARTIK BİR SÖZ DEĞİL. iOS'ta o çubuk "beni aşağı çek" demek;
   dokümanda da uygulamada da yalnızca çiziliydi. Jest `ui/sheet.tsx` ile
   birebir aynı: 1:1 takip, üst sınırda rubber-band, bırakışta momentum
   izdüşümü, yaya hız devri ve her an kesilebilirlik. */
const sheet = document.getElementById("islem-sheet");
if (sheet) {
  const ESIK = 10; // yön kararı öncesi histerezis
  const CIKIS_PAYI = 16;
  const KAPANIS_ORANI = 0.5;
  const PERDE_TAM = 0.4;
  const HIZ_PENCERESI = 100;

  let yayIptal = null;
  let surukle = null;
  let kapaniyor = false;

  const anlikY = (el) => {
    const d = getComputedStyle(el).transform;
    return d === "none" ? 0 : new DOMMatrixReadOnly(d).m42;
  };

  const yaz = (y, tamYol) => {
    sheet.style.transform = `translate3d(0, ${y}px, 0)`;
    // Perde jestle birlikte SÜREKLİ sönüyor: geri bildirim sonda değil,
    // hareketin her karesinde. Vazgeçilirse geri koyulaşıyor.
    const oran = tamYol > 0 ? Math.min(1, Math.max(0, y / tamYol)) : 0;
    sheet.style.setProperty("--perde", String(PERDE_TAM * (1 - oran)));
  };

  const ac = () => {
    kapaniyor = false;
    yayIptal?.();
    yayIptal = null;
    sheet.style.transform = "";
    sheet.style.setProperty("--perde", String(PERDE_TAM));
    sheet.showModal();
  };

  /* Giriş ve çıkış AYNI YOLDAN. Tek kod yolu hem "kapat düğmesi" (hız 0) hem
     "aşağı fırlatıldı" (hız parmaktan) durumunu çözüyor. */
  const kapanisiBaslat = (hiz = 0) => {
    if (kapaniyor) return;
    kapaniyor = true;
    if (hareketKisitli()) {
      sheet.close();
      return;
    }
    const suanY = anlikY(sheet);
    const dinlenmeUst = sheet.getBoundingClientRect().top - suanY;
    const hedef = window.innerHeight - dinlenmeUst + CIKIS_PAYI;
    yayIptal?.();
    yayIptal = yayla(
      suanY,
      hedef,
      (y) => yaz(y, hedef),
      { ...YAY_SHEET, hiz },
      () => sheet.close(),
    );
  };

  document.getElementById("sheetAc")?.addEventListener("click", ac);
  document.getElementById("sheetKapat")?.addEventListener("click", () => kapanisiBaslat());

  // <dialog>'un backdrop'u ayrı düğüm değil; tıklama dialog'un kendisine gelir
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) kapanisiBaslat();
  });

  // Esc tarayıcıdan devralınıyor: varsayılan davranış dialog'u o karede
  // kapatıyor, yani çıkış hareketi hiç oynamıyordu.
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault();
    kapanisiBaslat();
  });

  const tutamak = sheet.querySelector(".sheet-tutamak");
  tutamak?.addEventListener("pointerdown", (e) => {
    if (kapaniyor || e.target.closest("button")) return;
    // Giriş animasyonu İPTAL EDİLİYOR, bitmesi beklenmiyor: kullanıcı sheet
    // hâlâ yukarı kayarken onu yakalayabilmeli. Yakalanan değer EKRANDAN
    // okunuyor, hedeften değil.
    const ofset = anlikY(sheet);
    for (const h of sheet.getAnimations()) h.cancel();
    yayIptal?.();
    yayIptal = null;
    sheet.style.transform = `translate3d(0, ${ofset}px, 0)`;
    tutamak.setPointerCapture(e.pointerId);
    surukle = {
      isaretci: e.pointerId,
      baslangicY: e.clientY,
      ofset,
      karar: false,
      gecmis: [{ y: e.clientY, t: e.timeStamp }],
    };
  });

  tutamak?.addEventListener("pointermove", (e) => {
    if (!surukle || e.pointerId !== surukle.isaretci) return;
    const dy = e.clientY - surukle.baslangicY;
    surukle.gecmis.push({ y: e.clientY, t: e.timeStamp });
    while (surukle.gecmis.length > 2 && e.timeStamp - surukle.gecmis[0].t > HIZ_PENCERESI) {
      surukle.gecmis.shift();
    }
    if (!surukle.karar) {
      if (Math.abs(dy) < ESIK) return;
      surukle.karar = true;
    }
    const ham = surukle.ofset + dy;
    // Yukarı çekiş sınırda: sert durdurmak yerine artan direnç.
    yaz(ham >= 0 ? ham : -lastik(-ham, sheet.offsetHeight), window.innerHeight);
  });

  const birak = (e) => {
    if (!surukle || e.pointerId !== surukle.isaretci) return;
    const s = surukle;
    surukle = null;
    if (tutamak.hasPointerCapture(e.pointerId)) tutamak.releasePointerCapture(e.pointerId);
    if (!s.karar) return;

    // Hız son örneklerin EĞİMİNDEN: tek nokta bırakma titremesini hız sanıyor.
    const ilk = s.gecmis[0];
    const son = s.gecmis.at(-1);
    const sure = son.t - ilk.t;
    const hiz = sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;

    const suanY = anlikY(sheet);
    // Karar bırakma noktasına değil momentumun GÖTÜRECEĞİ noktaya bakıyor.
    if (suanY + izdusum(hiz) > sheet.offsetHeight * KAPANIS_ORANI) {
      kapanisiBaslat(hiz); // hız devri: yay parmağın hızıyla DEVAM ediyor
      return;
    }
    if (hareketKisitli()) {
      yaz(0, window.innerHeight);
      return;
    }
    yayIptal?.();
    yayIptal = yayla(suanY, 0, (y) => yaz(y, window.innerHeight), { ...YAY_SHEET, hiz });
  };
  tutamak?.addEventListener("pointerup", birak);
  tutamak?.addEventListener("pointercancel", birak);
}

/* ── Uyarı (Alert) demosu — `ui/uyari.tsx`in doküman karşılığı ──────────
   🔴 SHEET'TEN ÇOK DAHA AZ KOD VE BU TESADÜF DEĞİL. Sheet'te jest var:
   parmağı 1:1 takip etmek, momentumu izdüşürmek ve hızı yaya devretmek JS
   istiyor; çıkış hareketi de o yayın sonunda `close()` çağırmak zorunda.

   Alert'te jest YOK — sürüklenerek kapanan bir onay kutusu zaten istenmiyor.
   Geriye kalan tek şey giriş/çıkış geçişi ve onu CSS `allow-discrete` ile
   tarayıcı yürütüyor (`components.css › dialog.uyari`). Yani `close()`u
   geciktirmek gerekmiyor: çağırdığın anda çağır, geçiş sonra oynuyor. */
const uyari = document.getElementById("sifirla-uyari");
if (uyari) {
  const uyariKapat = () => uyari.close();

  document.getElementById("uyariAc")?.addEventListener("click", () => uyari.showModal());
  document.getElementById("uyariKapat")?.addEventListener("click", uyariKapat);

  /* Demoda hiçbir şey silinmiyor. Gerçek uygulamada burada Server Action
     çağrılıyor, butonlar "Siliniyor…" ile kilitleniyor ve hata çıkarsa
     uyarının İÇİNDE gösteriliyor — bildirime çıkmıyor (HIG: "Use an alert,
     not a notification, to display an error message"). */
  document.getElementById("uyariOnay")?.addEventListener("click", uyariKapat);

  /* Esc ve perde tıklaması kapatıyor, bu bilinçli: ikisi de güvenli tarafa,
     vazgeçmeye düşüyor. Onay kutusunda tehlikeli olan fazla çıkış değil,
     yanlışlıkla ONAYLAMAK.

     Sheet'in aksine `cancel` iptal EDİLMİYOR: orada çıkış hareketini JS
     yürüttüğü için varsayılan davranış hareketi yutuyordu. Burada geçiş
     CSS'te, `close()` onu bozmuyor. */
  uyari.addEventListener("click", (e) => {
    if (e.target === uyari) uyariKapat();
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

    /* ── Yukarı kaydırıp kapatma — `ui/bildirim.tsx` ile aynı fizik ──
       Apple'ın banner'ında ayrı bir kapat düğmesi yoktur çünkü banner
       "kendiliğinden gider, dokununca açılır, YUKARI KAYDIRINCA KAPANIR".
       İlk ikisi vardı, üçüncüsü yoktu — gerekçe uygulanmamış bir davranışa
       yaslanıyordu. */
    const ESIK = 10;
    const CIKIS_PAYI = 16;
    const KAPANIS_ORANI = 0.5;
    const HIZ_PENCERESI = 100;
    /* Yavaşlama sheet'in 0,998'i DEĞİL: o katsayı hızı 499 katına çıkarıyor ve
       bir sayfa kaydırmasının ölçeğine göre ayarlanmış. 70px'lik kartta 20px'lik
       yavaş bir itiş bile eşiği aşıp bildirimi uçuruyordu (ölçüldü). 0,99 çarpanı
       99'a indiriyor; gerçek bir fiske hâlâ rahatça kapatıyor. */
    const YAVASLAMA = 0.99;
    const GIRIS = new Set(["bildirim-in", "bildirim-belir"]);

    let yayIptal = null;
    let surukle = null;
    let kapaniyor = false;
    let suruklendi = false;

    const anlikY = (el) => {
      const d = getComputedStyle(el).transform;
      return d === "none" ? 0 : new DOMMatrixReadOnly(d).m42;
    };
    const yaz = (y, tamYol) => {
      kart.style.transform = `translate3d(0, ${y}px, 0)`;
      kart.style.opacity = String(1 - (tamYol > 0 ? Math.min(1, Math.abs(y) / tamYol) : 0));
    };
    /* Ömür sayacı parmağın altındayken durur: CSS `:hover`/`:focus-within` için
       zaten duraklatıyor (WCAG 2.2.1) ama dokunmatikte hover yok. */
    const omur = (calissin) => {
      for (const h of kart.getAnimations()) {
        if (h.animationName !== "bildirim-omur") continue;
        if (calissin) h.play();
        else h.pause();
      }
    };

    const kapanisiBaslat = (hiz = 0) => {
      if (kapaniyor) return;
      kapaniyor = true;
      if (hareketKisitli()) {
        kapat();
        return;
      }
      const suanY = anlikY(kart);
      // Geldiği yerden gidiyor: giriş ve çıkış aynı yol (yukarı).
      const hedef = -(kart.getBoundingClientRect().bottom - suanY + CIKIS_PAYI);
      yayIptal?.();
      yayIptal = yayla(suanY, hedef, (y) => yaz(y, Math.abs(hedef)), { ...YAY_SHEET, hiz }, kapat);
    };

    kart.addEventListener("pointerdown", (e) => {
      if (kapaniyor) return;
      /* Giriş animasyonu İPTAL (inline transform'u ezerdi), ömür sayacı
         DURAKLAT (iptal edilseydi kart ölümsüz kalırdı). */
      const ofset = anlikY(kart);
      for (const h of kart.getAnimations()) {
        if (GIRIS.has(h.animationName)) h.cancel();
      }
      omur(false);
      yayIptal?.();
      yayIptal = null;
      kart.style.transform = `translate3d(0, ${ofset}px, 0)`;
      kart.setPointerCapture(e.pointerId);
      suruklendi = false;
      surukle = {
        isaretci: e.pointerId,
        baslangicY: e.clientY,
        ofset,
        karar: false,
        gecmis: [{ y: e.clientY, t: e.timeStamp }],
      };
    });

    kart.addEventListener("pointermove", (e) => {
      if (!surukle || e.pointerId !== surukle.isaretci) return;
      const dy = e.clientY - surukle.baslangicY;
      surukle.gecmis.push({ y: e.clientY, t: e.timeStamp });
      while (surukle.gecmis.length > 2 && e.timeStamp - surukle.gecmis[0].t > HIZ_PENCERESI) {
        surukle.gecmis.shift();
      }
      if (!surukle.karar) {
        if (Math.abs(dy) < ESIK) return;
        surukle.karar = true;
        suruklendi = true;
      }
      const ham = surukle.ofset + dy;
      // Aşağı çekiş sınırda: sert durmak yerine artan direnç.
      yaz(ham <= 0 ? ham : lastik(ham, kart.offsetHeight), window.innerHeight);
    });

    const birak = (e) => {
      if (!surukle || e.pointerId !== surukle.isaretci) return;
      const s = surukle;
      surukle = null;
      if (kart.hasPointerCapture(e.pointerId)) kart.releasePointerCapture(e.pointerId);
      if (!s.karar) {
        omur(true);
        return;
      }
      const ilk = s.gecmis[0];
      const son = s.gecmis.at(-1);
      const sure = son.t - ilk.t;
      const hiz = sure > 0 ? ((son.y - ilk.y) / sure) * 1000 : 0;
      const suanY = anlikY(kart);
      // Karar bırakma noktasına değil momentumun götüreceği noktaya bakıyor.
      if (suanY + izdusum(hiz, YAVASLAMA) < -kart.offsetHeight * KAPANIS_ORANI) {
        kapanisiBaslat(hiz);
        return;
      }
      omur(true);
      if (hareketKisitli()) {
        yaz(0, window.innerHeight);
        return;
      }
      yayIptal?.();
      yayIptal = yayla(suanY, 0, (y) => yaz(y, window.innerHeight), { ...YAY_SHEET, hiz });
    };
    kart.addEventListener("pointerup", birak);
    kart.addEventListener("pointercancel", birak);

    // Sürüklemeden sonraki tıklamayı yut — jest iptal edilebilir olmalı.
    kart.addEventListener("click", () => {
      if (suruklendi) {
        suruklendi = false;
        return;
      }
      kapat();
    });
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
