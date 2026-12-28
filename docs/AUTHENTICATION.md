# AgentForge Authentication & Authorization Architecture

## 1. Overview

AgentForge uses a production-oriented authentication and RBAC system built with **Node.js + Express + TypeScript**, **PostgreSQL**, **Argon2id**, **short-lived JWT access tokens**, and **rotating HttpOnly refresh tokens** with **reuse detection**.

## 2. Authentication Flow

1. **Registration (`POST /api/v1/auth/register`)**:
   - Validates `fullName`, `username`, `email`, `password`, and `passwordConfirmation` via Zod.
   - Normalizes `email` and `username`, checks uniqueness, hashes password with **Argon2id**, and creates `users` + `user_profiles` + `email_verification_tokens` inside a PostgreSQL transaction.
   - Public registration always defaults to the **Viewer** role (never `Owner` or `Admin`).
2. **Login (`POST /api/v1/auth/login`)**:
   - Accepts `identifier` (email or username) and `password`.
   - Verifies Argon2id hash, checks `account_status === 'active'`, records audit/security events, creates a `user_sessions` + `refresh_tokens` family, issues a short-lived JWT access token (`15m`), and sets:
     - `af_refresh_token` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/api/v1/auth`)
     - `af_csrf_token` (double-submit CSRF cookie)
3. **Refresh Rotation & Reuse Detection (`POST /api/v1/auth/refresh`)**:
   - Validates the CSRF double-submit header (`X-CSRF-Token`) against `af_csrf_token`.
   - Marks the previous refresh token `used_at` and issues a new child token in the same `family_id`.
   - The rotation is an atomic claim (`UPDATE … WHERE used_at IS NULL AND revoked_at IS NULL`), so concurrent refreshes mint exactly one child token. A request that loses the race, or that replays a token used less than **10 seconds** ago, gets `409 REFRESH_TOKEN_SUPERSEDED` (session kept). The frontend shares one in-flight refresh between callers and retries once on this code.
   - If an already-used token is replayed after that grace window, all tokens in `family_id` and the parent `user_sessions` row are immediately revoked and a high-severity `security_events` record is created.
4. **Logout & Session Management**:
   - `POST /api/v1/auth/logout` revokes the current session.
   - `POST /api/v1/auth/logout-all` revokes all active sessions for the user.
   - `GET /api/v1/auth/sessions` and `DELETE /api/v1/auth/sessions/:sessionId` manage user-owned sessions only.

## 3. API Endpoints (`/api/v1/auth`)

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/logout-all`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/verify-email`
- `POST /api/v1/auth/resend-verification`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET /api/v1/auth/sessions`
- `DELETE /api/v1/auth/sessions/:sessionId`

## 4. RBAC & Protected Routes

Middleware in `backend/src/middleware/auth.middleware.ts`:
- `requireAuth`: verifies JWT signature, `iss`, `aud`, `exp`, and active non-revoked session in PostgreSQL.
- `requireActiveAccount` & `requireVerifiedEmail`: enforces account state.
- `requireRole(...roles)` & `requirePermission(...permissions)`: resolves role and permissions from PostgreSQL (`team_members` / `workspace_members` -> `roles` -> `role_permissions` -> `permissions`) and denies cross-workspace access (`403 WORKSPACE_FORBIDDEN`).

## 5. Frontend Auth Flow

- Access tokens are stored **in memory only** (`useAuthStore` in `src/features/auth/store/useAuthStore.ts`), never in `localStorage`.
- On startup, `App.tsx` calls `bootstrapSession()` which silently calls `POST /api/v1/auth/refresh` using `credentials: 'include'`.
- `/app/developer/*` routes are wrapped in `<ProtectedRoute>`, redirecting unauthenticated users to `/signin` while preserving their intended destination.

## 6. Local Email Preview & Limitations

- `backend/src/services/mail.service.ts` implements `DevMailPreviewAdapter` (`provider: 'dev-preview-mock'`, `delivered: false`).
- **Pending Production Integration**: Real SMTP / transactional email delivery (e.g., Resend/Postmark/SES) is not configured yet; in `NODE_ENV=development`, registration and forgot-password responses return a `devMailPreview` link for local testing without exposing tokens in logs.
