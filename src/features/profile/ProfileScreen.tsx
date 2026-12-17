import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, DeviceEventEmitter } from 'react-native';
import { getAuthContext, clearAuthContext, AuthContext as IAuthContext } from '../../api/auth-context';
import { User, LogOut, RefreshCw } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';

export function ProfileScreen() {
  const navigation = useNavigation<any>();
  const [auth, setAuth] = useState<IAuthContext | null>(null);

  useEffect(() => {
    getAuthContext().then(setAuth).catch(console.error);
  }, []);

  const handleLogout = async () => {
    await clearAuthContext();
    DeviceEventEmitter.emit('app_logout');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <User color="#94a3b8" size={48} />
        </View>
        <Text style={styles.title}>{auth?.fullName || 'My Profile'}</Text>
        <Text style={styles.subtitle}>{auth?.email || ''}</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Unit / Site:</Text>
          <Text style={styles.value}>{auth?.unitName || 'N/A'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Role:</Text>
          <Text style={styles.value}>{auth?.role || 'N/A'}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.syncBtn} onPress={() => navigation.navigate('Settings')}>
        <RefreshCw color="#f8fafc" size={20} />
        <Text style={styles.logoutText}>Offline Sync</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <LogOut color="#fff" size={20} />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 24,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  label: {
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '500',
  },
  value: {
    fontSize: 14,
    color: '#f8fafc',
    fontWeight: '600',
  },
  syncBtn: {
    backgroundColor: '#1e293b',
    flexDirection: 'row',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  logoutBtn: {
    backgroundColor: '#ef4444',
    flexDirection: 'row',
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});
