# AgentForge Production Deployment Guide

## 1. Prerequisites
- Managed PostgreSQL 16 (with backups & point-in-time recovery)
- Docker & Docker Compose v2
- Domain pointed to the host VM (Caddy provisions TLS automatically)

## 2. Environment Files
Configure `backend/.env.production` and `ai-engine/.env.production` with strong generated secrets:
- `NODE_ENV=production`
- `MOCK_MODE=false` (production refuses to boot with `MOCK_MODE=true`)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `INTERNAL_SERVICE_TOKEN` (32+ bytes random)
- `ENCRYPTION_KEY` (32-byte AES-256-GCM key for BYOK/OAuth/MCP secrets)
- `RECEIPT_SIGNING_KEY` (Ed25519 PKCS#8 PEM for usage receipts)
- `CARDANO_NETWORK=preprod`, `KOIOS_BASE_URL`, `DEMETER_API_URL` (never Blockfrost)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `RESEND_API_KEY`, `EMAIL_FROM`

## 3. Build & Start
```bash
npm ci && npm run build
npm --prefix backend ci && npm --prefix backend run migrate
docker compose -f docker-compose.prod.yml up -d --build
```

## 4. Verify
- `GET https://<DOMAIN>/api/v1/health`
- `GET https://<DOMAIN>/.well-known/agentforge-receipts.json`
- Run smoke load test: `k6 run -e API_URL=https://<DOMAIN>/api/v1 tests/load/k6-smoke.js`
