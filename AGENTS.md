# Development guidelines

Rules for contributors and coding agents working in this repository.

## Project

Personal finance and portfolio tracker for Turkey. One admin and any number of users sign in with
a username and a password. Only the admin creates accounts, and users cannot see each other's data.

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase, Vercel,
GitHub Actions.

```bash
npm run dev          # development server
npm run typecheck    # required before every commit
npm run lint:fix     # Biome
npm run db:types     # after schema changes
```

## Core rules

1. **Money is `bigint` in kuruş.** `123456n` is 1,234.56 TL. Never use `number` or floats for
   amounts. Arithmetic belongs in `src/lib/para.ts`, formatting in `src/lib/bicimle.ts`.
2. **Numbers use the `num` class** (`font-variant-numeric: tabular-nums`), except in body text.
3. **Exchange rates and gold prices are frozen at the time of the transaction.** Never recalculate
   them later. If a rate is missing, raise an error instead of assuming 1:1.
4. **Prices carry a `price_date`.** Valuation uses the as-of functions `fiyat_as_of()` and
   `kur_as_of()`, which cover weekends, holidays and missed jobs.
5. **Fetch data in Server Components and draw charts in Client Components.** Pass calculated
   values to charts, not raw transactions.
6. **Every table has RLS.** Never add a table without a policy, and still filter by `user_id` in
   every query.
7. **Never commit real financial data.**
8. **Permissions come from the `profiller` table, not from JWT claims.** The role check function
   must be `SECURITY DEFINER` with a fixed `search_path`, otherwise the policy recurses.
9. **In the app, `SUPABASE_SERVICE_ROLE_KEY` is read only in `src/features/kullanicilar/actions.ts`.**
   It bypasses RLS. Every action in that file checks for the admin role first.

## Authentication

- There is no sign-up and no password reset. Do not add routes for them, and do not call
  `signUp()`, `resetPasswordForEmail()`, `signInWithOtp()` or `signInWithOAuth()`.
- The sign-in form has no email field; the server derives the internal address.
- Failed sign-ins always show the same message, to prevent username enumeration.

## Design

See [docs/design-system.md](./docs/design-system.md).

- Colours, spacing, radii and type come from `src/styles/tokens.css`. Never hard-code hex values.
- Touch targets are at least 44×44px and input text is at least 16px.
- Never rely on colour alone: changes also show an arrow, a sign and screen reader text.
- Bar charts start at zero; line charts do not have to.
- Liquid Glass is only for navigation and controls, never for content.
- Every animation respects `prefers-reduced-motion`.

## Conventions

- Identifiers, file names and user-facing text are in Turkish. Comments, documentation and commit
  messages are in English.
- User-facing text is calm and neutral.
- Routes are at most two levels deep.
- Do not use `any`; use `unknown` and narrow it.
- Keep dependencies to a minimum. The JavaScript budget is about 130 KB gzipped.
- Do not bundle SF Pro fonts or SF Symbols.
- Scheduled jobs run on GitHub Actions, not on Vercel Cron.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
