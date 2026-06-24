import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { fetchSchedules } from '../../api/calibration';
import { CalibrationSchedule } from '../../types/domain';

export const CalibrationListScreen = ({ navigation }: any) => {
  const [schedules, setSchedules] = useState<CalibrationSchedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSchedules();
  }, []);

  const loadSchedules = async () => {
    setLoading(true);
    try {
      const data = await fetchSchedules();
      setSchedules(data);
    } catch (error) {
      console.error(error);
      // Mock for demo
      setSchedules([
        {
          id: '1',
          assetId: 'PRESSURE-GAUGE-001',
          standardReference: 'ISO 17025',
          nextDueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
          intervalValue: 30,
          intervalType: 'days'
        } as any,
        {
          id: '2',
          assetId: 'TEMP-SENSOR-002',
          standardReference: 'NIST',
          nextDueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
          intervalValue: 90,
          intervalType: 'days'
        } as any
      ]);
    } finally {
      setLoading(false);
    }
  };

  const getStatusInfo = (dueDateStr: string) => {
    const dueDate = new Date(dueDateStr);
    const now = new Date();
    const diff = dueDate.getTime() - now.getTime();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

    if (diff < 0) return { label: 'OVERDUE', color: '#ef4444' };
    if (days <= 7) return { label: 'DUE SOON', color: '#f59e0b' };
    return { label: 'HEALTHY', color: '#10b981' };
  };

  const renderSchedule = ({ item }: { item: CalibrationSchedule }) => {
    const status = getStatusInfo(item.nextDueDate.toString());
    return (
      <TouchableOpacity 
        style={styles.card}
        onPress={() => navigation.navigate('RecordCalibration', { 
          assetId: item.assetId, 
          scheduleId: item.id,
          referenceStandard: item.standardReference
        })}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.assetId}>{item.assetId}</Text>
          <View style={[styles.statusBadge, { backgroundColor: status.color + '20' }]}>
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        <View style={styles.detailRow}>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Standard</Text>
            <Text style={styles.value}>{item.standardReference}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.label}>Interval</Text>
            <Text style={styles.value}>{item.intervalValue} {item.intervalType}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.dueLabel}>Next Due Date:</Text>
          <Text style={[styles.dueValue, { color: status.color }]}>
            {new Date(item.nextDueDate).toLocaleDateString()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Calibration Tasks</Text>
      
      <FlatList
        data={schedules}
        renderItem={renderSchedule}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadSchedules} tintColor="#38bdf8" />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No calibration tasks found.</Text>
            </View>
          ) : null
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 20, marginTop: 40 },
  list: { paddingBottom: 20 },
  card: { 
    backgroundColor: '#1e293b', 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155'
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  assetId: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusText: { fontSize: 10, fontWeight: 'bold' },
  detailRow: { flexDirection: 'row', marginBottom: 16 },
  detailItem: { flex: 1 },
  label: { color: '#64748b', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 4 },
  value: { color: '#e2e8f0', fontSize: 14, fontWeight: '600' },
  footer: { 
    borderTopWidth: 1, 
    borderTopColor: '#334155', 
    paddingTop: 12, 
    flexDirection: 'row', 
    justifyContent: 'space-between' 
  },
  dueLabel: { color: '#94a3b8', fontSize: 13 },
  dueValue: { fontSize: 14, fontWeight: 'bold' },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 14 }
});
