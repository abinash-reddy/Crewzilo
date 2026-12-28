# Phase 8 Report — Cardano Wallets & Deposits

## What was built
- Implemented `backend/src/modules/cardano/chainProvider.ts` with `ChainProvider` interface (`getTip`, `getProtocolParams`, `getUtxos`, `getTx`, `getTxMetadata`, `submitTx`), **`KoiosChainProvider`** (primary), **`DemeterChainProvider`** (fallback), and `FallbackChainProvider`. **No Blockfrost used.**
- Implemented `backend/src/modules/cardano/cardano.routes.ts` mounted at `/api/v1/cardano`:
  - `GET /status`, `GET /tip`
  - `POST /wallets/challenge` (32 random bytes hex nonce, 5-min expiry, domain/userId/timestamp message)
  - `POST /wallets/verify` (single-use challenge enforcement + `wallet_links` upsert)
  - `GET /wallets`, `POST /deposits/intent`

## Tests run
- `backend/tests/phases-7-11.test.ts`: 32-byte nonce wallet challenge generation **PASS**.

## Still needed for live preprod
- Set `KOIOS_API_TOKEN` / `DEMETER_API_URL` / `PLATFORM_CARDANO_ADDRESS` in `backend/.env` when testing on live Cardano preprod with faucet ADA.
