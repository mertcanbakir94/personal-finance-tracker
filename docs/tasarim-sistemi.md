> **GitHub kopyası** — kanonik kaynak: `02-tasarim/tokenlar/tasarim-sistemi.md` (repo dışı proje klasörü).
> Bu kopya design system'i repoda taşır; iki dosya birlikte güncellenir.

# Tasarım Sistemi — Apple iOS 27 UI Kit'ten

**6 Ağustos 2026** · Kaynak: Apple'ın resmî **iOS & iPadOS 27** ve **macOS 27** Figma UI Kit'leri + Human Interface Guidelines
Bu dosya Figma kütüphanesini kurmak ve `src/styles/tokens.css` yazmak için tek kaynaktır.

> **Bu değerler nereden geldi:** Apple'ın Figma dosyalarındaki **variable tanımları doğrudan okundu** (`get_variable_defs`), HIG'in kendi JSON veri katmanından tipografi ve component kuralları çekildi. Yani ölçüler tahmin veya topluluk ölçümü değil — birinci el.
>
> **Çalışma yöntemi:** Token değerlerini (renk, tipografi, spacing, Liquid Glass parametreleri) ve tasarım dilini bu kitten alıyoruz; Figma kütüphanesini bu değerlerle **kendi dosyanda** kuruyorsun. Uygulamada **SF Pro font dosyaları ve SF Symbols SVG'leri paketlenmiyor** — bunun yerine `system-ui` zinciri (iPhone'unda zaten gerçek SF Pro render eder) ve Phosphor kullanılıyor. Görsel sonuç aynı, dağıtılan dosya yok.

---

## 0. 🔴 Önceki sürümden düzeltmeler

Topluluk kaynaklarından aldığım değerlerin bir kısmı **yanlış çıktı.** Apple iOS 26/27'de değiştirmiş:

| Ne | Eski (topluluk) | **Gerçek (Apple Figma)** |
|---|---|---|
| System Blue | `#007AFF` | **`#0088FF`** |
| System Indigo | `#5856D6` | **`#6155F5`** |
| Cyan | (teal `#5AC8FA` diye geçiyordu) | **`#00C0E8`** |
| Letter spacing birimi | `em` | **point (pt)** |
| Large Title tracking | `−0.031em` (negatif) | **`+0.4pt` (POZİTİF)** |
| Emphasized font weight | `600` | **`590`** |
| Tab bar | Kenardan kenara bar | **Yüzen kapsül (floating capsule)** |
| Section header | `TEXT-TRANSFORM: UPPERCASE` | **Normal büyük/küçük harf — iOS 26'da CAPS kaldırıldı** |
| Grabber | 36×5 | **58×4** |

Son üçü görsel olarak en belirgin olanlar — mockup'ı da bunlara göre güncelledim.

---

## 1. Renk

Apple Figma `Accents`, `Labels`, `Backgrounds`, `Fills`, `Separators` koleksiyonlarından.

### 1.1 Accents

| Token | Light | Uygulamada |
|---|---|---|
| `Accents/Blue` | **`#0088FF`** | Birincil aksiyon, aktif sekme, link |
| `Accents/Green` | `#34C759` | Pozitif değişim, gelir |
| `Accents/Yellow` | `#FFCC00` | **Altın** |
| `Accents/Cyan` | **`#00C0E8`** | Kur etkisi |
| `Accents/Indigo` | **`#6155F5`** | Hisse |

⚠️ **`#34C759` yeşili küçük metinde kontrast testinden geçmiyor** (beyaz üstünde ~2,22:1, WCAG AA 4,5:1 istiyor). Delta rakamlarında `font-weight: 590+` kullan ve rengi tek sinyal yapma (§7.2).

### 1.2 Labels / Backgrounds / Fills / Separators

| Token | Light | Dark |
|---|---|---|
| `Labels/Primary` | `#000000` | `#FFFFFF` |
| `Labels/Secondary` | `#3C3C4399` (60%) | `#EBEBF599` |
| `Labels/Tertiary` | `#3C3C434D` (30%) | `#EBEBF54D` |
| `Backgrounds/Primary` | `#FFFFFF` | `#000000` |
| `Backgrounds (Grouped)/Primary` | `#F2F2F7` | `#000000` |
| `Backgrounds (Grouped)/Secondary` | `#FFFFFF` | `#1C1C1E` |
| `Fills/Secondary` | `#78788029` | — |
| `Fills/Tertiary` | `#7676801F` | — |
| `Fills/Quaternary` | `#74748014` | — |
| `Separators/Opaque` | `#C6C6C8` | `#38383A` |
| `Separators/Vibrant` | `#E6E6E6` | — |

