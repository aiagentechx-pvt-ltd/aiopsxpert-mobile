import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { fetchRecords } from '../../api/calibration';
import { CalibrationRecord } from '../../types/domain';

export const CalibrationHistoryScreen = ({ route }: any) => {
  const { assetId } = route.params;
  const [records, setRecords] = useState<CalibrationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRecords();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRecords = async () => {
    setLoading(true);
    try {
      const data = await fetchRecords({ assetId });
      setRecords(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const renderRecord = ({ item }: { item: CalibrationRecord }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.date}>{new Date(item.calibratedAt).toLocaleDateString()}</Text>
        <View style={[styles.resultBadge, { backgroundColor: item.result === 'pass' ? '#10b98120' : '#ef444420' }]}>
          <Text style={[styles.resultText, { color: item.result === 'pass' ? '#10b981' : '#ef4444' }]}>
            {item.result.toUpperCase()}
          </Text>
        </View>
      </View>

      <Text style={styles.tech}>Technician: {item.calibratedBy}</Text>
      <Text style={styles.standard}>Standard: {item.referenceStandard}</Text>

      <View style={styles.measurements}>
        <View style={styles.measureItem}>
          <Text style={styles.measureLabel}>Expected</Text>
          <Text style={styles.measureValue}>{item.expectedValue ?? 'N/A'}</Text>
        </View>
        <View style={styles.measureItem}>
          <Text style={styles.measureLabel}>Measured</Text>
          <Text style={styles.measureValue}>{item.measuredValue ?? 'N/A'}</Text>
        </View>
        <View style={styles.measureItem}>
          <Text style={styles.measureLabel}>Tolerance</Text>
          <Text style={styles.measureValue}>±{item.tolerance ?? 'N/A'}</Text>
        </View>
      </View>

      {item.notes ? (
        <View style={styles.notesContainer}>
          <Text style={styles.notesLabel}>Notes:</Text>
          <Text style={styles.notesText}>{item.notes}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Calibration History</Text>
      <Text style={styles.assetSub}>Asset: {assetId}</Text>

      <FlatList
        data={records}
        renderItem={renderRecord}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadRecords} tintColor="#38bdf8" />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No history found for this asset.</Text>
            </View>
          ) : null
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 4, marginTop: 40 },
  assetSub: { color: '#94a3b8', fontSize: 14, marginBottom: 20 },
  list: { paddingBottom: 20 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  date: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  resultBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  resultText: { fontSize: 10, fontWeight: 'bold' },
  tech: { color: '#e2e8f0', fontSize: 14, marginBottom: 4 },
  standard: { color: '#94a3b8', fontSize: 13, marginBottom: 12 },
  measurements: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  measureItem: { flex: 1, alignItems: 'center' },
  measureLabel: { color: '#64748b', fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 4 },
  measureValue: { color: '#38bdf8', fontSize: 14, fontWeight: 'bold' },
  notesContainer: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#334155' },
  notesLabel: { color: '#64748b', fontSize: 11, fontWeight: 'bold', marginBottom: 2 },
  notesText: { color: '#94a3b8', fontSize: 13 },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 14 },
});
