/** Ports of the isolated E2E stack started by playwright.config.ts. */
export const API_PORT = 4100
export const WEB_PORT = 5174
export const API_BASE_URL = `http://localhost:${API_PORT}/api/v1`
export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`