### 1.3 Vibrant varyantlar (glass üzerindeki içerik)

Liquid Glass yüzeyin üstündeki metin/ikon normal label rengini değil **vibrant** varyantı kullanır:

| Token | Light | Dark |
|---|---|---|
| `Labels - Vibrant/Primary` | `#1A1A1A` | `#F5F5F5` |
| `Labels - Vibrant/Secondary` | `#727272` | `#999999` |
| `Fills - Vibrant/Primary` | `#CCCCCC` | `#333333` |
| `Fills - Vibrant/Tertiary` | `#EDEDED` | `#121212` |

**Kural:** tab bar, toolbar, sheet başlığı gibi glass yüzeylerde `Labels - Vibrant/*`; normal içerik alanında `Labels/*`.

### 1.4 CSS

```css
:root{
  color-scheme: light dark;

  /* Accents */
  --blue:   light-dark(#0088FF, #0A84FF);
  --green:  light-dark(#34C759, #30D158);
  --yellow: light-dark(#FFCC00, #FFD60A);
  --cyan:   light-dark(#00C0E8, #64D2FF);
  --indigo: light-dark(#6155F5, #6E63F7);
  --red:    light-dark(#FF3B30, #FF453A);
  --orange: light-dark(#FF9500, #FF9F0A);

  /* Labels */
  --label:    light-dark(#000000, #FFFFFF);
  --label-2:  light-dark(#3C3C4399, #EBEBF599);
  --label-3:  light-dark(#3C3C434D, #EBEBF54D);

  /* Vibrant — glass üstü */
  --label-vib:   light-dark(#1A1A1A, #F5F5F5);
  --label-vib-2: light-dark(#727272, #999999);

  /* Backgrounds */
  --bg:         light-dark(#FFFFFF, #000000);
  --bg-grouped: light-dark(#F2F2F7, #000000);
  --bg-card:    light-dark(#FFFFFF, #1C1C1E);

  /* Fills & separators */
  --fill-2:      light-dark(#78788029, #78788052);
  --fill-3:      light-dark(#7676801F, #7676803D);
  --separator:   light-dark(#C6C6C8, #38383A);
  --separator-v: light-dark(#E6E6E6, #2C2C2E);
}
```

### 1.5 🔴 Grouped list inversiyonu

- **Light:** arka plan **gri** `#F2F2F7`, kartlar **beyaz** `#FFFFFF`
- **Dark:** arka plan **siyah** `#000000`, kartlar **`#1C1C1E`**

Bu inversiyon iOS'un imza hissi. Yanlış yaparsan hemen "web sitesi" gibi durur.

### 1.6 Grafik paleti

```css
--chart-tl:    var(--blue);    /* TL / nakit */
--chart-altin: var(--yellow);  /* altın */
--chart-poz:   var(--green);   /* pozitif / gerçek birikim */
--chart-fon:   #AF52DE;        /* fon */
--chart-hisse: var(--indigo);  /* hisse */
--chart-kur:   var(--cyan);    /* kur etkisi */
--chart-neg:   var(--red);     /* negatif / enflasyon aşınması */
```
Kural: artı hep yeşil, eksi hep kırmızı, altın hep sarı — her ekranda aynı. Kategorik seride en fazla 6 renk; 7. varsa "Diğer"e topla.

---

## 2. Tipografi

### 2.1 Font stack

```css
--font-ui: -apple-system, BlinkMacSystemFont, system-ui, "InterVariable", Inter, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
```

iPhone ve Mac'inde **gerçek SF Pro** render edilir — font dosyası dağıtılmadığı için lisans sorunu yok. Diğer cihazlarda Inter (SF Pro'ya ~%88 metrik yakınlık, SIL OFL).

⚠️ `font-synthesis-weight: none;` ekle — tarayıcı sahte kalın üretmesin.

### 2.2 Type scale — iOS (birinci el, HIG `typography.json`)

| Stil | Size | Leading | Regular | Emphasized | Tracking (Figma) |
|---|---|---|---|---|---|
| **Large Title** | 34 | 41 | 400 | **700** | **+0.4pt** |
| **Title 1** | 28 | 34 | 400 | 700 | — |
| **Title 2** | 22 | 28 | 400 | 700 | — |
| **Title 3** | 20 | 25 | 400 | **590** | — |
| **Headline** | 17 | 22 | **590** | 590 | **−0.43pt** |
| **Body** | 17 | 22 | 400 | **590** | **−0.43pt** |
| **Callout** | 16 | 21 | 400 | 590 | — |
| **Subheadline** | 15 | 20 | 400 | 590 | **−0.23pt** |
| **Footnote** | 13 | 18 | 400 | 590 | — |
| **Caption 1** | 12 | 16 | 400 | 590 | — |
| **Caption 2** | 11 | 13 | 400 | 590 | — |

