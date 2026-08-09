# finance.mertcanbakir.com — alt alan adı kurulumu

**Durum:** `mertcanbakir.com` kök alan adında portfolyo siten yayında.
Biz sadece **`finance` alt alan adını ekleyeceğiz** — mevcut hiçbir kayda dokunmuyoruz.

---

## 🔴 Önce: neye dokunmayacağız

DNS panelinde şu kayıtları **görürsen bırak, silme, değiştirme:**

| Tip | Ad / Host | Ne işe yarıyor |
|---|---|---|
| `A` veya `CNAME` | `@` veya boş | **Portfolyo siten.** Buna dokunursan siten düşer |
| `CNAME` | `www` | www yönlendirmesi |
| `MX` | `@` | E-posta. Silersen mail gelmez |
| `TXT` | `@` (SPF/DKIM/DMARC) | Mail doğrulama |

Ekleyeceğimiz tek şey: **`CNAME` · `finance` · *(Vercel'in vereceği değer)***

---

## Adım 1 — Vercel'de domain'i ekle

1. Vercel → projen → **Settings → Domains**
2. Kutuya tam olarak şunu yaz: `finance.mertcanbakir.com` → **Add**
3. Vercel sana bir **CNAME hedefi** gösterecek. Şuna benzer:
   ```
   d1d4fc829fe7bc7c.vercel-dns-017.com
   ```
   ⚠️ **Bu değer her projeye özeldir.** İnternetteki eski rehberlerde geçen
   `cname.vercel-dns.com` **artık çalışmıyor.** Ekranda ne yazıyorsa onu kopyala.
4. Sayfayı **açık bırak** — kaydı ekledikten sonra buraya döneceksin.

---

## Adım 2 — DNS panelinde CNAME ekle

### 🔴 En sık yapılan hata

"Host" / "Name" alanına **`finance.mertcanbakir.com` yazma.** Sadece **`finance`** yaz.
Panellerin çoğu domain'i otomatik ekler; tam adı yazarsan
`finance.mertcanbakir.com.mertcanbakir.com` olur ve hiç çalışmaz.

### GoDaddy

1. [dcc.godaddy.com/domains](https://dcc.godaddy.com/domains) → `mertcanbakir.com` → **DNS**
2. **Add New Record**
3. | Alan | Değer |
   |---|---|
   | Type | `CNAME` |
   | Name | `finance` |
   | Value | *(Vercel'in verdiği)* |
   | TTL | `1 Hour` (en düşük seçenek) |
4. **Save**

### Namecheap

1. Dashboard → `mertcanbakir.com` → **Manage** → **Advanced DNS** sekmesi
2. **Add New Record** → **CNAME Record**
3. | Alan | Değer |
   |---|---|
   | Host | `finance` |
   | Value | *(Vercel'in verdiği)* — **sonuna nokta ekleme** |
   | TTL | `Automatic` |
4. Sağdaki ✓ ile kaydet
5. ⚠️ **URL Redirect Record** listesinde `finance` varsa önce onu sil — CNAME ile çakışır

### Squarespace (eski Google Domains)

1. [account.squarespace.com/domains](https://account.squarespace.com/domains) → `mertcanbakir.com`
2. **DNS** → **DNS Settings** → **Custom Records**
3. **Add Record**
4. | Alan | Değer |
   |---|---|
   | Host | `finance` |
   | Type | `CNAME` |
   | Data | *(Vercel'in verdiği)* |
5. **Save**
6. ⚠️ Squarespace'te bazen `finance` için hazır bir "parking" kaydı olur — varsa sil

---

## Adım 3 — Doğrula

DNS yayılımı genelde **5–30 dakika**, en kötü 24 saat.

```bash
# Terminalinde:
dig finance.mertcanbakir.com CNAME +short
# Beklenen çıktı: Vercel'in verdiği hedef

# Alternatif (dig yoksa):
nslookup finance.mertcanbakir.com
```

Web'den kontrol: [dnschecker.org](https://dnschecker.org) → `finance.mertcanbakir.com` → CNAME

Sonra Vercel'e dön → **Settings → Domains**. Durum şu sırayı izler:
```
Invalid Configuration → Verifying → Valid Configuration ✓
```
SSL sertifikası otomatik çıkar, genelde birkaç dakika.

---

## Sorun giderme

| Belirti | Sebep | Çözüm |
|---|---|---|
| Vercel "Invalid Configuration" diyor | DNS henüz yayılmadı | 15 dk bekle, sayfayı yenile |
| `dig` boş dönüyor | Host alanına tam domain yazılmış | Kaydı sil, sadece `finance` yaz |
| `ERR_TOO_MANY_REDIRECTS` | Cloudflare proxy açık | Turuncu bulutu tıkla → **DNS only** (gri) |
| SSL uyarısı çıkıyor | Sertifika henüz çıkmadı | 30 dk bekle. Geçmezse Vercel'de domain'i sil-ekle |
| Portfolyo sitem düştü | Yanlışlıkla `@` kaydına dokunulmuş | DNS panelinde geri al; çoğu panelde "son değişiklikler" geçmişi var |
| `finance` zaten kullanımda diyor | Eski bir A/CNAME/redirect kaydı var | Önce onu sil, sonra yeni CNAME'i ekle |

---

## Not: Cloudflare'a taşımak

Zorunlu değil ama ileride işini kolaylaştırır: ücretsiz, DNS değişiklikleri
saniyeler içinde yayılıyor, panel çok daha temiz. Taşırsan **CNAME kaydını
DNS only (gri bulut) yap** — proxy açıkken Vercel'in SSL doğrulaması takılıyor.

Şimdilik gerek yok; mevcut panelinden de sorunsuz çalışır.
