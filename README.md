# ReturnDesk Frontend

Next.js (App Router) portal for AEIDTH's RMA & repair workflow: dealer portal (`/dashboard`, `/rmas`, …) and
admin console (`/admin/*`). Talks to the `returndesk-backend` API over REST + Socket.io.

## Local development

```bash
npm ci
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:5000/api
npm run dev                     # http://localhost:3000
npm run build                   # production build check
```

The backend must be running (see its README), with this origin allowed — in development the API
accepts any `localhost` / LAN origin automatically.

## Deploying on Vercel

1. Import this repo in Vercel (framework preset: **Next.js**, no build-setting changes needed).
2. Set the environment variable for Production (and Preview if you use it):
   - `NEXT_PUBLIC_API_URL=https://api.support-charger.aeidth.com/api`

   It is baked in at build time — redeploy after changing it.
3. Vercel → Settings → Domains: add `support-charger.aeidth.com` and create the CNAME it asks for.
4. The backend's `ALLOWED_ORIGINS` must include `https://support-charger.aeidth.com`
   (RMA attachments are uploaded through the API). The file server's nginx should send
   `Access-Control-Allow-Origin` for it too, so the "Download" button can fetch attachments.
   Add the `*.vercel.app` URL too if you want preview deployments to work against the API.

## Notes

- Auth token lives in the `rd_auth_token` cookie (7-day "remember me", otherwise a session cookie).
  `src/middleware.js` only routes users to the right area; the API enforces real access control.
- Live notifications use Socket.io against the API's origin (`NEXT_PUBLIC_API_URL` without `/api`).
