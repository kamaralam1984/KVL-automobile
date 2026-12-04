# Deployment guide (v1.0.0)

KVL AUTO STUDIO is a Next.js 15 app with no database and no secrets. All user data (finance inputs, maintenance log, saved looks, imported models) stays in each visitor's browser.

## Requirements
- Node.js ≥ 20.9 (`.nvmrc` pins 22)
- `npm ci` → `npm run build` → `npm start` (or any Next.js host)

## Option A — Vercel (simplest)
1. Push this folder to a Git repository (GitHub/GitLab/Bitbucket).
2. In Vercel: **Add New → Project**, import the repository. Framework: Next.js (auto). No environment variables are needed.
3. Deploy. Vercel serves it over HTTPS automatically.

## Option B — Self-hosted
```bash
npm ci
npm run build
PORT=3000 npm start      # put a TLS-terminating reverse proxy (Caddy/Nginx) in front
```

## After deploying — verify (replace the URL)
```bash
curl -sI https://YOUR-DOMAIN/ | grep -iE 'strict-transport|x-content-type|x-frame|referrer-policy|permissions-policy'
curl -s https://YOUR-DOMAIN/api/health
```
Expected: all five security headers present; `/api/health` returns JSON with `status: "ok"`. Then work through `QA_CHECKLIST.md` on real devices and tick the deployment items in `PHASE_8_FINAL_AUDIT.md`.

## Notes
- Draco decoders for imported models are served from `/draco/` (bundled, no CDN).
- Fonts load from Google Fonts (`globals.css`); self-host them if your policy forbids third-party requests.
- No Content-Security-Policy is set yet: add one only after testing every route, the 3D workers/wasm (Draco) and font loading.
