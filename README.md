This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Admin area (`/admin`)

The admin dashboard lives at `/admin` in this app. It is protected by Google login plus an email allowlist, and talks to core-api through the server-side proxy at `/api/admin/*` (the admin API key never reaches the browser).

Required server env vars:

| Var | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth "Web application" client. Authorized redirect URI: `<APP_URL>/api/admin/auth/callback` |
| `ADMIN_EMAILS` | Comma separated list of Google emails allowed in. Checked on every request. |
| `ADMIN_SESSION_SECRET` | Random string, at least 32 characters, signs the `naidee_admin` session cookie (7 days). |
| `CORE_ADMIN_API_KEY` | Must equal core-api `ADMIN_API_KEY`. |
| `API_URL` | core-api base URL as seen from the Next server (default `http://localhost:8081`). |
| `APP_URL` | Optional public base URL, used to build the OAuth redirect URI behind a proxy. |

Pages: dashboard (trigger ingest / filter / process / run all, and separate station refresh, walking time and food map jobs that Run all never starts), run history, run detail with log lines and raw LLM responses, post detail, IG sources (add by username, checked on Instagram, which also gives the name and profile picture; edit username, kind and active, refresh every name and picture in batches, see the sync state), venues (edit name, address, pin, icon and radius, and merge duplicates), food places (shops of the food map: pin the ones without a location, edit, hide, merge), IG token (exchange a Graph API Explorer token for a 60-day one, then copy it or put it into use as the `IG_ACCESS_TOKEN` admin value; needs `META_APP_ID` and `META_APP_SECRET`, set on the same page), and config (admin value first, env fallback; secrets are write-only).

When the ingestion service is up but its Instagram token is missing, expired or lacks a permission, the dashboard and config pages say it is running but not ready, and why.
