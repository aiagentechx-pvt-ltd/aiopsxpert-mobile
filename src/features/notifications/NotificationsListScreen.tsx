import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { InAppNotification, NotificationClient } from '../../api/notification-client';
import { targetTabForNotification } from './notification-target';

/**
 * Notification centre: the signed-in user's unread in-app notifications from
 * the MMS API. Reloads whenever the tab gains focus and on pull-to-refresh.
 * Tapping one marks it read (it leaves the unread list) and opens its tab when
 * the user has access to it.
 */
export const NotificationsListScreen = ({ navigation }: any) => {
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setNotifications(await NotificationClient.listUnread());
    } catch {
      setError('Could not load notifications. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const onOpen = async (item: InAppNotification) => {
    try {
      await NotificationClient.markRead(item.id);
      setNotifications((current) => current.filter((n) => n.id !== item.id));
    } catch {
      setError('Could not mark the notification as read.');
    }
    const tabs: string[] = navigation.getState?.()?.routeNames ?? [];
    const target = targetTabForNotification(item.type, tabs);
    if (target) {navigation.navigate(target);}
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Notification Center</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => onOpen(item)}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>{item.type.replace(/_/g, ' ').toUpperCase()}</Text>
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
            {item.sentAt ? (
              <Text style={styles.timestamp}>{new Date(item.sentAt).toLocaleString()}</Text>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={error ? null : <Text style={styles.empty}>No new notifications</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { marginBottom: 25, marginTop: 40 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  error: { color: '#f87171', marginBottom: 12 },
  card: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  typeBadge: { backgroundColor: '#6366f120', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginBottom: 8 },
  typeText: { color: '#6366f1', fontSize: 10, fontWeight: 'bold' },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  cardBody: { color: '#94a3b8', fontSize: 14, lineHeight: 20 },
  timestamp: { color: '#64748b', fontSize: 10, marginTop: 10, textAlign: 'right' },
  empty: { color: '#94a3b8', textAlign: 'center', marginTop: 100 },
});
