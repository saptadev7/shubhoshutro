# Packaging: PWA, TWA and Play Store

Status: **partial**. The web app is PWA-ready; the Play Store listing is blocked on missing assets, domain, and legal review.

## What is in place

- **Manifest:** `/manifest.webmanifest` (public/manifest.webmanifest) with name, short_name, start_url, display `standalone`, background/theme colors from the brand tokens, and icons.
- **Service worker:** `/sw.js`, registered only in production (`src/components/pwa-registrar.tsx`). It precaches the offline shell (`/offline`) and must not cache authenticated pages or API routes.
- **Offline shell:** `/offline` (public/offline or `src/app/offline/page.tsx`).
- **Metadata:** Open Graph + Twitter cards, apple-mobile-web-app capable meta in `src/app/layout.tsx`; `metadataBase` comes from `NEXT_PUBLIC_APP_URL`.
- **Icons:** `/icons/icon-192.png`, `/icons/icon-512.png`, `/apple-touch-icon.png`, OG image `/og-image.png`.
- **No payments / no paid features:** the free-launch constraint means no in-app purchase or subscription configuration is needed.

## What is missing (blockers)

- Final গাঁটছড়া symbol (not supplied; temporary mark used).
- A production domain with HTTPS (required for Play Store).
- Play Console / Google Play developer account, store listing assets (feature graphic 1024×500, screenshots 1080×1920, promotional assets), and the TWA wrapper (e.g. Bubblewrap `@bubblewrap/config`) if a native Play Store listing is desired.
- Legal pages finalized (see `docs/legal-review.md`).

## Web (PWA) release

1. Set `NODE_ENV=production`, `AUTH_SECRET`, `DATABASE_URL`, `DEMO_MODE=false`, `NEXT_PUBLIC_APP_URL=https://<domain>`.
2. `pnpm build && pnpm start`.
3. Verify `/manifest.webmanifest`, `/sw.js`, `/offline`, and that authenticated routes still require login (service worker must not cache them).
4. Register the service worker only in production builds.

## TWA (optional, for Play Store "app" listing)

Requires Bubblewrap or a React Native WebView shell. Steps (outline):

1. `npx bubblewrap init` with `appName=Shubhoshutro`, `backgroundColor=#080808`, `themeColor=#FFC400`.
2. Point the webview at the HTTPS domain; the service worker/offline shell will not be available inside a TWA webview unless the domain is reachable from the device.
3. Add the Play Store listing assets (icon 192/512, feature graphic, screenshots) per store policy.

## Legal / store policy

- Privacy policy URL and app name/brand must be final before submission (see `docs/legal-review.md`).