**Minimum boyut: 11pt.** Varsayılan gövde: 17pt.

**`590` nedir?** SF Pro'nun variable weight ekseninde "Semibold". Klasik `600` değil. Inter'de de `font-weight: 590` çalışır (variable font).

**Display vs Text ayrımı artık yok** — HIG birebir: *"the system fonts support automatic adjustment of typographic designs to fit different sizes"* (dynamic optical sizing). Web'de karşılığı: büyük boyutlarda tracking'i manuel sıkılaştır.

**macOS scale** (masaüstü sidebar için): Large Title 26/32 · Title 1 22/26 · Title 2 17/22 · Title 3 15/20 · **Headline 13/16 Bold** · Body 13/16 · Callout 12/15 · Subheadline 11/14 · Footnote 10/13. Minimum 10pt.

### 2.3 Tailwind v4 tokenları

```css
@theme {
  --text-large-title: 2.125rem;   /* 34 */
  --text-large-title--line-height: 2.5625rem;   /* 41 */
  --text-large-title--letter-spacing: 0.0118em; /* +0.4pt @34 → POZİTİF */
  --text-large-title--font-weight: 700;

  --text-title-1: 1.75rem;   --text-title-1--line-height: 2.125rem;
  --text-title-2: 1.375rem;  --text-title-2--line-height: 1.75rem;
  --text-title-3: 1.25rem;   --text-title-3--line-height: 1.5625rem;

  --text-headline: 1.0625rem;
  --text-headline--line-height: 1.375rem;
  --text-headline--letter-spacing: -0.0253em;   /* −0.43pt @17 */
  --text-headline--font-weight: 590;

  --text-body: 1.0625rem;
  --text-body--line-height: 1.375rem;
  --text-body--letter-spacing: -0.0253em;

  --text-callout: 1rem;      --text-callout--line-height: 1.3125rem;

  --text-subhead: 0.9375rem;
  --text-subhead--line-height: 1.25rem;
  --text-subhead--letter-spacing: -0.0153em;    /* −0.23pt @15 */

  --text-footnote: 0.8125rem;  --text-footnote--line-height: 1.125rem;
  --text-caption-1: 0.75rem;   --text-caption-1--line-height: 1rem;
  --text-caption-2: 0.6875rem; --text-caption-2--line-height: 0.8125rem;
}
```

### 2.4 🔴 Tabular figures — pazarlık dışı

```css
.num { font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1; }
```

Proportional rakamlarda `1` dar, `0` geniştir. Sonuç: (a) tablo sütunları hizalanmaz, (b) **canlı güncellenen sayı her değiştiğinde genişliği değişir, yanındaki her şey titrer.** Apple hiçbir zaman bunu yapmaz.

**Nerede:** fiyat, bakiye, yüzde, tarih/saat, sayaç, tablo, grafik ekseni. **Nerede değil:** normal gövde metni.

### 2.5 HIG "don't"ları

- ❌ *"In general, avoid light font weights"* — Ultralight/Thin/Light kullanma
- ❌ Çok fazla farklı typeface karıştırma
- ❌ Font büyürken agresif truncation

---

## 3. Liquid Glass

Apple bunu Figma'da **sayısal variable** olarak tanımlamış — tahmin etmeye gerek yok:

| Variable | Değer | Anlamı |
|---|---|---|
| `Liquid Glass/Light Angle` | **0** | Specular highlight açısı |
| `Liquid Glass/Refraction` | **70** | Kırılma şiddeti |
| `Liquid Glass/Frost - Regular` | **6** | Standart yüzey buzlanması |
| `Liquid Glass/Frost - Medium` | **16** | Sheet/modal buzlanması |
| `Liquid Glass/Depth - Regular` | **30** | Derinlik |
| `Liquid Glass/Dispersion` | **20** | Renk saçılımı |
| `Liquid Glass/Splay - Regular` | **20** | Kenar yayılımı |
| `Liquid Glass/Opacity` | **25** | Materyal opaklığı |
| `Scroll Edge Effect/Blur Radius` | **10** | İçerik glass'ın altına kayınca üstte beliren blur |

### 3.1 Web karşılığı

