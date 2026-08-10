/**
 * Central runtime config for the mobile app.
 *
 * API_BASE_URL — MMS backend API.
 * IAM_BASE_URL — IAM authentication service.
 * In dev: point to local servers. In prod: override via CI/CD or secrets provider.
 */
export const API_BASE_URL: string = __DEV__
  ? 'http://192.168.1.5:3333'
  : (process.env.REACT_APP_API_URL ?? '');

export const IAM_BASE_URL: string = __DEV__
  ? 'http://192.168.1.5:8001'
  : (process.env.REACT_APP_IAM_URL ?? '');

export const MMS_APP_ID: string = process.env.REACT_APP_MMS_APP_ID ?? 'ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50';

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
