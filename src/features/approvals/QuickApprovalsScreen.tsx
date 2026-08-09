import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, TextInput, Alert,
} from 'react-native';
import { WorkRequestClient } from '../../api/work-order';
import { getAuthContext } from '../../api/auth-context';

const PRIORITY_COLOR: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#10b981',
};

const CATEGORY_LABEL: Record<string, string> = {
  breakdown: 'Breakdown',
  maintenance: 'Maintenance',
  inspection: 'Inspection',
  other: 'Other',
};

export const QuickApprovalsScreen = ({ navigation: _navigation }: any) => {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: string; title: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [userId, setUserId] = useState('');

  useEffect(() => {
    getAuthContext().then(a => setUserId(a.userId)).catch(() => {});
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await WorkRequestClient.getPending();
      setRequests(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load work requests', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAcknowledge = async (id: string) => {
    setActionLoading(id + '_ack');
    try {
      await WorkRequestClient.acknowledge(id, userId);
      setRequests(prev => prev.filter(r => r.id !== id));
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Acknowledge failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModal) {return;}
    if (!rejectReason.trim()) {
      Alert.alert('Required', 'Please enter a rejection reason.');
      return;
    }
    setActionLoading(rejectModal.id + '_rej');
    try {
      await WorkRequestClient.reject(rejectModal.id, userId, rejectReason.trim());
      setRequests(prev => prev.filter(r => r.id !== rejectModal.id));
      setRejectModal(null);
      setRejectReason('');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Rejection failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleConvert = async (id: string, title: string) => {
    Alert.alert(
      'Convert to Work Order',
      `Convert "${title}" to a work order?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Convert',
          onPress: async () => {
            setActionLoading(id + '_conv');
            try {
              await WorkRequestClient.convertToWO(id);
              setRequests(prev => prev.filter(r => r.id !== id));
            } catch (e: any) {
              Alert.alert('Error', e?.message ?? 'Conversion failed');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ],
    );
  };

  const renderRequest = ({ item }: any) => {
    const priorityColor = PRIORITY_COLOR[item.priority] ?? '#64748b';
    const isActing = actionLoading?.startsWith(item.id);

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.priorityDot, { backgroundColor: priorityColor }]} />
          <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
          <View style={[styles.categoryBadge, { borderColor: priorityColor + '40' }]}>
            <Text style={[styles.categoryText, { color: priorityColor }]}>
              {(CATEGORY_LABEL[item.category] ?? item.category ?? '').toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.description} numberOfLines={2}>{item.description}</Text>

        <View style={styles.meta}>
          {item.requestedBy && (
            <Text style={styles.metaText}>Raised by: <Text style={styles.metaValue}>{item.requestedBy}</Text></Text>
          )}
          {item.assetId && (
            <Text style={styles.metaText}>Asset: <Text style={styles.metaValue}>#{item.assetId.slice(0, 8)}</Text></Text>
          )}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.ackBtn]}
            onPress={() => handleAcknowledge(item.id)}
            disabled={!!isActing}
          >
            {actionLoading === item.id + '_ack'
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.actionBtnText}>Acknowledge</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.convertBtn]}
            onPress={() => handleConvert(item.id, item.title)}
            disabled={!!isActing}
          >
            {actionLoading === item.id + '_conv'
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.actionBtnText}>→ Work Order</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.rejectBtn]}
            onPress={() => setRejectModal({ id: item.id, title: item.title })}
            disabled={!!isActing}
          >
            <Text style={[styles.actionBtnText, { color: '#ef4444' }]}>Reject</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {return <View style={styles.center}><ActivityIndicator color="#6366f1" /></View>;}

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Quick Approvals</Text>
        {requests.length > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{requests.length}</Text>
          </View>
        )}
      </View>

      <FlatList
        data={requests}
        renderItem={renderRequest}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#6366f1']} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>✓</Text>
            <Text style={styles.emptyTitle}>All clear</Text>
            <Text style={styles.emptyText}>No pending work requests.</Text>
          </View>
        }
      />

      <Modal visible={!!rejectModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject Request</Text>
            <Text style={styles.modalSubtitle} numberOfLines={2}>{rejectModal?.title}</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Enter rejection reason..."
              placeholderTextColor="#64748b"
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.rejectBtn, { flex: 1 }]}
                onPress={() => { setRejectModal(null); setRejectReason(''); }}
              >
                <Text style={[styles.actionBtnText, { color: '#94a3b8' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { flex: 2, backgroundColor: '#ef4444' }]}
                onPress={handleReject}
                disabled={!!actionLoading}
              >
                {actionLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={styles.actionBtnText}>Confirm Reject</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20, marginTop: 40 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  countBadge: { backgroundColor: '#6366f1', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  countBadgeText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  list: { paddingBottom: 20 },
  card: { backgroundColor: '#1e293b', borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: '#334155' },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  priorityDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  cardTitle: { flex: 1, color: '#fff', fontSize: 15, fontWeight: 'bold', lineHeight: 20 },
  categoryBadge: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  categoryText: { fontSize: 9, fontWeight: 'bold', letterSpacing: 0.5 },
  description: { color: '#94a3b8', fontSize: 13, marginBottom: 10, lineHeight: 18 },
  meta: { gap: 2, marginBottom: 12 },
  metaText: { color: '#64748b', fontSize: 11 },
  metaValue: { color: '#cbd5e1', fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center', minHeight: 40 },
  ackBtn: { backgroundColor: '#10b98120', borderWidth: 1, borderColor: '#10b98140' },
  convertBtn: { backgroundColor: '#6366f120', borderWidth: 1, borderColor: '#6366f140' },
  rejectBtn: { backgroundColor: '#ef444410', borderWidth: 1, borderColor: '#ef444430' },
  actionBtnText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  emptyContainer: { padding: 60, alignItems: 'center' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { color: '#10b981', fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  emptyText: { color: '#64748b', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#1e293b', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  modalSubtitle: { color: '#94a3b8', fontSize: 13 },
  reasonInput: { backgroundColor: '#0f172a', borderRadius: 12, padding: 14, color: '#fff', fontSize: 14, borderWidth: 1, borderColor: '#334155', minHeight: 80 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
