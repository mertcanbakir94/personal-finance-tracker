# Kurulum — Faz 0

Repo: **https://github.com/mertcanbakir94/personal-finance-tracker**

İskelet hazır, git deposu kuruldu, ilk commit atıldı. Aşağıdakiler senin
hesaplarında yapılacak. Toplam ~1 saat (DNS yayılımı hariç).

---

## 0. Kilit dosyalarını temizle (30 sn) ⚠️ İLK BUNU YAP

Git deposunu senin klasöründe kurdum ama mount edilmiş dizinde dosya silme
izni yok — geride birkaç kilit dosyası kaldı. Bunlar temizlenmeden `git add`
ve `git commit` çalışmaz.

```bash
cd ~/Library/"My Projects"/"Personal Finance App"/"Personal Finance App"/04-kod
rm -f .git/index.lock .git/HEAD.lock .git/objects/maintenance.lock
find .git/objects -name 'tmp_obj_*' -delete
git status          # temiz görünmeli
```

---

## 1. Repoyu gönder (2 dk)

Commit hazır: `5633203` — 37 dosya.

```bash
git log --oneline          # 5633203 Faz 0: proje iskeleti
git remote -v              # origin → personal-finance-tracker.git
git push -u origin main
```

⚠️ Repo GitHub'da **boş olmalı.** README/gitignore/license ile oluşturduysan
push reddedilir; o zaman:
```bash
git pull --rebase origin main
git push -u origin main
```

⚠️ **Repo `Private` olmalı.** Settings → Danger Zone → Change visibility.

**Çıkış:** GitHub'da 37 dosya görünüyor, `.env.local` **yok**.

---

## 2. Bağımlılıklar (5 dk)

```bash
npm install
npm run dev        # localhost:3000
```

Sürümler Ağustos 2026'ya göre yazıldı. Çakışma çıkarsa hatayı oku,
`package.json`'da sürümü düzelt — `--legacy-peer-deps` son çare.

---

## 3. Supabase (10 dk)

