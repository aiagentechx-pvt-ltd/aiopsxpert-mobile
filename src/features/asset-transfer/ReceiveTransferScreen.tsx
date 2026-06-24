import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { AssetTransfer, fetchTransferHistory, receiveTransfer } from '../../api/asset-transfer';

interface Props {
  navigation: { goBack: () => void };
  route: { params: { assetId: string; assetName?: string } };
}

/**
 * Mobile receive-transfer screen.
 *
 * Used when an asset arrives at a destination site or returns from vendor repair.
 * Shows pending transfers (status != received) and lets the receiving technician
 * acknowledge custody with optional notes — completing the ISO 17025 chain.
 */
export function ReceiveTransferScreen({ navigation, route }: Props) {
  const { assetId, assetName } = route.params;
  const [pending, setPending] = useState<AssetTransfer[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await fetchTransferHistory(assetId);
      setPending(all.filter((t) => t.status !== 'received'));
    } catch (err: any) {
      Alert.alert('Could not load transfers', err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  }, [assetId]);

  useEffect(() => {
    load();
  }, [load]);

  const onReceive = async (transfer: AssetTransfer) => {
    setBusyId(transfer.id);
    try {
      await receiveTransfer(assetId, transfer.id, notes[transfer.id]);
      await load();
      Alert.alert('Transfer received', 'Chain of custody recorded.');
    } catch (err: any) {
      Alert.alert('Failed to mark received', err?.message ?? String(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <TouchableOpacity style={styles.backBtn} onPress={navigation.goBack}>
        <Text style={styles.backTxt}>← Back</Text>
      </TouchableOpacity>
      <Text style={styles.heading}>Receive transfer</Text>
      <Text style={styles.subheading}>{assetName ?? assetId}</Text>

      {loading && <ActivityIndicator style={{ marginTop: 24 }} />}
      {!loading && pending.length === 0 && (
        <Text style={styles.empty}>No pending transfers for this asset.</Text>
      )}

      {pending.map((t) => (
        <View key={t.id} style={styles.card}>
          <Text style={styles.cardId}>{t.id.slice(0, 8)}</Text>
          <Text style={styles.row}>From: {t.fromSiteId}</Text>
          <Text style={styles.row}>To: {t.toSiteId}</Text>
          <Text style={styles.row}>Reason: {t.reason}</Text>
          <Text style={styles.row}>Status: {t.status}</Text>
          <Text style={styles.row}>Sent: {new Date(t.transferredAt).toLocaleString()}</Text>

          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            style={styles.input}
            value={notes[t.id] ?? ''}
            onChangeText={(v) => setNotes({ ...notes, [t.id]: v })}
            placeholder="Condition on arrival, missing parts, …"
            multiline
          />

          <TouchableOpacity
            style={[styles.btn, busyId === t.id && styles.btnDisabled]}
            disabled={busyId === t.id}
            onPress={() => onReceive(t)}
          >
            <Text style={styles.btnText}>{busyId === t.id ? 'Saving…' : 'Mark received'}</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  backBtn: { paddingVertical: 4 },
  backTxt: { color: '#0ea5e9', fontSize: 14 },
  heading: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 8 },
  subheading: { fontSize: 13, color: '#64748b', marginTop: 2, marginBottom: 16 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 32 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  cardId: { fontFamily: 'Courier', color: '#94a3b8', marginBottom: 6 },
  row: { fontSize: 13, color: '#334155', marginBottom: 2 },
  label: { fontSize: 12, color: '#64748b', marginTop: 10, marginBottom: 4 },
  input: {
    borderColor: '#e2e8f0',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 48,
    textAlignVertical: 'top',
  },
  btn: {
    marginTop: 12,
    backgroundColor: '#0ea5e9',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#ffffff', fontWeight: '600' },
});
