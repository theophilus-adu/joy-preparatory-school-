# Joy Preparatory School - Management Portal

School management portal for Joy Preparatory School, Mankrong Junction (Central Region, Ghana).
Motto: *The Anointed*.

Staff sign in by role (Proprietor, Headteacher, Teacher, Accountant) to handle registers,
marks and report cards, fees and receipts, staff records and the audit log.

## Project layout

| Folder | What it is | State |
|---|---|---|
| `apps/web` | Website (Next.js 14, Tailwind CSS) | Working prototype. Data is stored in the browser only. |
| `apps/api` | Backend API (NestJS) | Skeleton, to be built. |
| `prisma/` | Database schema and seed (PostgreSQL) | Early draft. |
| `packages/*` | Shared config and types | Placeholders. |

**Backend developers: start with [BACKEND.md](BACKEND.md).** It lists every endpoint the website
needs, who may use each one, the rules to enforce, and known problems in the current API code.

## Run the website

```bash
npm install
npm run dev --workspace=apps/web      # http://localhost:3000
```

Use the demo account buttons on the sign-in page. Demo data lives in your browser; reset it
from Settings (as Proprietor).

For a fast demo build:

```bash
npm run build --workspace=apps/web
npm run start --workspace=apps/web    # http://localhost:3000
```

## Run the database and API

See [BACKEND.md, section 1](BACKEND.md#1-getting-started). In short:

```bash
cp .env.example .env                  # fill in DATABASE_URL and JWT secrets
docker-compose up -d                  # PostgreSQL
npm run prisma:generate
npx prisma migrate dev --schema=prisma/schema.prisma
npm run prisma:seed
npm run dev --workspace=apps/api      # http://localhost:4000
```

## Working on the code

- Pull before you start, work on a branch, and merge through a pull request into `main`.
- Never commit `.env` files, passwords or real student data.