```css
/* Regular glass — tab bar, toolbar */
.glass {
  background: light-dark(rgb(255 255 255 / .70), rgb(30 30 30 / .70));
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  border: .5px solid light-dark(rgb(255 255 255 / .30), rgb(255 255 255 / .12));
  box-shadow:
    inset 0 .5px 0 0 rgb(255 255 255 / .40),   /* specular rim, Light Angle 0 = üstten */
    0 1px 24px rgb(0 0 0 / .14);
}

/* Medium glass — sheet, modal (Frost 16) */
.glass--medium {
  background: light-dark(rgb(255 255 255 / .82), rgb(30 30 30 / .82));
  backdrop-filter: blur(40px) saturate(180%);
}

/* Scroll edge effect — içerik glass'ın altına kayınca */
.scroll-edge {
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
}
```

### 3.2 HIG kuralı: nerede kullanılır

**Sadece navigasyon ve kontrol katmanında** — tab bar, toolbar, sheet başlığı, floating buton. **İçerik alanında asla.** Apple'ın kendi kuralı bu; iki katman ayrımı Liquid Glass'ın tüm mantığı.

### 3.3 Gerçekçi beklenti

Gerçek refraction (`Refraction: 70`) web'de SVG `feDisplacementMap` + `backdrop-filter` ile yapılabiliyor — **ama sadece Chromium'da.** Safari desteklemiyor, yani iPhone'da çalışmaz. Deneme.

İyi haber: Liquid Glass hissini veren şeyin çoğu **rim light + blur + saturate + katman hiyerarşisi + hareket** — hepsi yukarıdaki CSS'te.

---

## 4. Layout ölçüleri (Apple Figma'dan)

| Ölçü | Değer |
|---|---|
| Status bar yüksekliği | **62** |
| Home indicator | **144 × 5** |
| Sheet grabber | **58 × 4** |
| Dokunma hedefi minimum | **44 × 44** |
| İçerik yan margin (iPhone) | **16–20** |
| Liste satırı — tek satır | **44** |
| Liste satırı — alt başlıklı | **58–60** |
| Inset grouped yan girinti | **16–20** |
| Inset grouped köşe yarıçapı (iOS 26+) | **16–18** |
| Separator sol inset | 16 (ikonsuz) / ikon genişliği + boşluk |

### 4.1 Spacing — 4pt tabanlı

| Token | px | Kullanım |
|---|---|---|
| 1 | 4 | İkon-metin arası |
| 2 | 8 | Sıkı iç boşluk |
| 3 | 12 | Liste satırı dikey |
| **4** | **16** | **Varsayılan kenar boşluğu** |
| 5 | 20 | Kart iç boşluğu |
| 6 | 24 | Bölümler arası |
| 8 | 32 | Büyük bölüm ayrımı |

### 4.2 Radius

| Token | px | Nerede |
|---|---|---|
| sm | 8 | Rozet, etiket |
| md | 12 | Buton, input |
| **lg** | **18** | **Kart / inset grouped bölüm** (iOS 26+ büyüdü) |
| xl | 28 | Sheet üst köşeleri |
| full | 9999 | **Tab bar kapsülü**, segmented control, avatar |

