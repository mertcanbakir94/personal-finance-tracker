# Ajan talimatları — finance.mertcanbakir.com

Cursor / Claude Code bu dosyayı her oturumda okur. Kurallar bağlayıcıdır.

## Proje

Tek kullanıcılık kişisel finans + portföy takip uygulaması. Türkiye'ye özgü:
çoklu para birimi, fiziksel altın, kredi kartı taksiti, enflasyon düzeltmesi.
Bütçe **$0/ay**. Ücretli servis önerme.

Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 ·
Supabase (Postgres + Auth) · Vercel Hobby · GitHub Actions (cron).

## Komutlar

```bash
npm run dev          # geliştirme
npm run typecheck    # tsc --noEmit — commit öncesi ZORUNLU
npm run lint:fix     # biome
npm run db:types     # şema değişince database.types.ts yenile
```

## 🔴 Katı kurallar — bunları ihlal etme

1. **Para = `bigint` kuruş.** `123456n` = 1.234,56 ₺. Asla `number`, asla `float`,
   asla `numeric` para için. `src/lib/para.ts` dışında aritmetik yapma.
   Gösterirken `src/lib/bicimle.ts` kullan.

2. **Sayı gösteren her yere `num` class'ı.** `font-variant-numeric: tabular-nums`.
   Proportional rakamda canlı güncellenen sayı titrer. İstisna: normal gövde metni.

3. **Kur ve gram altın fiyatı işlem anında DONDURULUR.** Sonradan yeniden hesaplama —
   geçmiş raporlar her gün değişir. Kur yoksa **1:1 varsayma**, hata ver.

4. **Fiyatlar `price_date` taşır.** Değerleme `fiyat_as_of()` / `kur_as_of()` ile
   "as-of" sorgusu yapılır. Hafta sonu, tatil, kaçırılan cron — hepsi bu desenle çözülür.

5. **Veri çekme Server Component'te, grafik `"use client"`'ta.**
   Grafiğe hesaplanmış veri prop'la geç; ham işlem listesi gönderme.

6. **Her tabloda RLS.** Yeni tablo eklerken policy'siz bırakma.

7. **Double-entry içeride, UI'da ASLA gösterilmez.** Kullanıcı "Migros'ta 450 ₺
   harcadım" der; sistem arkada iki satır yazar.

8. **`06-veri/` ve gerçek finansal veri commit edilmez.**

## Tasarım

Tek kaynak: `../02-tasarim/tokenlar/tasarim-sistemi.md`. Değerler Apple'ın
resmî iOS 27 Figma UI Kit'inden okundu.

- Renk/spacing/radius/tipografi → `src/styles/tokens.css`. **Hard-coded hex yazma.**
- System Blue **`#0088FF`** (`#007AFF` DEĞİL — iOS 26'da değişti)
- Emphasized font weight **`590`** (`600` değil)
- Large Title tracking **`+0.0118em`** (pozitif!)
- Kart radius **18px**, sheet/tab bar **28px**
- Section header'lar **BÜYÜK HARF DEĞİL** (iOS 26'da ALL CAPS kaldırıldı)
- Grouped inversiyonu: light'ta arka plan gri kart beyaz, dark'ta tersi
- İkon: **Phosphor**, tab bar'da 26px, seçili `weight="fill"`
- Liquid Glass **sadece navigasyon/kontrol katmanında**, içerik alanında asla

### HIG kuralları — koda yansır

- Dokunma hedefi **min 44×44px**
- Input'lar **min 16px font** (yoksa iOS otomatik zoom yapar)
- Delta'da **renge güvenme** — `▲`/`▼` + işaret + `sr-only` metin (`bicimle.ts › delta()`)
- **Line chart 0'dan başlamaz, bar chart başlar**
- Tab bar aksiyon için kullanılmaz — aksiyon ayrık butonda
- `prefers-reduced-motion` her animasyonda kontrol edilir

## Dil

Kod içi tanımlayıcılar ve dosya adları **Türkçe** (`hesaplar`, `bicimle.ts`).
React/Next API'leri İngilizce kalır (`layout.tsx`, `useState`).
Kullanıcıya görünen metinler Türkçe; ton **sakin ve nötr** — kullanıcı zaten kaygılı.
Ne kutlama ne suçlama. Mikro-copy kuralları: `../03-urun/gereksinimler/feature-listesi.md` §7.

## Kapsam

`../03-urun/gereksinimler/feature-listesi.md` tek kaynak.
**Kurumsal feature önerme:** ortak defter, muhasebeci erişimi, fatura kesme,
vergi raporlama, onay akışı, audit raporu, tag sistemi, fiş OCR — hepsi kesildi.

## Şüphe duyduğunda

`../00-yonetim/karar-gunlugu.md`'ye bak — karar zaten verilmiş olabilir.
Yeni bir mimari karar verirsen oraya tek satır ekle.

## Yapma

- ❌ Yeni bağımlılık eklerken sorma-eklemek. Bundle bütçesi ~130 KB gzip.
- ❌ `@tremor/react` (npm paketi donmuş), `vaul` (bakımsız — shadcn drawer Base UI),
  `echarts`, `chart.js`, `visx`, AG Grid, Temporal API (Safari desteklemiyor)
- ❌ Vercel Cron (Hobby'de ±59 dk hassasiyet — 19:30 kapanışı için kullanılamaz)
- ❌ SF Pro font dosyası veya SF Symbols SVG'si paketleme
- ❌ `any`. `unknown` + daraltma kullan.
