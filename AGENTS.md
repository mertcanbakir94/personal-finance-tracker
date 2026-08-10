# Ajan talimatları — finance.mertcanbakir.com

Cursor / Claude Code bu dosyayı her oturumda okur. Kurallar bağlayıcıdır.

## Proje

Kişisel finans + portföy takip uygulaması. Türkiye'ye özgü: çoklu para birimi,
fiziksel altın, kredi kartı taksiti, enflasyon düzeltmesi.
Bütçe **$0/ay**. Ücretli servis önerme.

**Erişim modeli:** 1 admin + N alt kullanıcı. Giriş **kullanıcı adı + şifre** ile.
Kayıt ol ve şifremi unuttum **yok** — hesabı yalnızca admin açar.
Kullanıcılar birbirinin finansal verisini **görmez**.
Tam akış: `../03-urun/akislar/giris-ve-kullanici-yonetimi.md`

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

9. **Yetki kararı `profiller` tablosundan okunur, JWT claim'inden DEĞİL.**
   Admin kontrolü `rol_admin_mi()` ile; bu fonksiyon **`SECURITY DEFINER` +
   `set search_path`** olmak zorunda — yoksa RLS politikası kendi tablosunu
   okurken sonsuz özyinelemeye girer. Her sorguda `user_id` süz; "nasıl olsa
   RLS var" deyip atlama, RLS son savunma katmanı.

10. **`SUPABASE_SERVICE_ROLE_KEY` yalnızca `features/kullanicilar/actions.ts`'te.**
    Başka hiçbir dosyadan okunmaz, `NEXT_PUBLIC_` ile başlamaz, Client
    Component'ten import edilmez. Her Server Action ilk satırında admin kontrolü
    yapar. Bu anahtar RLS'i tamamen bypass eder.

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

| Konu | Nereye bak |
|---|---|
| **Rota açacaksan** — yol adı, koruma seviyesi, sayfa mı sheet mi, URL parametresi | `../03-urun/akislar/site-haritasi.md` |
| Kullanıcı ne yapıyor, hangi sırayla, kaç saniyede | `../03-urun/akislar/kullanici-akislari.md` |
| **"Ekle" akışları** — beş sheet'in adım adım kurgusu, kademeli wizard kuralları, mikro-copy | `../03-urun/akislar/ekle-akislari.md` |
| Giriş, roller, RLS, admin paneli | `../03-urun/akislar/giris-ve-kullanici-yonetimi.md` |

⚠️ **Kafana göre rota açma.** Site haritasında olmayan bir yol gerekiyorsa önce
oraya yaz, sonra kodla. Rota derinliği **en fazla 2 seviye**.

**Kurumsal feature önerme:** ortak defter, muhasebeci erişimi, fatura kesme,
vergi raporlama, onay akışı, audit raporu, tag sistemi, fiş OCR — hepsi kesildi.

⚠️ Çok kullanıcı var ama **ortak defter yok.** Kullanıcılar birbirinden yalıtık —
paylaşım, davet, aile hesabı, admin'in alt kullanıcı verisini görmesi: hiçbiri yok.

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
- ❌ `/kayit`, `/sifremi-unuttum`, `/sifre-sifirla`, `/dogrula` rotası açma.
  `signUp()`, `resetPasswordForEmail()`, `signInWithOtp()`, `signInWithOAuth()` çağırma
- ❌ Giriş formunda e-posta alanı gösterme. Kullanıcı yalnızca **kullanıcı adı** yazar;
  sentetik adresi istemci ekler
- ❌ Hatalı girişte "böyle bir kullanıcı yok" deme — kullanıcı adı sayımına açık kapı.
  Tek mesaj: *"Kullanıcı adı veya şifre hatalı"*

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
