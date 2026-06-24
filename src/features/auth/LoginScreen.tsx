import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { IAM_BASE_URL } from '../../config';
import { getAuthContext, setAuthContext, AuthContext } from '../../api/auth-context';
import { getPersistentDeviceId } from '../../utils/device-id';
import { AuthenticationsClient } from '../../api/iam-client';

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

const DEVICE_ID_KEY = '@mms_device_id';

async function getPersistentDeviceId(): Promise<string> {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = generateUUID();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

interface Props {
  onAuthenticated: () => void;
}

type Tab = 'password' | 'otp';

function decodeBase64(str: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  str = String(str).replace(/=+$/, '');
  if (str.length % 4 === 1) {
    throw new Error('Invalid base64 string.');
  }
  for (
    let bc = 0, bs = 0, buffer, i = 0;
    (buffer = str.charAt(i++));
    ~buffer && ((bs = bc % 4 ? bs * 64 + buffer : buffer), bc++ % 4)
      ? (output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6))))
      : 0
  ) {
    buffer = chars.indexOf(buffer);
  }
  return output;
}

function decodeJwt(token: string): Record<string, unknown> {
  try {
    const payload = token.split('.')[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      decodeBase64(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch (e) {
    console.error('JWT Decode Error:', e);
    return {};
  }
}

function contextFromToken(accessToken: string): AuthContext {
  const c = decodeJwt(accessToken);
  return {
    token: accessToken,
    userId: String(c['user_id'] ?? c['id'] ?? c['sub'] ?? ''),
    tenantId: String(c['tenant_id'] ?? c['unitId'] ?? c['unit'] ?? ''),
    fullName: String(c['fullName'] ?? ''),
    email: String(c['email'] ?? ''),
    unitName: String(c['unit'] ?? ''),
    role: ((c['roles'] as string[]) ?? (c['role_types'] as string[]) ?? [])[0],
    menuPermissions: [], // populated via /my-menus API now
  };
}



export function LoginScreen({ onAuthenticated }: Props) {
  const [tab, setTab] = useState<Tab>('password');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [otpEmail, setOtpEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handlePasswordLogin() {
    setError('');
    setBusy(true);
    try {
      const deviceId = await getPersistentDeviceId();
      const res = await AuthenticationsClient.login(email, password, deviceId);
      if (!res.status || !res.data?.accessToken) throw new Error(res.message || 'Login failed');
      
      const ctx = contextFromToken(res.data.accessToken);

      // Fetch menus via dedicated API
      const menusRes = await AuthenticationsClient.getMyMenus(res.data.accessToken);
      if (menusRes.status && menusRes.data?.menuPermissions) {
        ctx.menuPermissions = menusRes.data.menuPermissions;
      }

      await setAuthContext(ctx);
      onAuthenticated();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Login failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendOtp() {
    setError('');
    setBusy(true);
    try {
      const res = await AuthenticationsClient.sendOtp(otpEmail);
      if (!res.status) throw new Error(res.message || 'Failed to send OTP');
      setOtpSent(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp() {
    setError('');
    setBusy(true);
    try {
      const deviceId = await getPersistentDeviceId();
      const res = await AuthenticationsClient.verifyOtp(otpEmail, otp, deviceId);
      if (!res.status || !res.data?.accessToken) throw new Error(res.message || 'Invalid OTP');
      
      const ctx = contextFromToken(res.data.accessToken);

      // Fetch menus via dedicated API
      const menusRes = await AuthenticationsClient.getMyMenus(res.data.accessToken);
      if (menusRes.status && menusRes.data?.menuPermissions) {
        ctx.menuPermissions = menusRes.data.menuPermissions;
      }

      await setAuthContext(ctx);
      onAuthenticated();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'OTP verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Brand */}
        <View style={styles.brand}>
          <View style={styles.logoBox}>
            <Text style={styles.logoText}>MMS</Text>
          </View>
          <Text style={styles.title}>AIAgentX MMS</Text>
          <Text style={styles.subtitle}>Sign in to your workspace</Text>
        </View>

        {/* Tab selector */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tab, tab === 'password' && styles.tabActive]}
            onPress={() => { setTab('password'); setError(''); }}
          >
            <Text style={[styles.tabText, tab === 'password' && styles.tabTextActive]}>Password</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'otp' && styles.tabActive]}
            onPress={() => { setTab('otp'); setError(''); }}
          >
            <Text style={[styles.tabText, tab === 'otp' && styles.tabTextActive]}>OTP</Text>
          </TouchableOpacity>
        </View>

        {/* Password form */}
        {tab === 'password' && (
          <View style={styles.form}>
            <Text style={styles.label}>Email or Username</Text>
            <TextInput
              style={styles.input}
              placeholder="you@company.com"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
              autoComplete="username"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={[styles.label, { marginTop: 14 }]}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor="#64748b"
              secureTextEntry
              autoComplete="current-password"
              value={password}
              onChangeText={setPassword}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.btn, busy && styles.btnDisabled]}
              onPress={handlePasswordLogin}
              disabled={busy}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign In</Text>}
            </TouchableOpacity>
          </View>
        )}

        {/* OTP form */}
        {tab === 'otp' && (
          <View style={styles.form}>
            {!otpSent ? (
              <>
                <Text style={styles.label}>Email or Username</Text>
                <TextInput
                  style={styles.input}
                  placeholder="you@company.com"
                  placeholderTextColor="#64748b"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={otpEmail}
                  onChangeText={setOtpEmail}
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <TouchableOpacity
                  style={[styles.btn, busy && styles.btnDisabled]}
                  onPress={handleSendOtp}
                  disabled={busy}
                >
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send OTP</Text>}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.hint}>OTP sent to {otpEmail}</Text>
                <Text style={styles.label}>One-Time Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="123456"
                  placeholderTextColor="#64748b"
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  value={otp}
                  onChangeText={setOtp}
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <TouchableOpacity
                  style={[styles.btn, busy && styles.btnDisabled]}
                  onPress={handleVerifyOtp}
                  disabled={busy}
                >
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify &amp; Sign In</Text>}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setOtpSent(false); setOtp(''); setError(''); }}>
                  <Text style={styles.link}>Use a different email</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        <Text style={styles.footer}>Secured by AIAgentX IAM · RS256 JWT</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#0f172a' },
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { alignItems: 'center', marginBottom: 32 },
  logoBox: {
    width: 56, height: 56, borderRadius: 16,
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  logoText: { color: '#6366f1', fontWeight: '900', fontSize: 14 },
  title: { color: '#f1f5f9', fontSize: 22, fontWeight: '700' },
  subtitle: { color: '#64748b', fontSize: 13, marginTop: 4 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 4,
    width: '100%',
    marginBottom: 24,
  },
  tab: {
    flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center',
  },
  tabActive: { backgroundColor: '#6366f1' },
  tabText: { color: '#64748b', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  form: { width: '100%' },
  label: { color: '#94a3b8', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: '#1e293b',
    borderWidth: 1, borderColor: '#334155',
    borderRadius: 10, padding: 13,
    color: '#f1f5f9', fontSize: 14,
  },
  error: {
    color: '#f87171',
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderRadius: 8, padding: 10,
    fontSize: 13, marginTop: 10,
  },
  btn: {
    backgroundColor: '#6366f1', borderRadius: 10,
    paddingVertical: 14, alignItems: 'center', marginTop: 20,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  hint: { color: '#94a3b8', fontSize: 13, marginBottom: 14 },
  link: {
    color: '#6366f1', fontSize: 12, textAlign: 'center',
    marginTop: 14, textDecorationLine: 'underline',
  },
  footer: { color: '#334155', fontSize: 11, marginTop: 40 },
});
