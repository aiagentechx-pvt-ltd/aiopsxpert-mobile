import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { getPendingEvents, getConflicts } from '../../offline/event-store/offline-store';
import { useFocusEffect } from '@react-navigation/native';

export const SyncStatusIndicator = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [conflictCount, setConflictCount] = useState(0);

  const checkStatus = async () => {
    const netInfo = await NetInfo.fetch();
    setIsOnline(!!netInfo.isConnected && !!netInfo.isInternetReachable);
    const pending = await getPendingEvents();
    setPendingCount(pending.length);
    const conflicts = await getConflicts();
    setConflictCount(conflicts.length);
  };

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(!!state.isConnected && !!state.isInternetReachable);
    });
    return () => unsubscribe();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      checkStatus();
      const interval = setInterval(checkStatus, 10000); // Check every 10s
      return () => clearInterval(interval);
    }, [])
  );

  let statusColor = '#10b981'; // Green (Online, 0 pending)
  if (!isOnline) {
    statusColor = '#ef4444'; // Red (Offline)
  } else if (conflictCount > 0) {
    statusColor = '#dc2626'; // Deeper red — conflicts need user action
  } else if (pendingCount > 0) {
    statusColor = '#f59e0b'; // Amber (Online, pending items)
  }

  return (
    <TouchableOpacity onPress={checkStatus} style={styles.container}>
      <View style={[styles.dot, { backgroundColor: statusColor }]} />
      {conflictCount > 0 && (
        <View style={[styles.badge, styles.conflictBadge]}>
          <Text style={styles.badgeText}>!{conflictCount}</Text>
        </View>
      )}
      {conflictCount === 0 && pendingCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{pendingCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    minWidth: 16,
    paddingHorizontal: 3,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conflictBadge: {
    backgroundColor: '#dc2626',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
