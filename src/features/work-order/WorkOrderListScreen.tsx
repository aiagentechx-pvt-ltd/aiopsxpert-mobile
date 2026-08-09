import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { TaskClient, WorkOrderClient } from '../../api/work-order';
import { getAuthContext } from '../../api/auth-context';

export const WorkOrderListScreen = ({ navigation }: any) => {
  const [allTasks, setAllTasks] = useState<any[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [isVendor, setIsVendor] = useState(false);

  useEffect(() => {
    loadTasks();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    filterTasks();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, allTasks]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const auth = await getAuthContext();
      const isExternalVendor = auth.role === 'external';
      setIsVendor(isExternalVendor);

      let res: any;
      if (isExternalVendor && auth.vendorId) {
        res = await WorkOrderClient.listByVendor(auth.vendorId);
      } else {
        res = await TaskClient.getAssignedTasks(auth.userId);
      }
      setAllTasks(Array.isArray(res) ? res : (res.tasks || []));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const filterTasks = () => {
    if (activeTab === 'all') {
      setFilteredTasks(allTasks);
    } else {
      setFilteredTasks(allTasks.filter(t => t.workOrderType === activeTab));
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'assigned': return '#6366f1';
      case 'in_progress': return '#f59e0b';
      case 'completed': return '#10b981';
      case 'waiting_for_parts': return '#8b5cf6';
      case 'unable_to_fix': return '#ef4444';
      default: return '#64748b';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return '#ef4444';
      case 'high': return '#f97316';
      case 'medium': return '#f59e0b';
      default: return '#64748b';
    }
  };

  const renderTask = ({ item }: any) => (
    <TouchableOpacity 
      style={styles.taskCard}
      onPress={() => navigation.navigate('TaskExecution', { taskId: item.id, task: item })}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>{item.status.replace(/_/g, ' ').toUpperCase()}</Text>
        </View>
        <View style={[styles.typeBadge, { backgroundColor: item.workOrderType === 'breakdown' ? '#ef444420' : '#10b98120' }]}>
          <Text style={[styles.typeText, { color: item.workOrderType === 'breakdown' ? '#ef4444' : '#10b981' }]}>
            {(item.workOrderType || item.type || 'N/A').toUpperCase()}
          </Text>
        </View>
      </View>

      <Text style={styles.taskName}>{item.name}</Text>
      {item.workOrderTitle && <Text style={styles.woTitle}>{item.workOrderTitle}</Text>}
      <Text style={styles.woId}>WO: #{(item.workOrderId || '').slice(0, 8)}</Text>

      <View style={styles.detailRow}>
        {item.workOrderCreatedBy && (
          <View style={styles.detailChip}>
            <Text style={styles.detailLabel}>Raised by</Text>
            <Text style={styles.detailValue}>{item.workOrderCreatedBy}</Text>
          </View>
        )}
        {item.workOrderPriority && (
          <View style={[styles.detailChip, { borderColor: getPriorityColor(item.workOrderPriority) + '50' }]}>
            <Text style={styles.detailLabel}>Priority</Text>
            <Text style={[styles.detailValue, { color: getPriorityColor(item.workOrderPriority) }]}>
              {item.workOrderPriority.toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      {item.contractNumber && (
        <View style={styles.contractChip}>
          <Text style={styles.contractText}>Contract: {item.contractNumber}</Text>
        </View>
      )}
      <View style={styles.footer}>
        <Text style={styles.slaText}>SLA: {item.slaMinutes} min</Text>
        {item.slaBreached && <Text style={styles.breachedText}>⚠ BREACHED</Text>}
      </View>
    </TouchableOpacity>
  );

  const Tab = ({ label, id }: { label: string, id: string }) => (
    <TouchableOpacity 
      style={[styles.tab, activeTab === id && styles.activeTab]}
      onPress={() => setActiveTab(id)}
    >
      <Text style={[styles.tabText, activeTab === id && styles.activeTabText]}>{label}</Text>
    </TouchableOpacity>
  );

  if (loading && allTasks.length === 0) return <View style={styles.center}><ActivityIndicator color="#6366f1" /></View>;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>{isVendor ? 'Contract Work Orders' : 'My Tasks'}</Text>
        {isVendor && (
          <View style={styles.vendorBadge}>
            <Text style={styles.vendorBadgeText}>VENDOR</Text>
          </View>
        )}
      </View>

      <View style={styles.tabContainer}>
        <Tab label="All" id="all" />
        <Tab label="Breakdown" id="breakdown" />
        <Tab label="Preventive" id="maintenance" />
        {isVendor && <Tab label="Contract" id="contract" />}
      </View>

      <FlatList
        data={filteredTasks}
        renderItem={renderTask}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTasks(); }} colors={['#6366f1']} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No tasks found in this category.</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 40, gap: 10 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  vendorBadge: { backgroundColor: '#f59e0b20', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: '#f59e0b50' },
  vendorBadgeText: { color: '#f59e0b', fontSize: 10, fontWeight: 'bold', letterSpacing: 0.5 },
  tabContainer: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  tab: { 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 20, 
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155'
  },
  activeTab: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  tabText: { color: '#94a3b8', fontSize: 12, fontWeight: 'bold' },
  activeTabText: { color: '#fff' },
  list: { paddingBottom: 20 },
  taskCard: { 
    backgroundColor: '#1e293b', 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155'
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  statusBadge: { 
    paddingHorizontal: 8, 
    paddingVertical: 4, 
    borderRadius: 6,
  },
  statusText: { fontSize: 10, fontWeight: 'bold' },
  typeBadge: { 
    paddingHorizontal: 8, 
    paddingVertical: 4, 
    borderRadius: 6,
  },
  typeText: { fontSize: 10, fontWeight: 'bold' },
  taskName: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 2 },
  woTitle: { color: '#94a3b8', fontSize: 13, marginBottom: 2 },
  woId: { color: '#64748b', fontSize: 11, fontStyle: 'italic', marginBottom: 8 },
  detailRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  detailChip: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155'
  },
  detailLabel: { color: '#64748b', fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { color: '#e2e8f0', fontSize: 12, fontWeight: '600', marginTop: 2 },
  contractChip: { backgroundColor: '#f59e0b10', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: '#f59e0b30', marginBottom: 8, alignSelf: 'flex-start' },
  contractText: { color: '#f59e0b', fontSize: 10, fontWeight: '600' },
  footer: { marginTop: 4, borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  slaText: { color: '#f59e0b', fontSize: 12, fontWeight: 'bold' },
  breachedText: { color: '#ef4444', fontSize: 11, fontWeight: 'bold' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#64748b', fontSize: 14 }
});
