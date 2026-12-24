# Joy Preparatory School: website

The school portal for staff and parents. It is a Next.js 15 app (React 18, TypeScript, Tailwind CSS).

All data comes from the FastAPI backend in the separate `School_portal` repository. The website does not work without it.

## Run it on your computer

1. Start the `School_portal` backend. It listens on http://localhost:8000.
2. In `apps/web`:

```bash
npx pnpm@9 install
cp .env.local.example .env.local
npx pnpm@9 dev
```

3. Open http://localhost:3000.

## Setting

| Name | What it is |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Address of the backend, for example `http://localhost:8000` |

This address is written into the pages when the site is built. If it changes, build again. Setting it only when the site starts has no effect.

## Put it live

```bash
NEXT_PUBLIC_API_URL=https://api.your-school-domain npx pnpm@9 build
npx pnpm@9 start
```

- The website and the backend must sit under the same parent domain (for example `portal.` and `api.`), because sign-in uses a cookie.
- The backend must list the website address in its allowed origins.
- Use https. Offline work and the microphone do not work without it.

## Checks

```bash
npx pnpm@9 exec tsc --noEmit
npx pnpm@9 lint
```

The browser tests are in `School_portal/e2e`.

## Folders

```
src/app          pages
src/components   parts of pages
src/lib          data store, API client, roles, offline work, Joy
```
