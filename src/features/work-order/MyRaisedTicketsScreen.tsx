import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { WorkOrderClient } from '../../api/work-order';
import { getAuthContext } from '../../api/auth-context';

const STATUS_COLORS: Record<string, string> = {
  draft: '#64748b',
  created: '#3b82f6',
  assigned: '#8b5cf6',
  in_progress: '#f59e0b',
  paused: '#94a3b8',
  completed: '#10b981',
  approved: '#059669',
  cancelled: '#ef4444',
  reopened: '#f97316',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: '#64748b',
  medium: '#3b82f6',
  high: '#f59e0b',
  critical: '#ef4444',
};

export const MyRaisedTicketsScreen = ({ navigation }: any) => {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const auth = await getAuthContext();
      const data = await WorkOrderClient.listByCreator(auth.userId);
      setTickets(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load raised tickets', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTickets();
  };

  const getItemLayout = (_data: any, index: number) => ({
    length: 130,
    offset: 130 * index,
    index,
  });

  const renderTicket = ({ item }: { item: any }) => {
    const statusColor = STATUS_COLORS[item.status] ?? '#64748b';
    const priorityColor = PRIORITY_COLORS[item.priority] ?? '#64748b';
    const createdDate = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => {
          if (item.status === 'completed' || item.status === 'approved') {
            navigation.navigate('ReviewScreen', { workOrderId: item.id, workOrder: item });
          }
        }}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title || `WO-${item.id.slice(0, 8)}`}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '20', borderColor: statusColor }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>
              {(item.status || '').replace(/_/g, ' ').toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.metaRow}>
            <View style={[styles.priorityDot, { backgroundColor: priorityColor }]} />
            <Text style={styles.metaText}>{(item.priority || '').toUpperCase()}</Text>
            <Text style={styles.metaSeparator}>•</Text>
            <Text style={styles.metaText}>{item.type || 'breakdown'}</Text>
            <Text style={styles.metaSeparator}>•</Text>
            <Text style={styles.metaText}>{createdDate}</Text>
          </View>

          {item.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.footerText}>
            Progress: {item.progressPercentage ?? 0}%
          </Text>
          {item.reassignmentCount > 0 && (
            <Text style={styles.reassignBadge}>
              ↻ {item.reassignmentCount} reassign{item.reassignmentCount > 1 ? 's' : ''}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>Loading your tickets...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>My Raised Tickets</Text>
      <Text style={styles.subHeader}>{tickets.length} ticket{tickets.length !== 1 ? 's' : ''}</Text>

      <FlatList
        data={tickets}
        keyExtractor={(item) => item.id}
        renderItem={renderTicket}
        getItemLayout={getItemLayout}
        contentContainerStyle={tickets.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={styles.emptyTitle}>No Tickets Yet</Text>
            <Text style={styles.emptySubtitle}>
              You haven't raised any breakdown tickets. Use the Report tab to raise one.
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: 50,
  },
  center: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
    fontSize: 14,
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    paddingHorizontal: 20,
  },
  subHeader: {
    fontSize: 14,
    color: '#94a3b8',
    paddingHorizontal: 20,
    marginBottom: 16,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
    marginRight: 10,
  },
  statusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  cardBody: {
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  metaText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  metaSeparator: {
    color: '#475569',
    marginHorizontal: 6,
  },
  description: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 10,
  },
  footerText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  reassignBadge: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: 'bold',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtitle: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