**Concentric radius kuralı** (WWDC25 #356): iç içe köşelerde `iç_radius = dış_radius − padding`. Kart içinde kart varsa bunu uygula, yoksa köşeler "yanlış" görünür.

---

## 5. 🔴 Tab bar — iOS 26/27'de yüzen kapsül oldu

Apple'ın Figma dosyasındaki örneği ekran görüntüsüyle doğruladım: **tab bar artık kenardan kenara bir bar değil, içeriğin üstünde yüzen bir kapsül.** Sağda ayrı, kopuk bir yuvarlak buton var (arama/aksiyon).

HIG birebir:
> **Position:** *"Floats above content at bottom of screen"*
> **Background:** *"Liquid Glass material allowing content to peek through"*
> **Minimize Behavior:** *"Can minimize tab bar… when scrolling down."*

```css
.tabbar{
  position: fixed; z-index: 100;
  left: 21px; right: 21px;
  bottom: calc(21px + env(safe-area-inset-bottom));
  height: 56px;
  border-radius: 28px;               /* kapsül = yükseklik / 2 */
  display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;

  background: light-dark(rgb(255 255 255 / .70), rgb(30 30 30 / .70));
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  border: .5px solid rgb(255 255 255 / .30);
  box-shadow: inset 0 .5px 0 0 rgb(255 255 255 / .40), 0 1px 24px rgb(0 0 0 / .14);
}
.tab{
  display:flex; flex-direction:column; align-items:center; justify-content:center;
  gap:2px; min-height:44px;
  font-size:11px;                    /* Caption 2 */
  color: var(--label-vib-2);
}
.tab[data-active] { color: var(--blue); }
.tab svg { width:26px; height:26px; }
```

### 5.1 HIG "don't"ları — tab bar

- ❌ *"Don't use tab bars for actions"* — aksiyon için toolbar
- ❌ *"Don't hide the tab bar"* (modal hariç)
- ❌ *"Don't create overflow tabs"* — "Daha fazla" sekmesi yapma
- ❌ *"Don't disable or hide tab bar buttons"* — içerik yoksa **nedenini açıkla**, butonu kapatma
- ✅ Etiket **zorunlu**, tek kelime tercih et
- ✅ **5 veya daha az** sekme

⚠️ **Minimize-on-scroll'u bizde YAPMA.** HIG destekliyor ama finansal veri ve tablo tarama görevinde navigasyonun kaybolması maliyetli. Kapsül sabit kalsın.

### 5.2 Bizim tab bar'ımız

**4 sekme + ayrık aksiyon butonu:** Özet · Portföy · Bütçe · Ayarlar, sağda kopuk yuvarlak **+** (işlem ekle).

Bu, hem HIG'in "tab bar'ı aksiyon için kullanma" kuralına uyuyor hem de Apple'ın kendi örneğindeki ayrık buton desenini takip ediyor. Önceki "ortada + butonu" tasarımı HIG'e aykırıydı.

---

## 6. Liste ve kart

### 6.1 🔴 Section header'lar artık BÜYÜK HARF DEĞİL

Apple `adopting-liquid-glass` dokümanı birebir:
> *"Adopt **title-style capitalization** for section headers (**no ALL CAPS**). Use FormStyle/grouped for forms. **Larger row height and padding. Increased corner radius for sections.**"*

```css
.section-header{
  font-size: var(--text-subhead);   /* 15 */
  font-weight: 590;
  color: var(--label);              /* eskiden label-2 + uppercase idi */
  /* text-transform: uppercase; ← KULLANMA */
  margin: 24px 4px 8px;
}
```

### 6.2 Inset grouped — iOS'ta modern varsayılan

```css
.list--inset{
  background: var(--bg-grouped);
  padding-inline: 16px;
}
.list__group{
  background: var(--bg-card);
  border-radius: 18px;
  overflow: hidden;
}
.list__row{
  display:flex; align-items:center; gap:12px;
  min-height:44px; padding:11px 16px;
  border-bottom:.5px solid var(--separator-v);
}
.list__row:last-child{ border-bottom:none }
```

| Stil | Ne zaman |
|---|---|
| **Inset grouped** | Varsayılan. Hesap listeleri, ayarlar, bütçe kategorileri |
| **Plain** | Homojen akan liste — işlem geçmişi, arama sonuçları |
| **Grouped** | Header/footer açıklaması gereken bölümler |

---

## 7. Finansal veri gösterimi

HIG'de "finansal UI" diye bir bölüm **yok** — ama Charts ve Entering Data bölümlerinde doğrudan uygulanabilir kurallar var (hepsi birinci el).

### 7.1 Kurallar

| HIG kuralı (birebir) | Bize çevirisi |
|---|---|
| *"The data itself should be most prominent; descriptions and axes provide context without competing with data."* | Büyük rakam en baskın; etiket ve tarih ikincil |
| *"For bar charts: zero lower bound lets people visually compare relative heights. For other charts: a zero lower bound may obscure meaningful differences"* | **Bar chart 0'dan başlar, line chart başlamaz** — net servet grafiğini 0'dan başlatma |
| *"Avoid relying solely on color to differentiate… Health uses red/black colors AND two different point shapes"* | **▲/▼ + işaret zorunlu**, sadece yeşil/kırmızı yetmez |
| *"Let people interact… but don't require interaction to reveal critical information"* | Ana rakam her zaman görünür; scrub sadece detay verir |
| *"If you simply need to provide data… consider offering the data in a list or table that people can scroll, search, and sort."* | **İşlem geçmişi tablo, grafik değil** |
| *"For numeric data, use a number formatter…"* | `Intl.NumberFormat` zorunlu |

### 7.2 Büyük rakam + delta kalıbı

```html
<div class="metric">
  <p class="metric__label">Net Servet</p>
  <p class="metric__value num">2.847.300<span class="metric__frac">,00 ₺</span></p>
  <p class="metric__delta metric__delta--up">
    <span aria-hidden="true">▲</span>
    <span class="num">+312.400 ₺</span>
    <span class="num">(+%12,3)</span>
    <span class="sr-only">artış</span>
  </p>
</div>
```

```css
.metric__label{ font-size:var(--text-subhead); color:var(--label-2) }
.metric__value{
  font-size:var(--text-large-title); font-weight:700;
  line-height:1.206; letter-spacing:0.0118em;   /* Large Title +0.4pt */
}
.metric__frac{ font-size:.6em; color:var(--label-2) }  /* kuruş geri çekilir */
.metric__delta{ font-size:var(--text-callout); font-weight:590 }
.metric__delta--up{ color:var(--green) } .metric__delta--down{ color:var(--red) }
```

`font-weight: 590` sadece estetik değil — `#34C759` yeşilinin kontrast eşiğini geçmesini sağlıyor.

---

## 8. Hareket

| Etki | Nasıl | Bundle |
|---|---|---|
| Sayfa/sekme geçişi | View Transitions API | 0 KB |
| Liste ekle/çıkar | AutoAnimate | ~2 KB |
| Sheet spring, sayı sayacı | Motion — sadece gerekirse | ~32 KB |

iOS sheet eğrisi: `cubic-bezier(0.32, 0.72, 0, 1)`

`@media (prefers-reduced-motion: reduce)` her animasyonda kontrol edilecek.

---

## 9. İkonlar

**Phosphor** birincil, **Lucide** yedek. SF Symbols'un yerine geçen açık lisanslı set — 6 ağırlık ve `fill` varyantı olan tek büyük set, iOS tab bar dili (seçili dolu / seçilmemiş çizgi) birebir çıkıyor.

```tsx
import { House, ChartPieSlice, Wallet, Gear } from "@phosphor-icons/react";
<House size={26} weight={active ? "fill" : "regular"} />
```

**26px, 24 değil** — SF Symbols'un optik boyutuna daha yakın.

---

## 10. Bileşen envanteri

Figma'da bu sırayla kur:

| # | Bileşen | Varyantlar |
|---|---|---|
| 1 | Text | 11 stil (§2.2) |
| 2 | Icon | regular / fill · 20/24/26 |
| 3 | Button | filled / tinted / plain / destructive · sm/md/lg · min 44px |
| 4 | Input | text / number / currency / date / **password** (göster-gizle ikonu) · **min 16px font** |
| 5 | SegmentedControl | 2–4 segment |
| 6 | Card | plain / inset grouped · radius 18 |
| 7 | ListRow | 44 / 58 / ikonlu / chevron'lu |
| 8 | StatTile | büyük rakam + delta (▲/▼ + işaret) |
| 9 | ChartCard | başlık + grafik + `price_date` rozeti · sabit min-h |
| 10 | ProgressBar | normal / uyarı / aşım + **pace çizgisi** |
| 11 | Badge | nötr / pozitif / negatif / uyarı |
| 12 | **TabBar** | **yüzen kapsül, 4 sekme + ayrık + butonu** |
| 13 | NavBar | large title / inline · scroll edge effect |
| 14 | Sheet | yarım / tam · grabber 58×4 · radius 28 |
| 15 | EmptyState | ikon + başlık + açıklama + CTA |

### 10.1 Ekranlar

> **Rota ağacının ve çizim sırasının tek kaynağı:**
> `../../03-urun/akislar/site-haritasi.md` — V0'ın 11 ekranı, koruma matrisi,
> sayfa/sheet kararı, her ekranın **dört durumu** (boş · yükleniyor · hata · dolu)
> orada. Akışlar: `../../03-urun/akislar/kullanici-akislari.md`
>
> Aşağıdaki tablo ekranların **yerleşim dili**ni verir, listesini değil.

Her ekranı **önce mobil (390×844), sonra masaüstü (1440)**:

| Ekran | Mobil | Masaüstü |
|---|---|---|
| **Giriş** | Ortalanmış tek kart, tab bar **yok** | Ortalanmış kart, maks 400px, sidebar **yok** |
| Özet | Dikey kart akışı, large title | 12 kolon grid, sidebar |
| Portföy | Pozisyon kartları | Tablo + yan panel |
| İşlemler | Gün gruplu plain liste → sheet | Data table + filtre |
| Bütçe | Kategori progress listesi | Grid + trend |
| İşlem Ekle | Tam ekran sheet | Modal |
| Ayarlar | Inset grouped | Sidebar + içerik |
| **Kullanıcılar** (admin) | ListRow + sheet ile ekle/düzenle | Tablo + yan panel |

### 10.2 Giriş ekranı — kurallar

Uygulama kabuğunun **dışında**: navigasyon yok, tab bar yok, sidebar yok.
Giriş yapmamış kişiye gezinecek yer gösterme.

| Kural | Değer | Neden |
|---|---|---|
| Alanlar | **kullanıcı adı** + şifre. Bu kadar | E-posta hiç toplanmıyor — sentetik adresi istemci üretir |
| Input font | **min 16px** | Küçükse iOS otomatik zoom yapar (§HIG) |
| Dokunma hedefi | min 44×44 | HIG |
| `autocomplete` | `username` · `current-password` | Şifre yöneticileri bunu bekler |
| Hata gösterimi | Formun **üstünde** tek satır, `--red` | Alan altına iki ayrı hata koyma — hangisinin yanlış olduğunu ele verir |
| Buton durumu | boşken `disabled`, gönderirken spinner | Çift gönderim engeli |
| Otomatik odak | masaüstünde kullanıcı adı alanı | Mobilde odaklama — klavye ekranı kaplar |

🔴 **Ekranda bulunmayacaklar:** "Hesap oluştur", "Şifremi unuttum", "Google ile
giriş", "Beni hatırla". Hiçbiri yok — link bile koyma. Gerekçe:
`../../03-urun/akislar/giris-ve-kullanici-yonetimi.md` §1.

Marka için kart üstünde `--blue` accent'li kilit ikonu + uygulama adı yeter.
Karanlık modda kart `--bg-secondary`, arka plan `--bg-grouped` (§1.5 inversiyonu).

---

## 11. Figma kurulum sırası

1. Yeni dosya → **Variables**
2. `Color` koleksiyonu, Light + Dark mode: §1'deki tüm tokenlar (Accents, Labels, Vibrant, Backgrounds, Fills, Separators)
3. `Number` koleksiyonu: spacing §4.1, radius §4.2, layout ölçüleri §4
4. **Text styles:** §2.2'deki 11 stil
5. **Effect styles:** §3.1'deki glass seviyeleri
6. Bileşenler §10 sırasıyla
7. Ekranlar §10.1 sırasıyla
8. Export → `../ekranlar/`

> Apple'ın kitini **referans olarak açık tut** — ölçü ve davranış doğrulaman gerektiğinde bak. Bileşenleri kendi dosyanda kur.

---

## 12. macOS 27 katmanı — masaüstü (≥768px)

**7 Ağustos 2026** eklendi. Değerler **macOS 27 Figma UI Kit** variable
tanımlarından birinci el okundu (`get_variable_defs`, Forms sayfası / Form
component'i). Mobilde iOS ölçeği geçerli kalır; `md:` breakpoint'inde
bileşenler macOS yoğunluğuna iner.

### 12.1 Kontrol ölçüleri (Figma variable adlarıyla, birinci el)

| Variable | Değer | Bize çevirisi |
|---|---|---|
| `Global/Font Size` | **13** | macOS gövde fontu (iOS 17'ye karşılık) |
| `Global/Height` | **24** | Buton, input, popup — regular boy |
| `Global/Radius` · `Button/Radius` | **6** | Kontrol köşesi (iOS 12'ye karşılık) |
| `Button/Padding - Horizontal` | **16** | Buton yatay iç boşluk |
| `Toggle (Switch)/Track` | **36×16** | iOS 51×31'e karşılık |
| `Toggle (Switch)/Knob` | **21×13** | **Geniş kapsül** — iOS'un yuvarlak knob'u değil |
| `Checkboxes/Width` / `Radius` | **16** / **5.5** | |
| `Radio Button/Width` / `Dot` | **16** / **4.8** | |
| `Stepper/Width` / `Radius` | **20** / **6** | |
| `Fields/Inset - Left/Right` | **8** | Input iç boşluk |
| Forms satır yüksekliği | **42** | iOS 44'e karşılık (metadata'dan) |

⚠️ **Toggle açık durumu macOS'ta sistem accent'ini (mavi) izler — yeşil iOS'a
özgü.** (Önceki oturumda macOS kitinden doğrulandı; knob basılıyken 73×46'ya
kadar büyüyen geniş kapsül davranışı da oradan.)

### 12.2 macOS Labels & Fills — alfa tabanlı

iOS'un aksine macOS label'ları saf siyah değil, alfa siyahtır:

| Token | Light (birinci el) | Dark (HIG karşılığı) |
|---|---|---|
| `Labels/Primary` | `#000000D9` (85%) | `#FFFFFFD9` |
| `Labels/Secondary` | `#00000080` (50%) | `#FFFFFF8C` (55%) |
| `Labels/Tertiary` | `#00000040` (25%) | `#FFFFFF40` |
| `Labels/Quinary` | `#0000000D` (5%) | `#FFFFFF1A` |
| `Fills - Opaque/Primary` | `#0000001A` (10%) | `#FFFFFF1A` |
| `Fills - Opaque/Quaternary` | `#00000008` (3%) | `#FFFFFF0F` |
| `Accents/Blue` | `#0088FF` | — iOS ile aynı ✓ |

### 12.3 Kod karşılığı — `src/styles/tokens.css`

- Tipografi: `--text-mac-large-title` … `--text-mac-footnote` (§2.2 macOS scale)
- Ölçüler: `--spacing-mac-control` (24) · `--spacing-mac-row` (42) ·
  `--spacing-mac-field-inset` (8) · `--radius-mac` (6)
- Renkler: `--label-mac`, `--label-mac-2`, `--label-mac-3`, `--label-mac-5`,
  `--fill-mac`, `--fill-mac-4`, `--segment-secili`

### 12.4 Platform dili kuralı

| | Mobil (<768) — iOS | Masaüstü (≥768) — macOS |
|---|---|---|
| Navigasyon | Yüzen kapsül tab bar (glass) | Sidebar 240px |
| Gövde fontu | 17 / 22 | 13 / 16 |
| Liste satırı | min 44 | min 42 |
| Kontrol boyu | 44–50, radius 12 | 24, radius 6 |
| Toggle | 51×31, yeşil | 36×16 geniş kapsül knob, mavi |
| Dokunma/tıklama hedefi | 44×44 | işaretçi hassas — 24 yeterli |

### 12.5 Bileşen envanteri — kod durumu (`src/components/ui/`)

| Bileşen (§10) | Dosya | Not |
|---|---|---|
| Button | `buton.tsx` | dolgulu/renkli/duz/yikici · sm/md/lg · iki yoğunluk |
| Card | `kart.tsx` | radius 18, içerik katmanı (glass yok) |
| ListRow | `liste.tsx` | `ListeGrup` + `ListeSatir`, 44→42 |
| Input | `girdi.tsx` | iOS dolgu / macOS kontur, min 16px mobil font |
| Toggle | `anahtar.tsx` | iki platform geometrisi birinci el |
| SegmentedControl | `segmentli-kontrol.tsx` | kapsül, radiogroup semantiği |
| Badge | `rozet.tsx` | notr/pozitif/negatif/uyari |
| StatTile | `metrik.tsx` | §7.2 kalıbı, `delta()` ile ▲/▼ + sr-only |
| ProgressBar | `ilerleme.tsx` | uyarı ≥%80, aşım >%100, pace çizgisi |
| EmptyState | `bos-durum.tsx` | sakin ton |
| TabBar | `../layout/tab-bar.tsx` | ✓ önceden vardı |
| Sidebar | `../layout/sidebar.tsx` | ✓ önceden vardı |
| NavBar / Sheet / ChartCard | — | ekran üretimiyle birlikte gelecek |

Yardımcı: `src/lib/sinif.ts` (bağımlılıksız class birleştirme).

---

## Kaynaklar

**Birinci el:** [Apple iOS & iPadOS 27 UI Kit (Figma)](https://www.figma.com/design/PBC3EHsIxQvXNbAtcMCnss/iOS-and-iPadOS-27--Community-) · [macOS 27 UI Kit (Figma)](https://www.figma.com/design/wfAgnb5RBzMAy5EyhkZlSl/macOS-27--Community-) · [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines) · HIG JSON veri katmanı (`developer.apple.com/tutorials/data/design/human-interface-guidelines/*.json`) — typography, tab-bars, lists-and-tables, charts, materials, dark-mode, entering-data · [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass) · [WWDC25 #356 — Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/)

**İkinci el:** [MacRumors — iOS 27 Liquid Glass](https://www.macrumors.com/2026/06/10/how-liquid-glass-is-changing-in-ios-27/) · [Donny Wals — Tab bars on iOS 26](https://www.donnywals.com/exploring-tab-bars-on-ios-26-with-liquid-glass/) · [learnui.design — iOS design guidelines](https://www.learnui.design/blog/ios-design-guidelines-templates.html)

**Fontlar/ikonlar:** [Inter](https://rsms.me/inter/) (SIL OFL) · [Phosphor Icons](https://phosphoricons.com/) (MIT)
