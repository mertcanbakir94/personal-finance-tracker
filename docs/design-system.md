# Design System

Design tokens, components and interaction rules of the app. The visual language follows Apple's
iOS 27 UI kit and Human Interface Guidelines (HIG). `src/styles/tokens.css` is the implementation.

SF Pro and SF Symbols are not bundled: text uses the `system-ui` font stack and icons come from
Uicons.

---

## 1. Color

From the Apple Figma `Accents`, `Labels`, `Backgrounds`, `Fills`, and `Separators` collections.

### 1.1 Accents

| Token | Light | Used for |
|---|---|---|
| `Accents/Blue` | **`#0088FF`** | Primary action, active tab, links |
| `Accents/Green` | `#34C759` | Positive change, income |
| `Accents/Yellow` | `#FFCC00` | **Gold** |
| `Accents/Cyan` | **`#00C0E8`** | FX effect |
| `Accents/Indigo` | **`#6155F5`** | Stocks |

**`#34C759` green fails contrast on small text** (~2.22:1 on white; WCAG AA wants 4.5:1). Use `font-weight: 590+` on delta figures and never make color the only signal (§7.2).

### 1.2 Labels / Backgrounds / Fills / Separators

| Token | Light | Dark |
|---|---|---|
| `Labels/Primary` | `#000000` | `#FFFFFF` |
| `Labels/Secondary` | `#3C3C4399` (60%) | `#EBEBF599` |
| `Labels/Tertiary` | `#3C3C434D` (30%) | `#EBEBF54D` |
| `Backgrounds/Primary` | `#FFFFFF` | `#1C1C1E` |
| `Backgrounds (Grouped)/Primary` | `#F2F2F7` | `#1C1C1E` |
| `Backgrounds (Grouped)/Secondary` | `#FFFFFF` | `#2C2C2E` |
| `Fills/Secondary` | `#78788029` | — |
| `Fills/Tertiary` | `#7676801F` | — |
| `Fills/Quaternary` | `#74748014` | — |
| `Separators/Opaque` | `#C6C6C8` | `#38383A` |
| `Separators/Vibrant` | `#E6E6E6` | — |

### 1.3 Vibrant variants (content on glass)

Text/icons sitting on a Liquid Glass surface use the **vibrant** variant, not the normal label color:

| Token | Light | Dark |
|---|---|---|
| `Labels - Vibrant/Primary` | `#1A1A1A` | `#F5F5F5` |
| `Labels - Vibrant/Secondary` | `#727272` | `#999999` |
| `Fills - Vibrant/Primary` | `#CCCCCC` | `#333333` |
| `Fills - Vibrant/Tertiary` | `#EDEDED` | `#121212` |

