# Kurulum — Faz 0

İskelet hazır. Aşağıdakiler **senin hesaplarında** yapılacak; ben yapamam.
Sırayla git, her adımın çıkış kriteri var. Toplam ~1 saat.

---

## 1. Bağımlılıkları kur (5 dk)

```bash
cd "04-kod"
npm install
```

⚠️ İlk kurulumda birkaç paketin sürümü uyuşmazsa `npm install --legacy-peer-deps`
deneme — önce hatayı oku, sürümü `package.json`'da düzelt. Sürümler Ağustos 2026
itibarıyla doğrulandı ama npm hızlı hareket ediyor.

**Çıkış:** `npm run dev` çalışıyor, `localhost:3000` açılıyor.

---

## 2. Supabase projesi (10 dk)

1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
   - Ad: `finance-mertcanbakir`
   - **Region: Frankfurt (eu-central-1)** — Türkiye'ye en yakın
   - Veritabanı şifresini bir şifre yöneticisine kaydet
2. Proje açılınca **Settings → API**:
   - `Project URL` → `.env.local`'de `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → **`.env.local`'e KOYMA.** Sadece GitHub secret'ına (adım 5)
3. Migration'ları uygula — **SQL Editor**'de sırayla çalıştır:
   - `supabase/migrations/20260806090000_v0_sema.sql`
   - `supabase/migrations/20260806090100_rls.sql`
4. Tipleri üret:
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>    # dashboard URL'inde
   npm run db:types
   ```

**Çıkış:** Table Editor'de 10 tablo görünüyor, hepsinde RLS rozeti var.
`src/types/database.types.ts` gerçek tiplerle doldu.

> ⚠️ **Supabase Free 7 gün hareketsizlikte projeyi duraklatıyor.** Günde 3 cron
> yazması bunu zaten önleyecek — ama cron kurulana kadar (adım 5) haftada bir
> dashboard'a gir.

---

## 3. GitHub repo (10 dk)

```bash
cd "04-kod"
git init -b main
git add .
git commit -m "Faz 0: proje iskeleti, tasarım tokenları, V0 şeması"
```

1. [github.com/new](https://github.com/new) → repo adı `finance`, **Private** ✅
   - README/gitignore/license **ekleme** (zaten var)
2. **⚠️ Repo kişisel hesabında olmalı, organizasyonda değil.**
   Vercel Hobby planı organizasyon repolarına bağlanamıyor.
```bash
git remote add origin git@github.com:<kullanici>/finance.git
git push -u origin main
```

**Çıkış:** GitHub'da kod görünüyor. `.env.local` **görünmüyor** (kontrol et).

---

## 4. Vercel (15 dk)

1. [vercel.com/new](https://vercel.com/new) → GitHub'dan `finance` repo'sunu import et
   - Framework: **Next.js** (otomatik algılar)
   - Root Directory: **boş bırak** (repo kökü zaten `04-kod`)
2. **Environment Variables** — Production + Preview + Development üçüne de ekle:
   | Ad | Değer |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public key |
   - ⚠️ `SUPABASE_SERVICE_ROLE_KEY` **Vercel'e KOYMA** — orada işi yok
3. **Deploy** → build geçmeli

**Çıkış:** `finance-xxx.vercel.app` açılıyor, "Özet" başlığı görünüyor.

---

## 5. Custom domain (10 dk + DNS yayılımı)

1. Vercel projesi → **Settings → Domains** → `finance.mertcanbakir.com` ekle
2. Vercel sana **projeye özel bir CNAME hedefi** verecek —
   `d1d4fc829fe7bc7c.vercel-dns-017.com` formatında.
   ⚠️ Eski dokümanlardaki `cname.vercel-dns.com` **artık geçerli değil.**
   Ekranda ne yazıyorsa onu kullan.
3. DNS sağlayıcında:
   | Tip | Ad | Değer |
   |---|---|---|
   | CNAME | `finance` | *(Vercel'in verdiği değer)* |
4. SSL otomatik çıkar — genelde dakikalar.

**Öneri:** DNS'i Cloudflare'a taşı (ücretsiz). Daha hızlı yayılım, daha temiz panel.
Cloudflare kullanıyorsan CNAME kaydını **DNS only** (turuncu bulut KAPALI) yap —
proxy açıksa Vercel'in SSL doğrulaması takılır.

**Çıkış:** `https://finance.mertcanbakir.com` açılıyor, yeşil kilit var.

---

## 6. GitHub Actions secrets (5 dk)

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Nereden |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → **service_role** |
| `SUPABASE_DB_URL` | Supabase → Settings → Database → Connection string (URI) |
| `EVDS_API_KEY` | [evds3.tcmb.gov.tr](https://evds3.tcmb.gov.tr) → ücretsiz kayıt → profil → API anahtarı |

⚠️ EVDS anahtarı **HTTP header** olarak gönderilir (`{ key: ... }`),
URL parametresi olarak değil. Nisan 2024'te değişti; internetteki eski
örneklerin çoğu bu yüzden çalışmıyor.

Sonra **elle bir kez çalıştır:**
Actions → "Fiyat çek" → Run workflow → `piyasa`

**Çıkış:** Job yeşil. Supabase'de `kurlar` tablosunda USD/EUR/GBP satırları var
ve `price_date` TCMB'nin XML'indeki tarihle aynı.

---

## 7. Doğrulama

- [ ] `npm run typecheck` temiz
- [ ] `npm run lint` temiz
- [ ] `finance.mertcanbakir.com` açılıyor
- [ ] Telefonda aç → Safari → Paylaş → **Ana Ekrana Ekle** → ikonla, adres çubuğu olmadan açılıyor
- [ ] Mobilde yüzen kapsül tab bar görünüyor, masaüstünde sidebar
- [ ] Karanlık moda geç — renkler ters dönüyor (arka plan siyah, kart `#1C1C1E`)
- [ ] GitHub'da `.env.local` **yok**
- [ ] Actions → Fiyat çek yeşil
- [ ] Supabase → tüm tablolarda RLS **açık**

---

## Sırada ne var

**Faz 1 — Tasarım sistemi (3–4 gün).** Figma'da `02-tasarim/tokenlar/tasarim-sistemi.md`
§11'i takip et: Variables → text styles → effect styles → bileşenler → ekranlar.

**Faz 2 — V0 (3–4 hafta).** Hesap ekleme → bakiye girişi → fiyat motorunu
tamamlama (BIST + altın + TEFAS) → yatırım defteri → 7 widget.

`scripts/fiyat-cek.ts` içinde 3 tane `TODO` var — TCMB çalışıyor, BIST/altın/TEFAS
sağlayıcıları yazılacak. Kaynaklar ve rate limitler:
`01-arastirma/teknik/` ve `02-tasarim/tokenlar/`.
