import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getConflicts, markSynced, moveToDLQ, type OfflineEvent } from '../../offline/event-store/offline-store';
import { apiFetch } from '../../api/work-order';

type Decision = 'server' | 'local' | 'force';

interface ResolveBody {
  decision: Decision;
  reason?: string;
  serverState: Record<string, unknown>;
  localState: Record<string, unknown>;
}

/**
 * 3-way conflict resolution screen.
 *
 * Renders one row per offline event whose sync attempt returned 409. The
 * server's canonical state is shown next to the local change; the user
 * picks: keep server, keep mine, or force overwrite. Force requires a
 * non-empty reason — both the UI and the server enforce that.
 *
 * Each decision POSTs to `/sync/conflicts/:id/resolve` which appends a row
 * to `conflict_resolution_log`. After a successful POST the offline event
 * is marked synced (or DLQ'd if the user picked "keep server" and abandoned
 * the local change).
 */
export const ConflictResolutionScreen: React.FC = () => {
  const [conflicts, setConflicts] = useState<OfflineEvent[]>([]);
  const [activeConflict, setActiveConflict] = useState<OfflineEvent | null>(null);
  const [forceReason, setForceReason] = useState('');

  const refresh = useCallback(async () => {
    const rows = await getConflicts();
    setConflicts(rows);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const resolve = useCallback(
    async (event: OfflineEvent, decision: Decision, reason?: string) => {
      if (decision === 'force' && (!reason || reason.trim().length === 0)) {
        Alert.alert('Reason required', 'A force overwrite needs a written reason.');
        return;
      }
      const body: ResolveBody = {
        decision,
        reason,
        serverState: event.conflict?.serverState ?? {},
        localState: (event.payload as Record<string, unknown>) ?? {},
      };
      try {
        await apiFetch(`/sync/conflicts/${event.id}/resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (decision === 'server') {
          await moveToDLQ(event.id, 'User accepted server state; local change abandoned');
        } else {
          await markSynced(event.id);
        }
        setActiveConflict(null);
        setForceReason('');
        await refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'unknown error';
        Alert.alert('Resolution failed', msg);
      }
    },
    [refresh],
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sync conflicts ({conflicts.length})</Text>
      <FlatList
        data={conflicts}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.type}</Text>
            <Text style={styles.muted}>{item.conflict?.message ?? 'Server has a newer version'}</Text>
            <View style={styles.diffRow}>
              <View style={styles.diffCol}>
                <Text style={styles.label}>Server</Text>
                <Text style={styles.code}>{JSON.stringify(item.conflict?.serverState ?? {}, null, 2)}</Text>
              </View>
              <View style={styles.diffCol}>
                <Text style={styles.label}>Your change</Text>
                <Text style={styles.code}>{JSON.stringify(item.payload, null, 2)}</Text>
              </View>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.btn, styles.btnNeutral]} onPress={() => resolve(item, 'server')}>
                <Text style={styles.btnText}>Accept server</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={() => resolve(item, 'local')}>
                <Text style={styles.btnText}>Keep mine</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, styles.btnDanger]} onPress={() => setActiveConflict(item)}>
                <Text style={styles.btnText}>Force overwrite</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.muted}>No conflicts. You're all caught up.</Text>}
      />

      <Modal visible={!!activeConflict} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Why force overwrite?</Text>
            <Text style={styles.muted}>
              The server's version will be discarded. This reason will be recorded in the audit log.
            </Text>
            <TextInput
              style={styles.input}
              multiline
              placeholder="e.g. Server data was overwritten by a stale offline submit; my change is correct."
              value={forceReason}
              onChangeText={setForceReason}
            />
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.btnNeutral]}
                onPress={() => {
                  setActiveConflict(null);
                  setForceReason('');
                }}
              >
                <Text style={styles.btnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.btnDanger]}
                onPress={() => activeConflict && resolve(activeConflict, 'force', forceReason)}
              >
                <Text style={styles.btnText}>Force overwrite</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  card: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, padding: 12, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  muted: { color: '#6b7280', marginBottom: 8 },
  diffRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  diffCol: { flex: 1, backgroundColor: '#f9fafb', padding: 8, borderRadius: 6 },
  label: { fontSize: 12, color: '#374151', fontWeight: '600', marginBottom: 4 },
  code: { fontFamily: 'Courier', fontSize: 11, color: '#111827' },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' },
  btn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 },
  btnText: { color: '#fff', fontWeight: '600' },
  btnPrimary: { backgroundColor: '#2563eb' },
  btnNeutral: { backgroundColor: '#6b7280' },
  btnDanger: { backgroundColor: '#dc2626' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 16 },
  modal: { backgroundColor: '#fff', borderRadius: 8, padding: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    padding: 8,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
});
