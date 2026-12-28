# Phase 12 Report — Hardening & Deployment

## What was built
- `docker-compose.prod.yml` (Caddy, API, worker-exec, AI engine, Redis)
- `infrastructure/docker/Caddyfile` (reverse proxy for `/api/*` and `/.well-known/*`, SPA static serving)
- `.github/workflows/ci.yml` (GitHub Actions for Web, Backend, and AI Engine)
- `tests/load/k6-smoke.js` (k6 smoke load test)
- `docs/DEPLOY.md` (production deployment checklist)
