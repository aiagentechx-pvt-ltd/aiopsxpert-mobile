import { describe, expect, it } from 'vitest';
import { API_BASE_URL, IAM_BASE_URL, MMS_APP_ID } from './index';

/**
 * Vitest compiles with `__DEV__ = false` (vitest.config.ts), so these imports
 * resolve the RELEASE branch of src/config — the values a release APK ships with.
 *
 * Regression: release builds used to read `process.env.REACT_APP_*`, which no
 * bundler step fills in for this bare React Native app, so every release build
 * shipped with empty server URLs and could not log in or call the API.
 */
describe('release build config', () => {
  it('points the MMS API at production', () => {
    expect(API_BASE_URL).toBe('https://api.aiopsxpert.com');
  });

  it('points IAM at the production auth service', () => {
    expect(IAM_BASE_URL).toBe('https://auth.aiagentechx.com');
  });

  it('uses the MMS application id that IAM issues tokens for', () => {
    expect(MMS_APP_ID).toBe('ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50');
  });
});