**Rule:** on glass surfaces (tab bar, toolbar, sheet header) use `Labels - Vibrant/*`; in the content area use `Labels/*`.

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

  /* Vibrant — on glass */
  --label-vib:   light-dark(#1A1A1A, #F5F5F5);
  --label-vib-2: light-dark(#727272, #999999);

  /* Backgrounds — dark side uses the ELEVATED set, not the base one */
  --bg:         light-dark(#FFFFFF, #1C1C1E);
  --bg-grouped: light-dark(#F2F2F7, #1C1C1E);
  --bg-card:    light-dark(#FFFFFF, #2C2C2E);

  /* Fills & separators */
  --fill-2:      light-dark(#78788029, #78788052);
  --fill-3:      light-dark(#7676801F, #7676803D);
  --separator:   light-dark(#C6C6C8, #48484A);
  --separator-v: light-dark(#E6E6E6, #3A3A3C);
}
```

### 1.4b Action family — the colors that carry text and fills

Apple's raw accents fail WCAG AA in light mode when used as **text** or as a
**fill under white text**. Measured on white:

| Raw Apple value | As text on white | Verdict |
|---|---|---|
| `--blue` `#0088FF` | **3.52:1** | fails AA (link, active tab, plain button) |
| `--green` `#34C759` | **2.22:1** | fails outright (delta figures) |
| `--orange` `#FF9500` | **2.20:1** | fails outright (warning badge) |
| `--red` `#FF3B30` | **3.55:1** | fails AA (error text) |
| white on `--blue` fill | **3.52:1** | fails AA (primary button label) |

Per the project's standing decision — *accessibility over Apple fidelity where
Apple's own palette fails AA* — the raw `--blue/--green/--red/--orange` stay
**pristine** and are used for icons, borders, chart series and graphical fills.
Text and button fills use a separate family:

```css
/* Fills, with white text on top */
--blue-aksiyon: light-dark(#0069d9, #0a6fe0);   /* white: 5.22:1 · 4.81:1 */
--red-aksiyon:  light-dark(#d93025, #d93025);   /* white: 4.77:1 */

/* Text and icons carrying an accent */
--blue-metin:   light-dark(#0062cc, #0a84ff);   /* 5.80:1 · 4.66:1 */
--green-metin:  light-dark(#1e7a34, #30d158);   /* 5.40:1 · 8.42:1 */
--red-metin:    light-dark(#c9000f, #ff453a);   /* 6.02:1 · 4.99:1 */
--orange-metin: light-dark(#9a5200, #ff9f0a);   /* 5.86:1 · 8.28:1 */
```

This mirrors the `color/action/*` split already made in the Figma library.
Dark mode mostly keeps Apple's values because they already pass on a dark card;
only the filled-button blue needed darkening (`#0A84FF` gives white just
3.65:1).

**Label alphas are raised too.** Apple's light-mode secondary (60%) measures
3.44:1 and tertiary (30%) measures 1.73:1; dark tertiary (30%) measures 2.48:1.
The tokens ship at **75% / 62%** light and **60% / 50%** dark → 5.16:1, 3.62:1,
5.95:1, 4.55:1. Tertiary is deliberately held to the 3:1 UI threshold: it is
placeholder and disabled text, never body copy.

### 1.5 Grouped-list inversion

- **Light:** background is **gray** `#F2F2F7`, cards are **white** `#FFFFFF`
- **Dark:** background is `#1C1C1E`, cards are `#2C2C2E`

This inversion is iOS's signature feel. Get it wrong and it immediately reads as "a website".

⭐ **The dark side uses the ELEVATED set, not the base one.** Apple ships two
official dark grouped palettes:

| | Background | Card | In-card separator |
|---|---|---|---|
| Base | `#000000` | `#1C1C1E` | `#2C2C2E` |
| **Elevated** | `#1C1C1E` | `#2C2C2E` | `#3A3A3C` |

The base set is right for iOS on OLED but wrong inside a desktop window —
macOS window backgrounds are never pure black. The tones in System Settings and
the App Store are exactly the elevated set; the HIG defines that context for
sheets, popovers and windows. Since this app shares one shell across mobile and
desktop, a single palette was picked and elevated won: no contrast is lost on
mobile either (white text on `#2C2C2E` measures 12.6:1).

### 1.6 Chart palette

```css
--chart-tl:    var(--blue);    /* TRY / cash */
--chart-altin: var(--yellow);  /* gold */
--chart-poz:   var(--green);   /* positive / real savings */
--chart-fon:   #AF52DE;        /* funds */
--chart-hisse: var(--indigo);  /* stocks */
--chart-kur:   var(--cyan);    /* FX effect */
--chart-neg:   var(--red);     /* negative / inflation erosion */
```

Rule: positive is always green, negative always red, gold always yellow — on every screen. At most 6 colors in a categorical series; if there is a 7th, fold it into "Other".

---

## 2. Typography

### 2.1 Font stack

```css
--font-ui: -apple-system, BlinkMacSystemFont, system-ui, "InterVariable", Inter, sans-serif;
--font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
```

iPhone and Mac render **real SF Pro** — no font files are distributed, so no licensing issue. Other devices get Inter (~88% metric match to SF Pro, SIL OFL).

Add `font-synthesis-weight: none;` — the browser must not fake bold weights.

### 2.2 Type scale — iOS

| Style | Size | Leading | Regular | Emphasized | Tracking (Figma) |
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

**Minimum size: 11pt.** Default body: 17pt.

**What is `590`?** "Semibold" on SF Pro's variable weight axis — not the classic `600`. Inter also honors `font-weight: 590` (variable font).

**The Display vs Text split no longer exists** — per the HIG: *"the system fonts support automatic adjustment of typographic designs to fit different sizes"* (dynamic optical sizing). Web equivalent: manually tighten tracking at large sizes.

### 2.3 Tailwind v4 tokens

Every style defines size, line height **and** tracking, because tracking depends on the size.
Conversion: `em = pt ÷ size`.

```css
@theme {
  --text-large-title: 2.125rem;   /* 34 */
  --text-large-title--line-height: 2.5625rem;   /* 41 */
  --text-large-title--letter-spacing: 0.0118em; /* +0.4pt @34 → POSITIVE */
  --text-large-title--font-weight: 700;

  --text-title-1: 1.75rem;   --text-title-1--line-height: 2.125rem;
  --text-title-1--letter-spacing: 0.0129em;     /* +0.36pt @28 → still positive */
  --text-title-2: 1.375rem;  --text-title-2--line-height: 1.75rem;
  --text-title-2--letter-spacing: -0.0118em;    /* −0.26pt @22 → turns negative */
  --text-title-3: 1.25rem;   --text-title-3--line-height: 1.5625rem;
  --text-title-3--letter-spacing: -0.0225em;    /* −0.45pt @20 → tightest of the ramp */

  --text-headline: 1.0625rem;
  --text-headline--line-height: 1.375rem;
  --text-headline--letter-spacing: -0.0253em;   /* −0.43pt @17 */
  --text-headline--font-weight: 590;

  --text-body: 1.0625rem;
  --text-body--line-height: 1.375rem;
  --text-body--letter-spacing: -0.0253em;

  --text-callout: 1rem;      --text-callout--line-height: 1.3125rem;
  --text-callout--letter-spacing: -0.0194em;    /* −0.31pt @16 */

  --text-subhead: 0.9375rem;
  --text-subhead--line-height: 1.25rem;
  --text-subhead--letter-spacing: -0.0153em;    /* −0.23pt @15 */

  --text-footnote: 0.8125rem;  --text-footnote--line-height: 1.125rem;
  --text-footnote--letter-spacing: -0.0062em;   /* −0.08pt @13 → nearly neutral */
  --text-caption-1: 0.75rem;   --text-caption-1--line-height: 1rem;
  --text-caption-1--letter-spacing: 0em;        /* neutral — the ramp's turning point */
  --text-caption-2: 0.6875rem; --text-caption-2--line-height: 0.8125rem;
  --text-caption-2--letter-spacing: 0.0055em;   /* +0.06pt @11 → opens up again */
}
```

The ramp travels **+0.4 → −0.45 → +0.06**: it tightens as type grows, peaks
around 20px, then opens back up as type shrinks. Caption 1 (12px) is exactly
neutral.

### 2.4 Tabular figures — non-negotiable

```css
.num { font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1; }
```

In proportional figures `1` is narrow and `0` is wide. Result: (a) table columns don't align, (b) **a live-updating number changes width on every tick and everything next to it jitters.** Apple never ships that.

**Where:** prices, balances, percentages, dates/times, counters, tables, chart axes. **Where not:** regular body copy.

### 2.5 HIG "don'ts"

- ❌ *"In general, avoid light font weights"* — no Ultralight/Thin/Light
- ❌ Don't mix too many typefaces
- ❌ No aggressive truncation as fonts scale up

---

## 3. Liquid Glass

Apple defines this in Figma as **numeric variables** — no guessing needed:

| Variable | Value | Meaning |
|---|---|---|
| `Liquid Glass/Light Angle` | **0** | Specular highlight angle |
| `Liquid Glass/Refraction` | **70** | Refraction intensity |
| `Liquid Glass/Frost - Regular` | **6** | Standard surface frost |
| `Liquid Glass/Frost - Medium` | **16** | Sheet/modal frost |
| `Liquid Glass/Depth - Regular` | **30** | Depth |
| `Liquid Glass/Dispersion` | **20** | Color dispersion |
| `Liquid Glass/Splay - Regular` | **20** | Edge splay |
| `Liquid Glass/Opacity` | **25** | Material opacity |
| `Scroll Edge Effect/Blur Radius` | **10** | Blur that appears when content scrolls under glass |

### 3.0 Material weight carries hierarchy

Two rules decide which frost a surface gets — and they are about the surface,
not the class name:

1. **Bigger surfaces read as thicker.** A sheet covering half the screen cannot
   wear the same frost as a notification chip.
2. **What's *underneath* counts too.** Over busy or text-heavy content a surface
   needs heavier material to separate; over a plain fill it doesn't.

Mapping:

| Surface | Class | Frost | Why |
|---|---|---|---|
| Sidebar, notification, login card, theme switch | `glass` | 6 | Small-to-medium chrome over plain ground |
| **Sheet** | `glass glass-medium` | **16** | Rule 1 — largest surface in the app |
| **Alert** | `glass` | 6 | Rule 1, other direction — a ~300px decision box is not a half-screen surface |
| **Tooltip** | `glass-medium` | **16** | Rule 2 — lands on charts and number columns |
| Tab bar capsule | `glass-nav` | blur 14 | Figma reference 233:170, no border |
| Top bar band | `scroll-edge-ust` | blur 28 | Its own recipe, not a glass class |

> **Never stack a light translucent surface on another** — legibility
> collapses. That is why the menu layer inside a sheet is flat `--bg-card`.

### 3.1 Web equivalent

```css
/* Regular glass — tab bar, toolbar */
.glass {
  background: light-dark(rgb(255 255 255 / .70), rgb(30 30 30 / .70));
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  border: .5px solid light-dark(rgb(255 255 255 / .30), rgb(255 255 255 / .12));
  box-shadow:
    inset 0 .5px 0 0 rgb(255 255 255 / .40),   /* specular rim, Light Angle 0 = from the top */
    0 1px 24px rgb(0 0 0 / .14);
}

/* Medium glass — sheet, modal (Frost 16). Written ALONGSIDE `.glass`, never
   alone: it only raises fill + blur; border, rim and shadow come from `.glass`. */
.glass--medium {
  background: light-dark(rgb(255 255 255 / .82), rgb(30 30 30 / .82));
  backdrop-filter: blur(40px) saturate(180%);
}

/* Scroll edge effect — when content slides under the glass */
.scroll-edge {
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
}
```

> The band uses the page background (`--bg-grouped`). See `scroll-edge-ust` in `globals.css`.

### 3.2 Glass must have an off switch — three preference signals

Reduce Motion is not the only accessibility switch. iOS and macOS expose three,
independently togglable, and the last two aim squarely at what this system leans
on hardest. Someone who turns transparency off usually does it because they
**can't read** through it: content moving behind glass makes patterns under text.

| Signal | Effect |
|---|---|
| `prefers-reduced-motion` | All durations → `0.01ms`. Springs are skipped entirely, the end state is applied directly. **Exception:** the notification's lifetime counter is a timer, not motion — it is preserved, otherwise the message would close on the frame it was born. |
| `prefers-reduced-transparency` | Blur off, fill becomes `--glass-opak`, rim light removed (it described the material's *thickness* — meaningless on a solid). A plain separating shadow replaces it. The top band's mask **stays**: that is a transition, not a transparency effect. |
| `prefers-contrast: more` | Transparency off (contrast ratio is undefined over a translucent fill — it depends on whatever is behind it) plus a defined edge. Alpha-based tokens collapse to opaque: `--label-2`/`--label-3` → `--label`, separators → `--kontur-guclu`. |

Implementation notes:

- Rules live **at the end of `globals.css`, unlayered.** Tailwind utilities sit
  in `@layer utilities`; an unlayered rule beats every layered one in the
  cascade, so `.glass` is overridden without `!important`.
- The edge is drawn with `outline`, **not `border`** — `.glass` already carries a
  0.5px border and thickening it would change the box and shift layout.
  `outline` is out of flow.
>
> It was briefly switched to `--bg-card` (dark `#2c2c2e`): visible everywhere,
> but it read as a grey plate sitting on top of the page. **Rejected.**
>
> What made the band look "clipped left and right" was never the colour — it was
> **opacity**. At 88% the charts' saturated colours bled through as bright
> patches, and since those patches stopped where the cards stopped, the band
> appeared to stop there too. The band always spanned the full viewport
> (measured 0→1639). **94%** kills the bleed: the strip now reads as one tone
> edge to edge, and the glass still works because the mask fades downward.
>
> The band is `z-20` and the sidebar `z-40`, so it passes **underneath** the
> sidebar.

### 3.3 HIG rule: where it's used

**Only in the navigation and control layer** — tab bar, toolbar, sheet header, floating button. **Never in the content area.** This is Apple's own rule; the two-layer split is the whole logic of Liquid Glass.

### 3.4 Realistic expectations

True refraction (`Refraction: 70`) is possible on the web with SVG `feDisplacementMap` + `backdrop-filter` — **but only in Chromium.** Safari doesn't support it, so it won't work on iPhone. Don't attempt it.

Good news: most of what sells Liquid Glass is **rim light + blur + saturate + layer hierarchy + motion** — all present in the CSS above.

---

## 4. Layout measurements (from Apple Figma)

| Measure | Value |
|---|---|
| Status bar height | **62** |
| Home indicator | **144 × 5** |
| Sheet grabber | **58 × 4** |
| Minimum touch target | **44 × 44** |
| Content side margin (iPhone) | **16–20** |
| List row — single line | **44** |
| List row — with subtitle | **58–60** |
| Inset grouped side inset | **16–20** |
| Inset grouped corner radius (iOS 26+) | **16–18** |
| Separator left inset | 16 (no icon) / icon width + gap |

### 4.1 Spacing — 4pt base

| Token | px | Usage |
|---|---|---|
| 1 | 4 | Icon-to-text gap |
| 2 | 8 | Tight inner padding |
| 3 | 12 | List row vertical |
| **4** | **16** | **Default edge margin** |
| 5 | 20 | Card inner padding |
| 6 | 24 | Between sections |
| 8 | 32 | Major section break |

### 4.2 Radius

| Token | px | Where |
|---|---|---|
| sm | 8 | Badges, tags |
| md | 12 | Buttons, inputs |
| **lg** | **18** | **Cards / inset grouped sections** (grew in iOS 26+) |
| xl | 28 | Sheet top corners |
| — | **14** | **Alert** — iOS's own alert radius; deliberately not `md` (12) or `lg` (18), because an alert is not a card |
| full | 9999 | **Tab bar capsule**, segmented control, avatars |

**Concentric radius rule** (WWDC25 #356): for nested corners, `inner_radius = outer_radius − padding`. Apply it for cards inside cards, or the corners look "off".

---

## 5. Tab bar — a floating capsule since iOS 26/27

**The tab bar is no longer an edge-to-edge bar; it floats above the content as a capsule.** A separate, detached round button (search/action) sits to its right.

HIG verbatim:
> **Position:** *"Floats above content at bottom of screen"*
> **Background:** *"Liquid Glass material allowing content to peek through"*
> **Minimize Behavior:** *"Can minimize tab bar… when scrolling down."*

```css
.tabbar{
  position: fixed; z-index: 100;
  left: 21px; right: 21px;
  bottom: calc(21px + env(safe-area-inset-bottom));
  height: 56px;
  border-radius: 28px;               /* capsule = height / 2 */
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

### 5.1 HIG "don'ts" — tab bar

- ❌ *"Don't use tab bars for actions"* — actions go in a toolbar
- ❌ *"Don't hide the tab bar"* (except modals)
- ❌ *"Don't create overflow tabs"* — no "More" tab
- ❌ *"Don't disable or hide tab bar buttons"* — if there's no content, **explain why**, don't disable the button
- Labels are **required**; prefer single words
- **5 or fewer** tabs

**Do NOT implement minimize-on-scroll here.** The HIG allows it, but losing navigation while scanning financial tables is costly. The capsule stays fixed.

### 5.2 Our tab bar

**4 tabs + a detached action button:** Overview · Portfolio · Budget · Settings, with a detached round **+** (add transaction) on the right.

This satisfies the HIG's "don't use tab bars for actions" rule and follows the detached-button pattern in Apple's own example.

| Part | Value |
|---|---|
| Capsule | **62** tall, `border-radius: 999px`, panel `rgba(255,255,255,.7)` |
| Capsule border / shadow | 1px `--separator` · `0 8px 15px rgb(0 0 0 / .12)` |
| Glass blur | **14** (`Glass/chrome`), not the 24 used elsewhere |
| Tab | 54 tall, padding 6 top / 7 bottom / 8 sides |
| Icon | **28** |
| Label | **10 / 12**, weight **590** |
| Selection pill | 54 tall, `border-radius: 999px`, fill **12% blue** |
| Screen inset | **25** left/right/bottom |
| Gap capsule ↔ button | **8** |
| Action button | **62 × 62** solid `--blue-aksiyon` circle, white 28 icon, `0 8px 15px rgb(0 0 0 / .16)` |

The selected tab sits on a tinted capsule that slides between tabs, so position is a second
selection signal alongside colour. Labels come from `src/config/site.ts`.

---

## 6. Lists and cards

### 6.1 Section headers use title case

Apple's `adopting-liquid-glass` document, verbatim:
> *"Adopt **title-style capitalization** for section headers (**no ALL CAPS**). Use FormStyle/grouped for forms. **Larger row height and padding. Increased corner radius for sections.**"*

```css
.section-header{
  font-size: var(--text-subhead);   /* 15 */
  font-weight: 590;
  color: var(--label);              /* title case, not uppercase */
  /* text-transform: uppercase; ← DO NOT USE */
  margin: 24px 4px 8px;
}
```

### 6.2 Inset grouped — the modern default on iOS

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

| Style | When |
|---|---|
| **Inset grouped** | Default. Account lists, settings, budget categories |
| **Plain** | Homogeneous flowing lists — transaction history, search results |
| **Grouped** | Sections that need header/footer explanations |

---

## 7. Presenting financial data

The HIG has no "financial UI" section — but the Charts and Entering Data sections carry directly applicable rules.

### 7.1 Rules

| HIG rule (verbatim) | Our translation |
|---|---|
| *"The data itself should be most prominent; descriptions and axes provide context without competing with data."* | The big number dominates; labels and dates are secondary |
| *"For bar charts: zero lower bound lets people visually compare relative heights. For other charts: a zero lower bound may obscure meaningful differences"* | **Bar charts start at 0, line charts don't** — never force the net-worth line to 0 |
| *"Avoid relying solely on color to differentiate… Health uses red/black colors AND two different point shapes"* | **▲/▼ + sign are mandatory**; green/red alone is not enough |
| *"Let people interact… but don't require interaction to reveal critical information"* | The headline number is always visible; scrubbing only reveals detail |
| *"If you simply need to provide data… consider offering the data in a list or table that people can scroll, search, and sort."* | **Transaction history is a table, not a chart** |
| *"For numeric data, use a number formatter…"* | `Intl.NumberFormat` is mandatory |

### 7.2 Big number + delta pattern

```html
<div class="metric">
  <p class="metric__label">Net Worth</p>
  <p class="metric__value num">2,847,300<span class="metric__frac">.00 ₺</span></p>
  <p class="metric__delta metric__delta--up">
    <span aria-hidden="true">▲</span>
    <span class="num">+312,400 ₺</span>
    <span class="num">(+12.3%)</span>
    <span class="sr-only">increase</span>
  </p>
</div>
```

```css
.metric__label{ font-size:var(--text-subhead); color:var(--label-2) }
.metric__value{
  font-size:var(--text-large-title); font-weight:700;
  line-height:1.206; letter-spacing:0.0118em;   /* Large Title +0.4pt */
}
.metric__frac{ font-size:.6em; color:var(--label-2) }  /* cents recede */
.metric__delta{ font-size:var(--text-callout); font-weight:590 }
.metric__delta--up{ color:var(--green) } .metric__delta--down{ color:var(--red) }
```

`#34C759` on white measures 2.22:1 and fails WCAG AA, so changes use `--green-metin` and
`--red-metin` from the action family (§1.4b). The arrow, the sign and the screen reader text are
still required, because colour must not be the only signal (WCAG 1.4.1).

(In the app itself, user-facing copy and number formatting are Turkish `tr-TR`; the English strings above are documentation examples.)

---

## 8. Motion

| Effect | How | Bundle |
|---|---|---|
| Page/tab transitions | View Transitions API | 0 KB |
| List add/remove | AutoAnimate | ~2 KB |
| Sheet spring, number counter | Motion — only if needed | ~32 KB |

Tokens: `--sure-hizli` 150ms (hover, colour) · `--sure-normal` 250ms (sliding
indicators, bar collapse) · `--sure-sheet` 400ms · `--ease-ios`
`cubic-bezier(0.32, 0.72, 0, 1)`.

`@media (prefers-reduced-motion: reduce)` zeroes every duration globally in
`globals.css`, including the sheet animation.

Animate **only compositor-friendly properties** — `transform` and `opacity`.
No width/height/margin animation anywhere in the system.

### 8.1 Hover — three rules, all contrast-derived

Tailwind v4 already wraps `hover:` in `@media (hover: hover)`, so touch devices
never get a stuck hover state; no extra guard is needed.

1. **Filled buttons** darken in light mode (`--blue-aksiyon-hover`, 6.73:1).
   In dark mode the fill **does not change**: every lighter candidate drops the
   white label below AA (best was 4.46:1), and darkening pushes the button's own
   boundary against the card under 3:1. Dark mode gets its feedback from motion.
2. **Tinted-destructive** (`yikici-renkli`) never changes background, because lightening it drops
   `--red-metin` below AA. The secondary variant (`renkli`) is neutral gray and can darken.
3. **List rows, sidebar items** take the neutral `--hover-yuzey` layer.
   In dark mode that layer **darkens rather than lightens**: lightening
   measured 3.71:1 for accent text on the hovered row, darkening measured 5.06:1.

Shared motion language: `hover` lifts by 1px with a soft shadow, `active`
scales to 0.97. Both are `transform`, so neither touches layout.

Hover is applied **only to genuinely interactive elements**. A static balance row
that highlights under the cursor is a false affordance — `ListeSatir` opts in via
`href` or `tiklanabilir`.

---

## 9. Icons

**Uicons by Flaticon, Solid** (`fi-sr-*`). To add an icon, add a line to
`src/components/ikon/kullanilan.json`, place its SVG in `src/components/ikon/kaynak/` and run
`npm run ikon:uret`. The script extracts the path data into `yollar.ts` and can be run repeatedly.

**The webfont is deliberately unused.** The set ships `.woff2` (~502 KB),
`.woff` and `.eot`, but a font loads all 5,059 glyphs to render the ~21 we
use — against a ~130 KB gzip budget. Embedding only the listed paths costs
**4.7 KB gzip** and adds no network request.

**Two things measured on this set, worth knowing:**

- **Canvas size is not uniform** — 4,985 icons use `0 0 24 24`, ~74 use a
  512-based box, and 23 of those carry decimals (`511.991`). Each icon stores
  its own `kutu`; `viewBox` scaling makes them render identically at the same
  pixel size.
- **Glyphs fill their canvas edge to edge** — measured 99.6–100.1% across all
  21 in use. That is why the tab bar draws an 18px glyph inside a 28px slot rather than a 28px glyph.

```tsx
import { Ikon } from "@/components/ikon";
<Ikon ad="home" boy={28} />              // tab bar
<Ikon ad="angle-right" boy={14} />       // list chevron
<Ikon ad="trash" boy={18} etiket="Sil" />  // icon-only button: give a label
```

`fill="currentColor"` — the icon always inherits its colour from the surrounding
text, so it follows whatever token that context uses (`--label`, `--blue-metin`,
`--red-metin` …) with no colour prop.

**Sizes:** tab bar 28 · sidebar and list 20 · inside a button 18 · chevron 14.

### 9.1 Notes

- Only the solid style is used. Selection is shown with colour and position.
- Uicons requires attribution: "Uicons by Flaticon".

---

## 10. Components (`src/components/ui/`)

File names are in Turkish; this table maps them to their purpose.

| Component | File | Notes |
|---|---|---|
| Notification banner | `bildirim.tsx` + `layout/bildirimler.tsx` | success/error/warning/info · auto-dismiss, pauses on hover — see §13 |
| Button | `buton.tsx` | `dolgulu` / `renkli` / `yikici` / `yikici-renkli` · sm/md/lg. **Secondary is neutral gray, not a pale blue tint**: side by side — "Sat" vs "Düzenle", "Vazgeç" vs "Kaydı sil" — two blues competed and neither read as primary. Accent colour belongs to *one* action. `sm` is visually 32 but 44 to the finger via `::after` (vertical ±6 only — widening sideways would steal the neighbour's tap) |
| Card | `kart.tsx` | radius 18, content layer (no glass) |
| ListRow | `liste.tsx` | `ListeGrup` + `ListeSatir`, 44→42 |
| Input | `girdi.tsx` | filled field, min 16px font (below that iOS auto-zooms) |
| Toggle | `anahtar.tsx` | iOS 27 capsule geometry, track 64×28 |
| Theme toggle | `tema-anahtari.tsx` | icon-only · track 44×26 (fits the 48px collapsed rail) · visual state driven by CSS, not React |
| SegmentedControl | `segmentli-kontrol.tsx` | capsule, native radio semantics |
| Badge | `rozet.tsx` | neutral/positive/negative/warning |
| StatTile | `metrik.tsx` | §7.2 pattern, ▲/▼ + sr-only via `delta()` |
| ProgressBar | `ilerleme.tsx` | warning ≥80%, overrun >100%, pace line |
| EmptyState | `bos-durum.tsx` | calm tone |
| **SortableList** | `siralanabilir-liste.tsx` | drag + ▲▼ + arrow keys. HIG *"Offer alternative ways to accomplish drag-and-drop actions"* and WCAG 2.2 SC 2.5.7 both require a non-drag path; keyboard alone does **not** satisfy 2.5.7. Pointer Events, no library (0 KB) |
| Input (password) | `sifre-girdi.tsx` | show/hide toggle, shares `GIRDI_SINIF` with `girdi.tsx` |
| **SearchField** | `arama-girdi.tsx` | **Capsule**, not the 12px radius of `girdi.tsx` — the shape itself declares "find" vs "type". Leading magnifier · trailing clear button (44×44 target, 17px glyph) · h-44 · 17px text. Loading = magnifier **pulses**; a spinning `refresh` glyph would read as a refresh button and this flow has none. `type="search"` for the iOS "search" key, with WebKit's own cancel button suppressed so there aren't two. Clearing preserves input focus (`onMouseDown` prevented). Two-stage Escape at the call site: first closes the list, second clears the text (Safari behaviour) |
| **NavBar** | `../layout/ust-bar.tsx` | large title ↔ inline collapse, scroll edge effect |
| **Sheet** | `sheet.tsx` | native `<dialog>`, grabber 58×4, radius 28 → desktop modal |
| **Alert** | `uyari.tsx` | native `<dialog>` + `role="alertdialog"`. **A sheet hosts a task, an alert asks a question** — HIG reserves alerts for destructive confirmation. No ✕ and no drag-to-dismiss: the only exits are the buttons (Esc and the scrim stay, since both land on *cancel*). Cancel is first in the DOM and semibold, so focus and Enter both fall on the safe side; the destructive action is red and **unfilled** — a fill would make it inviting. Title carries the question *with the numbers* ("3 hesap ve 4 bakiye kaydı silinsin mi?"); "Are you sure?" is banned because a confirmation that names no consequence trains reflex, not thought |
| **ChartCard** | `../grafik/grafik-kart.tsx` | `price_date` freshness badge, fixed min-height |
| **Donut** | `../grafik/donut.tsx` | asset split · pure SVG (0 KB) · 5 slices + "Diğer" · gaps, not strokes |
| **AreaChart** | `../grafik/alan-grafik.tsx` | net-worth trend · Recharts · Y axis does **not** start at 0 |
| **StackedBar** | `../grafik/yigin-bar.tsx` | FX/inflation split · Recharts `stackOffset="sign"` · zero line is the meaning |
| **BarList** | `../grafik/bar-liste.tsx` | category split · pure SVG/CSS · scales to the largest slice, not the total |
| **Sparkline** | `../grafik/sparkline.tsx` | row trend · pure SVG · decorative unless `etiket` is given |
| **Series layer** | `../grafik/seri.ts`, `ipucu.tsx` | `--seri-*` palette, "Diğer" grouping, shared tooltip |
| TabBar | `../layout/tab-bar.tsx` | Mobile and desktop navigation |
| Sidebar | `../layout/sidebar.tsx` | Mobile and desktop navigation |

**Implementation notes:**

- **NavBar collapse uses `IntersectionObserver`, not a scroll handler.** A scroll
  listener fires on every frame and janks; the observer only wakes at the
  threshold. Glass and the scroll edge effect appear **only** while collapsed —
  that is the HIG rule (the effect exists because content slid under the bar).
  While the large title is visible, the bar's copy of the title is a `<span>`
  with `aria-hidden`, so screen readers don't announce the title twice.
- **Sheet is a native `<dialog>` with `showModal()`.** Focus trapping, Esc, and
  background inertness come from the browser; hand-rolled focus traps miss at
  least one of those. Backdrop dismissal is bound with a native `click`
  listener rather than a JSX `onClick`, because `<dialog>`'s backdrop is not a
  separate node — the click lands on the dialog itself.
- **ChartCard reserves its chart area with `min-height`.** Charts mount after
  data arrives; without the reservation the page shifts (CLS).

---

## 11. Sign-in screen

Lives **outside** the app shell: no navigation, no tab bar, no sidebar.
Don't show navigation to someone who isn't signed in.

| Rule | Value | Why |
|---|---|---|
| Fields | **username** + password. That's it | E-mail is never collected — the client generates a synthetic address |
| Input font | **min 16px** | Below that, iOS auto-zooms |
| Touch target | min 44×44 | HIG |
| `autocomplete` | `username` · `current-password` | Password managers expect these |
| Error display | Single line **above** the form, `--red` | Don't put separate errors under each field — it reveals which one was wrong |
| Button state | `disabled` when empty, spinner while submitting | Double-submit guard |
| Autofocus | Username field on desktop | Not on mobile — the keyboard covers the screen |

There is no sign-up, password reset, social sign-in or "remember me".

---

## 12. Browser support and contrast

### 12.1 Browser support of the CSS features used

| Feature | Needed by | Support |
|---|---|---|
| `light-dark()` | every color token | Chrome 123+, Safari 17.5+, Firefox 120+ (Baseline 2024) |
| `color-mix()` | tinted buttons, badges | Chrome 111+, Safari 16.2+, Firefox 113+ |
| `backdrop-filter` (+ `-webkit-`) | Liquid Glass | all modern browsers; `-webkit-` prefix kept for older Safari |
| `:has()` (`has-[:focus-visible]`) | segmented focus ring | Chrome 105+, Safari 15.4+, Firefox 121+ |
| `font-variant-numeric` | tabular figures | universal |
| `env(safe-area-inset-*)` | floating tab bar | iOS Safari (target device) |
| variable `font-weight: 590` | emphasized text | SF Pro (system) and Inter are variable fonts |
| `<dialog>` + `showModal()` | Sheet | Chrome 37+, Safari 15.4+, Firefox 98+ |
| `@starting-style` + `transition-behavior: allow-discrete` | Alert enter/exit | Chrome 117+, Safari 17.4+, Firefox 129+. **Load-bearing for the exit only**: `close()` applies `display:none` in the same frame, so without the discrete `display`/`overlay` transitions the closing animation never plays. Degrades to an instant close |
| `IntersectionObserver` | NavBar collapse | universal in modern browsers |
| `svh` units | Sheet heights | Chrome 108+, Safari 15.4+, Firefox 101+ |

No feature below Baseline 2024 is load-bearing; the only progressive
enhancement is glass blur (degrades to a translucent solid).

### 12.2 Contrast audit

All text and background pairs used by the components, measured with alpha values composited
against their real background.

| Pair | Light | Dark |
|---|---|---|
| `--label-2` on card | 5.16:1 | 5.95:1 |
| `--label-3` on card (3:1 UI threshold) | 3.62:1 | 4.55:1 |
| `--blue-metin` on card | 5.80:1 | 4.66:1 |
| `--blue-metin` on grouped background | 5.20:1 | — |
| white on `--blue-aksiyon` | 5.22:1 | 4.81:1 |
| white on `--red-aksiyon` | 4.77:1 | 4.77:1 |
| `--green-metin` on its 15% tint (badge) | 4.78:1 | 8.42:1 |
| `--red-metin` on its 15% tint | 4.92:1 | 4.99:1 |
| `--orange-metin` on its 15% tint | 5.20:1 | 8.28:1 |
| `--blue-metin` on 15% blue tint (tinted button) | 4.84:1 | — |
| `--red` error outline (3:1 UI threshold) | 3.55:1 | — |

---

## 13. Notification banner (`Bildirim`)

Transient confirmation of a completed action. Drops in from the top-right,
holds for a few seconds, dismisses itself.

**Source design:** Apple *iOS and iPadOS 27* kit → `Notifications ›
Notification - Collapsed › Stack=1` (node `0:11292`).
**HIG:** <https://developer.apple.com/design/human-interface-guidelines/notifications>

### 13.1 Anatomy — Figma vs. ours

| Property | Figma | Ours | Why |
|---|---|---|---|
| Padding | 14 | 14 | as-is |
| Gap | 10 | 10 | as-is |
| Min height | 64 | 64 | as-is |
| Radius | 24 | **24** | as-is. Our card is 70px tall, taller than Apple's 64, so the same radius carries more weight here |
| Icon slot | 38.333 app icon | **38, radius 10** | rounded to an integer; 10/38 ≈ Apple's 0.22×side icon-corner ratio |
| Title | SF Pro Semibold 15 / −0.23pt | `text-subhead` + `font-[590]` | our token *is* 15px / −0.23pt |
| Body | SF Pro Regular 15 | `text-subhead` | same token, `--label-2` |
| Time (`9:41 AM`) | present | **removed** | a system banner reports when it arrived; an in-app confirmation is always "just now" |
| App icon | present | **replaced** with a tone glyph | HIG: *"Avoid including your app name or icon"* — we are already inside the app |
| Surface | Clear Glass | `glass` utility | measured live: `blur(24px) saturate(1.8)` |

Measured in the browser on the running app: padding 14px, gap 10px, radius
24px, card 360×70, slot 38×38 / radius 10px, title `590 15px/20px`.

### 13.2 HIG verification

> **"Your app's notifications don't appear when your app is in the front."**
> Foreground information must be *"discoverable but not distracting or
> invasive."*

This is exactly the gap the component fills. It looks like Apple's banner, but
it is **not** a system notification — the source is the action the user just
performed.

> **"Use an alert — not a notification — to display an error message."**

Enforced in code. Blocking form errors (invalid quantity, empty price) stay
**inline**, next to the field, so they are still visible while being fixed
(`yatirim-ekle-sheet.tsx`, `lot-eylem-sheet.tsx`). The `hata` tone is only for
*the action could not be completed* — a result the system reports, not an input
the user must correct.

> **"Avoid sending multiple notifications for the same thing."**

Max three on screen; a fourth drops the oldest.

### 13.3 Tone, timing, accessibility

| Tone | Glyph | Duration | Role |
|---|---|---|---|
| `basari` | `check` | 4 s | `status` / `aria-live="polite"` |
| `bilgi` | `info` | 4 s | `status` / polite |
| `uyari` | `triangle-warning` | 7 s | `status` / polite |
| `hata` | `circle-xmark` | 7 s | `alert` / `aria-live="assertive"` |

Timing is per tone because urgency is not uniform: an unread "added" costs
nothing, an unread "could not delete" makes the user think the job finished.

- **WCAG 2.2.1 (Timing Adjustable)** — the countdown **pauses on hover and on
  focus-within**. Implemented in CSS (`.bildirim-yigin:hover`), not React
  state, so there is no re-render per pointer move.
- **WCAG 1.4.1 (Use of Color)** — the title states the outcome; colour and
  glyph only reinforce it. A visually hidden prefix (`Başarılı:` / `Hata:`)
  precedes the title for screen readers.
- **WCAG 1.4.11 (Non-text Contrast)** — the slot uses the same rule as `Rozet`:
  15% tint of the raw system colour + the action-family text colour. A white
  glyph on raw `--green` measures **2.28:1**; tint + `-metin` gives **5.40:1**
  (light) / **4.99:1** (dark).
- **Keyboard** — Esc clears the stack. The card is deliberately *not* focusable:
  putting a live region in the tab order would drop a screen-reader user at an
  unexpected stop after every confirmation, and Apple's banner is not tabbable
  either.
- **Reduced motion** — the slide is dropped, but the **duration is preserved**.
  `bildirim-omur` is a *timer*, not a movement; the global reset in
  `globals.css` would otherwise close the banner in the frame it was born. This is the only exception to the reduced-motion reset.

### 13.4 Why a CSS animation instead of `setTimeout`

The lifetime is a zero-effect CSS animation whose `animationend` closes the
card. A timer cannot be paused: `clearTimeout` loses the remaining time and
restarting it means hand-counting the elapsed portion.
`animation-play-state: paused` stops exactly where it is and resumes — the
browser is already counting, so a second counter earns nothing.

### 13.5 Placement

Desktop: top-right, `fixed`, 360px wide. Mobile (< `sm`): full width minus the
16px page margin, still top — a 360px card pinned right overflows a 320px
screen, and iOS's own banner also comes down from the top.

**It starts below the header, not at the top of the screen.** Coming from the
very top it landed on the "Ekle" button. A fixed offset is not enough: the bar
is ~92px on one line and ~130px once a back button pushes it to two. `UstBar`
publishes its measured height as `--ust-bar-yuksekligi` on the root element and
the stack sits at `calc(var(--ust-bar-yuksekligi, 92px) + 0.5rem)`. Measured:
1239px wide → bar bottom 92, card top 100; 320px wide → bar bottom 130, card
top 138, card 288px with 16px margins, no overflow.

### 13.6 The animation must run on the glass element itself

The entrance animation must not be on a wrapper around the card, or the glass effect stops working.

An element with a `transform` becomes a *backdrop root*: from that point on a
descendant's `backdrop-filter` samples the ancestor's own (empty) content
instead of the page. Even an identity `translate3d(0,0,0)` triggers it, and
`animation-fill-mode: both` keeps the final frame applied.

Merging the two — animation and `glass` on the same element — fixes it: an
element's own transform does not make it a backdrop root *for itself*.

The stack container is **always mounted** with `pointer-events: none`; only the
card takes pointer events. Rendering it conditionally would create the
`aria-live` region at the moment of the announcement, which screen readers skip.
