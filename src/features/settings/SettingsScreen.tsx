import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { getPendingEvents, saveQueue } from '../../offline/event-store/offline-store';
import { syncPendingEvents } from '../../offline/sync-engine/sync-engine';
import { useNavigation } from '@react-navigation/native';

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const [pendingCount, setPendingCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadStats = async () => {
    const queue = await getPendingEvents();
    setPendingCount(queue.filter(e => e.syncStatus === 'pending').length);
    setFailedCount(queue.filter(e => e.syncStatus === 'failed').length);
  };

  useEffect(() => {
    loadStats();
    const interval = setInterval(loadStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleForceSync = async () => {
    setIsSyncing(true);
    try {
      const result = await syncPendingEvents();
      Alert.alert('Sync Complete', `Successfully synced ${result.synced} events. Failed: ${result.failed}`);
    } catch (error: any) {
      Alert.alert('Sync Error', error.message || 'An unknown error occurred during sync');
    } finally {
      setIsSyncing(false);
      loadStats();
    }
  };

  const handleClearFailed = async () => {
    Alert.alert(
      'Clear Failed Events',
      'Are you sure you want to permanently delete all failed events? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            // Re-fetch all, keep only pending, remove failed.
            const { getQueue } = await import('../../offline/event-store/offline-store');
            const queue = await getQueue();
            const nonFailed = queue.filter(e => e.syncStatus !== 'failed');
            await saveQueue(nonFailed);
            loadStats();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.statsCard}>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Pending Events:</Text>
          <Text style={styles.statValue}>{pendingCount}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Failed Events:</Text>
          <Text style={[styles.statValue, failedCount > 0 && { color: '#ef4444' }]}>{failedCount}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.button, isSyncing && styles.buttonDisabled]}
        onPress={handleForceSync}
        disabled={isSyncing}
      >
        {isSyncing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Force Sync Now</Text>
        )}
      </TouchableOpacity>

      {failedCount > 0 && (
        <TouchableOpacity style={styles.clearButton} onPress={handleClearFailed}>
          <Text style={styles.clearButtonText}>Clear Failed Events</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.conflictsButton} onPress={() => navigation.navigate('ConflictResolution')}>
        <Text style={styles.conflictsButtonText}>Resolve Sync Conflicts</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f3f4f6',
  },
  statsCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  statLabel: {
    fontSize: 16,
    color: '#4b5563',
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111827',
  },
  button: {
    backgroundColor: '#2563eb',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonDisabled: {
    backgroundColor: '#93c5fd',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  clearButton: {
    backgroundColor: '#fee2e2',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: 'bold',
  },
  conflictsButton: {
    marginTop: 12,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  conflictsButtonText: {
    color: '#2563eb',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
