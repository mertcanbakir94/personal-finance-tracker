# Personal Finance Tracker

A web app for tracking personal finances and investments, built for Turkey: multiple
currencies, precious metals, BIST stocks, TEFAS funds, credit cards and recurring payments.

The interface is in Turkish. Access is by invitation only: an admin creates the accounts, and
users can never see each other's data.

## Features

- Net worth over time, asset allocation and per-account balance history
- Portfolio with lots, weighted average cost, and realised and unrealised profit and loss
- Income and expense records with monthly recurring entries
- Daily prices from TCMB, İş Yatırım, TradingView and TEFAS
- Full data export as JSON or CSV
- Light and dark themes, installable on the home screen

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase (Postgres, Auth, RLS),
Recharts, Biome, Vercel and GitHub Actions.

## Getting started

Requires Node.js 22 or later and a Supabase project.

1. Install the dependencies and create the environment file:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Fill in `.env.local`, then apply the migrations in `supabase/migrations` in order.
3. In Supabase, turn off public sign-ups and email confirmation.
4. Create the first admin account:

   ```bash
   ADMIN_KULLANICI_ADI=admin ADMIN_AD="Admin" ADMIN_SIFRE='…' npm run admin:olustur
   ```

5. Start the app with `npm run dev`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` / `npm run lint:fix` | Biome check / fix |
| `npm run fiyat:cek` | Fetch prices |
| `npm run katalog:guncelle` | Update the instrument catalogue |
| `npm run tekrar:uret` | Write due recurring entries |
| `npm run db:types` | Regenerate the database types |

## Project structure

```
src/app/          Routes; everything except /giris requires a session
src/features/     Business logic by feature: queries, actions, types
src/components/   Shared UI components, forms and charts
src/lib/          Money arithmetic, formatting, Supabase clients
src/config/       Navigation, taxonomy, widgets
src/styles/       Design tokens
scripts/          Scheduled jobs and maintenance scripts
supabase/         Database migrations
```

File names and identifiers in the code are in Turkish, matching the domain language.

## Scheduled jobs

| Schedule (UTC+3) | Job |
|---|---|
| Weekdays 19:30 | Exchange rates and stock prices |
| Weekdays 11:07 | Fund prices of the previous day |
| Sundays 09:40 | Instrument catalogue |
| Daily 06:20 | Recurring income and expenses |

The jobs run on GitHub Actions and need the `NEXT_PUBLIC_SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY` and `EVDS_API_KEY` secrets. They are idempotent, so a missed run is
filled in by the next one.

## Documentation

- [Design system](./docs/design-system.md)
- [Development guidelines](./AGENTS.md)

## Credits

Icons: [Uicons by Flaticon](https://www.flaticon.com/uicons)