1. [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
   - Ad: `personal-finance-tracker`
   - **Region: Frankfurt (eu-central-1)** — Türkiye'ye en yakın
   - DB şifresini şifre yöneticine kaydet
2. **Settings → API**:
   | Anahtar | Nereye |
   |---|---|
   | Project URL | `.env.local` → `NEXT_PUBLIC_SUPABASE_URL` |
   | `anon public` | `.env.local` → `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
   | `service_role` | ⚠️ GitHub secret'ı (adım 6) **+ Vercel sunucu değişkeni** (adım 4). `.env.local`'e KOYMA |
3. **SQL Editor**'de sırayla çalıştır:
   - `supabase/migrations/20260806090000_v0_sema.sql`
   - `supabase/migrations/20260806090100_rls.sql`
4. Tipleri üret:
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:types
   ```

**Çıkış:** Table Editor'de 10 tablo, hepsinde RLS rozeti. `database.types.ts` doldu.

---

## 3.5 Giriş ve ilk admin (10 dk) 🔴 atlanmaz

Ayrıntı: `../03-urun/akislar/giris-ve-kullanici-yonetimi.md`

### a) Kayıt ve e-postayı kapat

**Authentication → Sign In / Providers → Email:**

| Ayar | Değer | Neden |
|---|---|---|
| **Allow new users to sign up** | 🔴 **Kapalı** | Açık kalırsa anon anahtarla dışarıdan hesap açılabilir — kapsam ihlali |
| **Confirm email** | Kapalı | Sentetik adrese mail gitmeyecek |
| Magic link / Secure email change | Kapalı | Kullanılmıyor |

### b) İlk admin'i elle aç

Kayıt ekranı olmadığı için ilk hesap panodan açılır.

**Authentication → Users → Add user:**
- E-posta: `<kullanici-adin>@kullanici.finance.mertcanbakir.com`
  ⚠️ Bu adres **postalanamaz olmalı** — bu alt alan adına MX kaydı ekleme
- Şifre: en az 12 karakter → **şifre yöneticine kaydet**
- **Auto Confirm User: açık**

### c) `profiller` tablosu ve rol fonksiyonu

Migration'ı çalıştır, sonra kendini admin yap:

```sql
insert into profiller (id, kullanici_adi, ad, rol)
select id, 'mert', 'Mertcan', 'admin'
from auth.users
where email = 'mert@kullanici.finance.mertcanbakir.com';
```

⚠️ `rol_admin_mi()` **`SECURITY DEFINER` + `set search_path`** olmak zorunda.
Normal fonksiyon yazarsan `profiller` politikası kendi tablosunu okur ve Postgres
`infinite recursion detected in policy` hatası verir.

**Çıkış:** `profiller`'de tek satır (`rol = 'admin'`), `select rol_admin_mi();`
kendi oturumunda `true` dönüyor.

🔴 **Admin şifreni kaybedersen uygulama içinden kurtarma yolu yok** — şifremi
unuttum özelliği bilerek kesildi. Tek çare bu pano.

---

## 4. Vercel (15 dk)

1. [vercel.com/new](https://vercel.com/new) → `personal-finance-tracker` import et
   - Framework: **Next.js** (otomatik)
   - Root Directory: **boş bırak**
2. **Environment Variables** — Production + Preview + Development:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` 🔴 **karar değişti — artık gerekli**

   ⚠️ Bu anahtar RLS'i tamamen bypass eder. Admin panelinin kullanıcı açması için
   `auth.admin.createUser()` şart, o da başka türlü çağrılamıyor. Kurallar:
   - Adı `NEXT_PUBLIC_` ile **başlamayacak** — yoksa istemci paketine girer
   - Yalnızca `src/features/kullanicilar/actions.ts` okuyacak
   - Her Server Action ilk satırında admin kontrolü yapacak
   - Yeni bir anahtar sızıntısı şüphesinde Supabase → Settings → API → **Reset**
3. **Deploy**

**Çıkış:** `xxx.vercel.app` açılıyor, "Özet" başlığı görünüyor.

---

## 5. Domain (10 dk + yayılım)

👉 **[DOMAIN.md](./DOMAIN.md)** — GoDaddy/Namecheap/Squarespace için adım adım,
mevcut portfolyo siteni bozmadan.

Özet: Vercel → Settings → Domains → `finance.mertcanbakir.com` ekle →
verdiği **projeye özel** CNAME hedefini DNS'te `finance` host'una yaz.

---

## 6. GitHub Actions secrets (5 dk)

Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Nereden |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → **service_role** |
| `SUPABASE_DB_URL` | Bu repoya DEĞİL, private yedek reposuna — Supabase → Settings → Database → Connection string (URI) |
| `EVDS_API_KEY` | [evds3.tcmb.gov.tr](https://evds3.tcmb.gov.tr) → ücretsiz kayıt → profil |

⚠️ EVDS anahtarı **HTTP header** olarak gönderilir (`{ key: ... }`), URL
parametresi değil. Nisan 2024'te değişti — internetteki eski örnekler bozuk.

Sonra elle bir kez çalıştır: **Actions → Fiyat çek → Run workflow → `piyasa`**

**Çıkış:** Job yeşil. Supabase `kurlar` tablosunda USD/EUR/GBP satırları var,
`price_date` TCMB XML'indeki tarihle aynı.

---

## 7. Doğrulama

- [ ] `npm run typecheck` temiz
- [ ] `npm run lint` temiz
- [ ] `finance.mertcanbakir.com` açılıyor, yeşil kilit
- [ ] **mertcanbakir.com portfolyo siten hâlâ çalışıyor**
- [ ] Telefonda Safari → Paylaş → Ana Ekrana Ekle → adres çubuğu olmadan açılıyor
- [ ] Mobilde yüzen kapsül tab bar, masaüstünde sidebar
- [ ] Karanlık mod: arka plan siyah, kartlar `#1C1C1E`
- [ ] GitHub'da `.env.local` yok
- [ ] Actions → Fiyat çek yeşil
- [ ] Supabase → tüm tablolarda RLS açık

**Giriş ve kullanıcılar:**

- [ ] `finance.mertcanbakir.com` → **giriş ekranı** geliyor
- [ ] Kullanıcı adı + şifre ile giriş çalışıyor; ekranda **e-posta alanı yok**
- [ ] Gizli sekmede `/portfoy` → `/giris`'e yönleniyor
- [ ] `/kayit` ve `/sifremi-unuttum` → **404**
- [ ] Supabase → Authentication → "Allow new users to sign up" **kapalı**
- [ ] Admin ikinci bir kullanıcı açabiliyor
- [ ] 🔴 O kullanıcıyla girildiğinde **admin'in hesapları görünmüyor** (RLS yalıtımı)
- [ ] Hatalı girişte mesaj *"Kullanıcı adı veya şifre hatalı"* — hangisinin yanlış olduğunu söylemiyor
- [ ] Admin şifresi şifre yöneticisine kaydedildi

---

## Sırada

**Faz 0.5 — Giriş ve kullanıcı yönetimi (1–2 gün).** 🔴 V0'dan önce.
`profiller` migration'ı · `rol_admin_mi()` · `/giris` ekranı · `src/proxy.ts` ·
`/ayarlar/kullanicilar` admin paneli.
Tek kaynak: `../03-urun/akislar/giris-ve-kullanici-yonetimi.md`

Erişim katmanını sonraya bırakma — sonradan eklenen auth, yazılmış her sorguyu
geri dönüp gözden geçirmek demektir.

**Faz 1 — Tasarım sistemi (3–4 gün).** Figma'da
`02-tasarim/tokenlar/tasarim-sistemi.md` §11'i takip et. Giriş ekranının
kuralları §10.2'de.

**Faz 2 — V0 (3–4 hafta).** `scripts/fiyat-cek.ts`'te üç `TODO` var:
BIST (isyatirimhisse), gram altın (GenelPara/Truncgil), TEFAS (**T−1'e yazar**,
6 istek/dk). `scripts/backfill.ts` boş — **opsiyonel değil**, GitHub Actions
kaçırdığı çalışmayı tekrar denemiyor.
