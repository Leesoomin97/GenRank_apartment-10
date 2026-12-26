# Apartment 10

Apartment 10 is a Next.js prototype for exploring the rooms and recommendations
of ten fictional Brooklyn apartment residents. This stage contains only the
local Next.js initialization; service features, GenRank API access, Supabase,
and deployment are intentionally not configured yet.

The authoritative development rules are in the parent repository file
[`../AGENTS.md`](../AGENTS.md). Read it in full before making changes.

## Runtime

- Node.js `26.13.1` (see [.node-version](./.node-version))
- npm `11.20.0`

## Install and run

From `D:\Genrank\apartment-10`:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` in a browser.

## Verification

```powershell
npm install
npm run dev
npm run lint
npx tsc --noEmit
npm run build
```

## Environment files

`.env.example` contains only the future server-side variable names.
`.env.local` is ignored by Git and contains empty values until credentials are
set locally. Never put secrets in `NEXT_PUBLIC_*` variables.

## Current scope

This stage stops at the runnable project skeleton. It does not implement rooms,
call GenRank, connect Supabase, or deploy the app.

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
