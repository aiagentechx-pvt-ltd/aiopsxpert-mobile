/**
 * Central runtime config for the mobile app.
 *
 * API_BASE_URL — MMS backend API.
 * IAM_BASE_URL — IAM authentication service.
 * MMS_APP_ID   — IAM application id the app logs in to (tokens are issued for it).
 *
 * Dev builds (__DEV__) talk to local servers; release builds talk to production.
 * Release values are compile-time constants on purpose: this bare React Native
 * app has no bundler step that injects `process.env.*`, so reading env vars
 * here shipped release builds with empty URLs. These are public endpoints and a
 * public client id — no secrets belong in this file.
 */
const PRODUCTION = {
  apiBaseUrl: 'https://api.aiopsxpert.com',
  iamBaseUrl: 'https://auth.aiagentechx.com',
} as const;

const DEVELOPMENT = {
  apiBaseUrl: 'http://192.168.1.5:3333',
  iamBaseUrl: 'http://192.168.1.5:8001',
} as const;

const ENDPOINTS = __DEV__ ? DEVELOPMENT : PRODUCTION;

export const API_BASE_URL: string = ENDPOINTS.apiBaseUrl;

export const IAM_BASE_URL: string = ENDPOINTS.iamBaseUrl;

export const MMS_APP_ID = 'ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50';

/**
 * DEV_MOCK_AUTH — only active in development builds (__DEV__ === true).
 *
 * The API accepts any token in dev when IAM_JWKS_URL is unset
 * (IamTokenVerifier falls back to unsigned decode). So the token
 * value does not need to be cryptographically valid locally.
 *
 * To use a proper signed token locally:
 *   1. cd <AIOpsXpert backend repo root>
 *   2. node -e "const {generateDemoToken}=require('./libs/auth/src/demo-token'); console.log(generateDemoToken())"
 *   3. Set DEV_AUTH_TOKEN in your shell or a .env.local (not committed).
 *
 * These values are dev-only defaults — never shipped in production builds.
 */
export const DEV_MOCK_AUTH = null;
