import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEV_MOCK_AUTH } from '../config';

export interface AuthContext {
  tenantId: string;
  userId: string;
  token: string;
  /** IAM role type from JWT claims: 'executor' | 'approver' | 'planner' | 'external' | etc. */
  role?: string;
  fullName?: string;
  email?: string;
  unitName?: string;
  /** Vendor/contractor identifier — populated only when role === 'external' */
  vendorId?: string;
  menuPermissions: any[];
}

const AUTH_KEY = '@mms_auth_context';

/**
 * Returns the current auth context from secure storage.
 *
 * In development (__DEV__): falls back to DEV_MOCK_AUTH from config/index.ts
 * when no stored context exists. The API accepts unsigned tokens in dev
 * (IamTokenVerifier uses unsafeDevDecode when IAM_JWKS_URL is unset).
 *
 * In production: throws if no auth context is stored — the caller must
 * redirect to the IAM login flow.
 */
export async function getAuthContext(): Promise<AuthContext> {
  try {
    const stored = await AsyncStorage.getItem(AUTH_KEY);
    if (stored) {
      return JSON.parse(stored) as AuthContext;
    }
  } catch {
    // Storage read failed; fall through to dev fallback or throw
  }

  if (__DEV__ && DEV_MOCK_AUTH) {
    return DEV_MOCK_AUTH;
  }

  throw new Error('No authentication context. Redirect to IAM login.');
}

export async function setAuthContext(context: AuthContext): Promise<void> {
  try {
    await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(context));
  } catch {
    // Non-fatal in dev; surface to error boundary in prod via getAuthContext throw
  }
}

export async function clearAuthContext(): Promise<void> {
  try {
    await AsyncStorage.removeItem(AUTH_KEY);
  } catch {
    // Best-effort; token expiry on next request will force re-auth
  }
}
