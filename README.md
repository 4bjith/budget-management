# Kaval — Salary & EMI Vault

> *Kaval* ("watch / guard / safekeeping") is a full-stack **Next.js 15 (App Router)** money management application and REST API provider built specifically to solve the **4th-of-month salary vs. 2nd-of-month EMI mismatch**, stop uncontrolled spending, and prevent month-end shortfalls and bounce charges.

Built with **PostgreSQL (Supabase) + Prisma ORM**, **INR (₹)** formatting, **JWT cookie + Bearer token auth**, and **CORS support** so a Capacitor mobile app can consume the exact same Next.js API later.

---

## Core Features

- **Salary Cycle Engine (4th → 3rd)**: Every budget, obligation, and cashflow metric is anchored to your salary credit date instead of the calendar month.
- **EMI Shield & Bounce Risk Alerts**: An EMI due on the **2nd** is automatically mapped inside the previous **4th-of-month** salary cycle so funds are locked *before* spending begins.
- **Safe-to-Spend Engine**: Calculates exact `Safe-to-Spend Pool = Liquid Balance − Unpaid EMIs − Unpaid Bills − Remaining Savings Target`, divided by days left until next payday.
- **Impulse Spend Guard**: Live warning preview when logging a Want purchase that exceeds your daily allowance or dips into your EMI reserve.
- **Complete Ledger**: Track Credits, Debits, and Transfers across multiple accounts (Bank, EMI Reserve Account, Savings, Cash, Credit Card, Wallet) with atomic balance updates.
- **EMIs & Fixed Bills Tracker**: One-click **Reserve**, **Unreserve**, and **Mark Paid** (automatically logs a linked debit transaction and updates balances).
- **Budgets & Salary Split Planner**: Save monthly salary split rules and per-category caps.
- **Savings Goals & 1-Month EMI Buffer**: Dedicated goal tracking to eliminate the timing gap permanently.
- **Analytics**: 6-cycle cashflow trends, Needs/Wants/EMI/Bills/Savings donut, category breakdown, and impulse-spend review.

---

## Quick Start (Local Development)

1. **Install dependencies** (already done if cloned, otherwise):
   ```bash
   npm install
   ```

2. **Configure `.env`**:
   Update `[YOUR-DATABASE-PASSWORD]` in `.env` with your real Supabase password:
   ```env
   DATABASE_URL="postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.mbazzxvldhoqwwjsahkk.supabase.co:5432/postgres"
   DIRECT_URL="postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.mbazzxvldhoqwwjsahkk.supabase.co:5432/postgres"
   JWT_SECRET="generate-a-long-random-32-char-secret"
   ALLOWED_ORIGINS="http://localhost:3000,capacitor://localhost,http://localhost,https://localhost"
   ```
   > **Note for Vercel & IPv4 networks**: Direct connections (`db.<ref>.supabase.co:5432`) can be IPv6-only on Supabase. For **Vercel serverless functions**, copy the **Transaction Pooler** string from *Supabase Dashboard → Connect* (port `6543`, ending in `?pgbouncer=true`) into `DATABASE_URL`, and use the **Session Pooler** (port `5432`) for `DIRECT_URL`.

3. **Generate Prisma client & push schema to Supabase**:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

4. **Optional — Seed a starter account**:
   ```bash
   npm run db:seed
   ```
   *(Creates `demo@payguard.local` / `PayGuard@2026` — only runs when invoked manually; the app itself always requires real PostgreSQL.)*

5. **Run the app**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel

1. Push this repo to GitHub/GitLab.
2. Import the project in **Vercel**.
3. Set these **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL` *(Supabase Transaction pooler URL, port `6543`, with `?pgbouncer=true`)*
   - `DIRECT_URL` *(Supabase Direct or Session pooler URL, port `5432`)*
   - `JWT_SECRET` *(generate with `openssl rand -base64 32`)*
   - `ALLOWED_ORIGINS` *(your Vercel domain + `capacitor://localhost` for mobile)*
   - `NEXT_PUBLIC_APP_URL` *(your Vercel domain)*
4. Deploy! (`npm run build` runs `prisma generate && next build` automatically.)

---

## REST API Reference (Ready for Capacitor Mobile App)

All API endpoints return `{ data, meta? }` on success or `{ error: { message, code, details? } }` on error, and accept **either**:
- `HttpOnly` cookie (`payguard_token`) for the web app, **or**
- `Authorization: Bearer <token>` header for the future Capacitor mobile app.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server & PostgreSQL health check |
| `POST` | `/api/auth/register` | Register user + create default categories + return JWT |
| `POST` | `/api/auth/login` | Sign in + return JWT `token` |
| `POST` | `/api/auth/logout` | Clear web session cookie |
| `GET/PATCH` | `/api/auth/me` | Fetch or update profile & salary cycle rules |
| `PATCH` | `/api/auth/password` | Change password |
| `POST` | `/api/onboarding` | Complete initial salary, account & first EMI setup |
| `GET` | `/api/dashboard?cycle=YYYY-MM` | Full Safe-to-Spend & EMI protection snapshot |
| `GET/POST` | `/api/accounts` | List or create accounts |
| `PATCH/DELETE` | `/api/accounts/:id` | Update balance/details or archive/delete account |
| `GET/POST` | `/api/categories` | List or create custom categories |
| `DELETE` | `/api/categories/:id` | Delete category |
| `GET/POST` | `/api/transactions` | Filterable ledger + create credit/debit/transfer |
| `PATCH/DELETE` | `/api/transactions/:id` | Edit or delete transaction (atomically adjusts balances) |
| `GET/POST` | `/api/obligations?cycle=YYYY-MM` | List cycle EMIs/bills or add recurring obligation |
| `PATCH/DELETE` | `/api/obligations/:id` | Edit or remove recurring obligation |
| `POST` | `/api/obligations/:id/action` | `RESERVE`, `UNRESERVE`, or `MARK_PAID` for a cycle |
| `GET/POST` | `/api/budgets?cycle=YYYY-MM` | List or upsert category monthly budgets |
| `DELETE` | `/api/budgets/:id` | Delete budget |
| `GET/POST` | `/api/allocations` | Fetch or save payday cycle split plan |
| `GET/POST` | `/api/savings` | List or create savings goals & EMI buffer |
| `PATCH/DELETE` | `/api/savings/:id` | Edit or delete goal |
| `POST` | `/api/savings/:id/contribute` | Contribute or withdraw (optionally linked to account) |
| `GET` | `/api/analytics?cycle=YYYY-MM` | 6-cycle cashflow trend, spending mix, impulse log |
