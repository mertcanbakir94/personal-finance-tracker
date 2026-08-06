# finance.mertcanbakir.com

Kişisel finans + portföy takip uygulaması. Tek kullanıcı.

## Kurulum

İlk kez kuruyorsan **[KURULUM.md](./KURULUM.md)** — adım adım kontrol listesi.

```bash
npm install
cp .env.example .env.local     # değerleri doldur
npm run dev
```

## Yapı

```
src/app/          → sadece routing
src/features/     → özellik bazlı iş mantığı (queries · actions · hesaplama)
src/components/   → paylaşılan, iş mantığı yok
src/lib/          → para.ts (bigint kuruş) · bicimle.ts (Intl tr-TR) · supabase/
src/styles/       → tokens.css (Apple iOS 27 token'ları)
scripts/          → GitHub Actions cron script'leri
supabase/         → migration'lar
```

## Cron

| Zaman (TSİ) | UTC cron | Ne | Hangi tarihe |
|---|---|---|---|
| 19:30 Pzt–Cum | `30 16 * * 1-5` | BIST + TCMB + altın | T |
| 11:07 Pzt–Cum | `7 8 * * 1-5` | TEFAS fon NAV | **T−1** |
| Cts 12:00 | `0 9 * * 6` | Hafta sonu snapshot | T |
| Paz 06:00 | `0 3 * * 0` | pg_dump yedek | — |

Elle çalıştır: Actions → "Fiyat çek" → Run workflow.

## Dokümanlar

Ana klasördeki `00-yonetim/YOL-HARITASI.md`, `02-tasarim/tokenlar/tasarim-sistemi.md`,
`03-urun/gereksinimler/feature-listesi.md`.
