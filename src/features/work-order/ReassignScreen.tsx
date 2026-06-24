import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { TaskClient, WorkforceClient } from '../../api/work-order';
import { getAuthContext } from '../../api/auth-context';

const STATUS_COLORS: Record<string, string> = {
  unable_to_fix: '#ef4444',
  assigned: '#8b5cf6',
  in_progress: '#f59e0b',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: '#64748b',
  medium: '#3b82f6',
  high: '#f59e0b',
  critical: '#ef4444',
};

interface Worker {
  id: string;
  name: string;
  role: string;
  skills: string[];
  skillLevel: number;
}

export const ReassignScreen = ({ navigation }: any) => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [reassignReason, setReassignReason] = useState('');
  const [reassigning, setReassigning] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [tasksData, workersData] = await Promise.all([
        TaskClient.getUnableToFix(),
        WorkforceClient.getEligibleWorkers(),
      ]);
      setTasks(Array.isArray(tasksData) ? tasksData : []);
      setWorkers(Array.isArray(workersData) ? workersData : []);
    } catch (e) {
      console.error('Failed to load reassignment data', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleReassign = async () => {
    if (!selectedTask || !selectedWorker) return;
    if (!reassignReason.trim()) {
      Alert.alert('Reason Required', 'Please provide a reason for the reassignment.');
      return;
    }

    setReassigning(true);
    try {
      const auth = await getAuthContext();
      await TaskClient.reassign(selectedTask.id, {
        byUserId: auth.userId,
        expectedVersion: selectedTask.version || 1,
        reason: reassignReason.trim(),
        cause: 'unable_to_fix',
        supervisorTriggered: true,
        targetUserId: selectedWorker.id,
      });
      
      Alert.alert('Success', `Task reassigned to ${selectedWorker.name}`);
      setSelectedTask(null);
      setSelectedWorker(null);
      setReassignReason('');
      loadData();
    } catch (e: any) {
      Alert.alert('Reassignment Failed', e.message || 'Could not reassign task');
    } finally {
      setReassigning(false);
    }
  };

  const getItemLayout = (_data: any, index: number) => ({
    length: 140,
    offset: 140 * index,
    index,
  });

  const renderTask = ({ item }: { item: any }) => {
    const priorityColor = PRIORITY_COLORS[item.priority] || PRIORITY_COLORS[item.assignedRole] || '#64748b';

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => setSelectedTask(item)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleArea}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name || `Task-${item.id.slice(0, 8)}`}
            </Text>
            <Text style={styles.woRef} numberOfLines={1}>
              WO: {item.workOrderId?.slice(0, 12)}…
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: '#ef444420', borderColor: '#ef4444' }]}>
            <Text style={[styles.statusText, { color: '#ef4444' }]}>UNABLE TO FIX</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.metaRow}>
            <View style={[styles.priorityDot, { backgroundColor: priorityColor }]} />
            <Text style={styles.metaText}>{(item.assignedRole || '').toUpperCase()}</Text>
            {item.slaBreached && (
              <>
                <Text style={styles.metaSeparator}>•</Text>
                <Text style={[styles.metaText, { color: '#ef4444' }]}>⚠ SLA BREACHED</Text>
              </>
            )}
          </View>
          {item.pauseReason || item.notes ? (
            <Text style={styles.reasonText} numberOfLines={2}>
              Reason: {item.pauseReason || item.notes || 'No reason provided'}
            </Text>
          ) : null}
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.footerText}>
            SLA: {item.slaMinutes ?? '—'}min | Duration: {item.estimatedDurationMinutes ?? '—'}min
          </Text>
          <Text style={styles.reassignCta}>Tap to Reassign →</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderWorkerItem = (worker: Worker) => {
    const isSelected = selectedWorker?.id === worker.id;
    return (
      <TouchableOpacity
        key={worker.id}
        style={[styles.workerCard, isSelected && styles.workerCardSelected]}
        onPress={() => setSelectedWorker(worker)}
        activeOpacity={0.7}
      >
        <View style={styles.workerInfo}>
          <View style={[styles.workerAvatar, isSelected && styles.workerAvatarSelected]}>
            <Text style={styles.workerInitial}>{worker.name?.charAt(0).toUpperCase() || '?'}</Text>
          </View>
          <View style={styles.workerDetails}>
            <Text style={[styles.workerName, isSelected && styles.workerNameSelected]}>{worker.name}</Text>
            <Text style={styles.workerRole}>{worker.role}</Text>
            <View style={styles.skillRow}>
              {(worker.skills || []).slice(0, 3).map((skill, idx) => (
                <View key={idx} style={styles.skillTag}>
                  <Text style={styles.skillTagText}>{skill}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
        {isSelected && (
          <View style={styles.checkmark}>
            <Text style={styles.checkmarkText}>✓</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>Loading tasks for reassignment...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerArea}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.header}>Reassign Tasks</Text>
        <Text style={styles.subHeader}>
          {tasks.length} task{tasks.length !== 1 ? 's' : ''} marked as unable to fix
        </Text>
      </View>

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        renderItem={renderTask}
        getItemLayout={getItemLayout}
        contentContainerStyle={tasks.length === 0 ? styles.emptyContainer : styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>✅</Text>
            <Text style={styles.emptyTitle}>All Clear</Text>
            <Text style={styles.emptySubtitle}>
              No tasks are currently marked as unable to fix. All mechanics are handling their assignments.
            </Text>
          </View>
        }
      />

      {/* Worker Selection Modal */}
      <Modal
        visible={selectedTask !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setSelectedTask(null);
          setSelectedWorker(null);
          setReassignReason('');
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reassign Task</Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedTask(null);
                  setSelectedWorker(null);
                  setReassignReason('');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            {selectedTask && (
              <View style={styles.taskSummary}>
                <Text style={styles.taskSummaryTitle}>{selectedTask.name || `Task-${selectedTask.id?.slice(0, 8)}`}</Text>
                <Text style={styles.taskSummaryMeta}>
                  WO: {selectedTask.workOrderId?.slice(0, 12)}… | SLA: {selectedTask.slaMinutes ?? '—'}min
                </Text>
              </View>
            )}

            <Text style={styles.sectionTitle}>Select Worker</Text>

            <ScrollView style={styles.workerList} showsVerticalScrollIndicator={false}>
              {workers.map(renderWorkerItem)}
            </ScrollView>

            <Text style={styles.sectionTitle}>Reason for Reassignment</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Explain why this task needs reassignment..."
              placeholderTextColor="#64748b"
              value={reassignReason}
              onChangeText={setReassignReason}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[
                styles.reassignButton,
                (!selectedWorker || !reassignReason.trim() || reassigning) && styles.reassignButtonDisabled,
              ]}
              onPress={handleReassign}
              disabled={!selectedWorker || !reassignReason.trim() || reassigning}
              activeOpacity={0.8}
            >
              {reassigning ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.reassignButtonText}>
                  {selectedWorker ? `Reassign to ${selectedWorker.name}` : 'Select a Worker'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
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
  headerArea: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  backButton: {
    marginBottom: 8,
    paddingVertical: 6,
  },
  backText: {
    color: '#6366f1',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  subHeader: {
    fontSize: 14,
    color: '#94a3b8',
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
    borderColor: '#ef444430',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitleArea: {
    flex: 1,
    marginRight: 10,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  woRef: {
    color: '#64748b',
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 9,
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
  reasonText: {
    color: '#f59e0b',
    fontSize: 13,
    lineHeight: 18,
    fontStyle: 'italic',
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
    color: '#64748b',
    fontSize: 11,
  },
  reassignCta: {
    color: '#6366f1',
    fontSize: 12,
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

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
  },
  closeButton: {
    color: '#94a3b8',
    fontSize: 20,
    padding: 4,
  },
  taskSummary: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  taskSummaryTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  taskSummaryMeta: {
    color: '#64748b',
    fontSize: 12,
  },
  sectionTitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
    marginTop: 4,
  },
  workerList: {
    maxHeight: 200,
    marginBottom: 16,
  },
  workerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  workerCardSelected: {
    borderColor: '#6366f1',
    backgroundColor: '#6366f110',
  },
  workerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  workerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  workerAvatarSelected: {
    backgroundColor: '#6366f1',
  },
  workerInitial: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  workerDetails: {
    flex: 1,
  },
  workerName: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  workerNameSelected: {
    color: '#818cf8',
  },
  workerRole: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  skillRow: {
    flexDirection: 'row',
    marginTop: 6,
    flexWrap: 'wrap',
    gap: 4,
  },
  skillTag: {
    backgroundColor: '#334155',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  skillTagText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#6366f1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmarkText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  reasonInput: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 14,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#334155',
    minHeight: 80,
    marginBottom: 16,
  },
  reassignButton: {
    backgroundColor: '#6366f1',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  reassignButtonDisabled: {
    backgroundColor: '#334155',
    opacity: 0.6,
  },
  reassignButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
