import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, TextInput, Modal, FlatList } from 'react-native';
import { launchCamera } from 'react-native-image-picker';
import { TaskClient } from '../../api/work-order';
import { enqueue } from '../../offline/event-store/offline-store';

import { isOnline, syncPendingEvents } from '../../offline/sync-engine/sync-engine';

const BREAKDOWN_REASONS = [
  'Bearing Failure',
  'Belt Slippage / Breakage',
  'Motor Burnout',
  'Electrical Short Circuit',
  'Hydraulic Leak',
  'Pneumatic Pressure Drop',
  'Sensor Malfunction',
  'Overheating',
  'Vibration / Misalignment',
  'Corrosion / Wear',
  'Lubrication Failure',
  'Control Panel Error',
  'Other',
];

const UNABLE_REASONS = [
  'Requires specialized tools',
  'Needs spare parts not available',
  'Safety hazard - needs supervisor',
  'Requires vendor / OEM support',
  'Above skill level',
  'Other',
];

export const TaskExecutionScreen = ({ route, navigation }: any) => {
  const { taskId, task: initialTask } = route.params;
  const [task, setTask] = useState(initialTask);
  const [, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const checkConnection = async () => {
      const online = await isOnline();
      setOffline(!online);
      if (online) {
        const result = await syncPendingEvents();
        if (result.synced > 0) {
          Alert.alert('Synced', `${result.synced} offline action(s) synced successfully.`);
        }
      }
    };
    checkConnection();
    const interval = setInterval(checkConnection, 15000);
    return () => clearInterval(interval);
  }, []);

  // Completion evidence fields
  const [remarks, setRemarks] = useState('');
  const [selectedBreakdownReason, setSelectedBreakdownReason] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);

  // Modal states
  const [showReasonPicker, setShowReasonPicker] = useState(false);
  const [showUnableModal, setShowUnableModal] = useState(false);
  const [unableReason, setUnableReason] = useState('');
  const [checkedIn, setCheckedIn] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const [steps, setSteps] = useState<any[]>([
    { id: '1', name: 'Verify lockout-tagout applied', completed: false, mandatory: true },
    { id: '2', name: 'Open main service panel', completed: false, mandatory: true },
    { id: '3', name: 'Inspect for root cause', completed: false, mandatory: true },
    { id: '4', name: 'Take photos of damage', completed: false, mandatory: false },
  ]);

  useEffect(() => {
    if (task?.procedureId) {
      loadProcedure(task.procedureId);
    }
  }, [task?.procedureId]);

  const loadProcedure = async (procedureId: string) => {
    setLoading(true);
    try {
      const { ProcedureClient } = await import('../../api/work-order');
      const res = await ProcedureClient.getProcedure(procedureId);
      if (res && res.steps) {
        // Map procedure steps
        const loadedSteps = res.steps.map((step: any) => ({
          id: step.id,
          name: step.title || step.instruction,
          completed: false,
          mandatory: step.requiresSignoff,
          requiresPhoto: step.requiresPhoto,
        }));
        if (loadedSteps.length > 0) {
          setSteps(loadedSteps);
        }
      }
    } catch (e) {
      console.warn('Failed to load procedure steps:', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleStep = (id: string) => {
    setSteps(steps.map(s => s.id === id ? { ...s, completed: !s.completed } : s));
  };

  const allMandatoryDone = steps.filter(s => s.mandatory).every(s => s.completed);

  const handleTakePhoto = async () => {
    try {
      await import('../../api/auth-context').then(m => m.getAuthContext());
      const result = await launchCamera({ mediaType: 'photo', quality: 0.7 });
      if (result.assets && result.assets[0]) {
        setLoading(true);
        const fileUri = result.assets[0].uri;

        const formData = new FormData();
        formData.append('file', {
          uri: fileUri,
          type: result.assets[0].type || 'image/jpeg',
          name: result.assets[0].fileName || 'photo.jpg',
        } as any);
        formData.append('folder', 'work-orders');

        const { UploadClient } = await import('../../api/work-order');
        const data = await UploadClient.upload(formData);

        if (data && data.url) {
          setPhotoUrls([...photoUrls, data.url]);
          Alert.alert('Success', 'Photo uploaded successfully');
        } else {
          Alert.alert('Error', 'Failed to upload photo');
        }
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to capture or upload photo');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    setCheckingIn(true);
    try {
      const { GpsService } = await import('../../services/gps-service');
      const location = await GpsService.getCurrentLocation();
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());

      const { FieldServiceClient } = await import('../../api/work-order');

      const payload = {
        userId: auth.userId,
        workOrderId: task.workOrderId,
        ...location,
      };

      // apiFetch will throw ApiError if not successful
      await FieldServiceClient.checkIn(payload);

      setCheckedIn(true);
      Alert.alert('✅ Check-in Successful', 'Your location has been verified. You can now start work.');
    } catch (e) {
      const { GpsError } = await import('../../services/gps-service');
      Alert.alert(
        e instanceof GpsError ? 'Location Error' : 'Error',
        e instanceof GpsError ? e.message : 'Failed to perform site check-in',
      );
    } finally {
      setCheckingIn(false);
    }
  };

  const handleAction = async (action: 'start' | 'pause' | 'resume' | 'complete' | 'unable-to-fix') => {
    if (action === 'start' && !checkedIn) {
      Alert.alert('Check-in Required', 'Please perform a site check-in first to verify your arrival.');
      return;
    }
    if (action === 'complete' && !allMandatoryDone) {
      Alert.alert('Incomplete Checklist', 'Please complete all mandatory steps before finishing.');
      return;
    }

    if (action === 'complete' && !selectedBreakdownReason) {
      Alert.alert('Breakdown Reason Required', 'Please select the actual breakdown reason before completing.');
      return;
    }

    if (action === 'unable-to-fix') {
      setShowUnableModal(true);
      return;
    }

    setLoading(true);
    try {
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
      const payload: any = {
        byUserId: auth.userId,
        expectedVersion: task.version,
        reason: action === 'pause' ? 'Break for parts' : undefined,
      };

      if (action === 'complete') {
        payload.remarks = remarks;
        payload.photoUrls = photoUrls;
        payload.actualBreakdownReason = selectedBreakdownReason;
        payload.stepStates = steps.map(s => ({ id: s.id, completed: s.completed }));
      }

      if (offline) {
        await enqueue('task_transition', { taskId, action, data: payload });
        Alert.alert('Offline Queued', 'Your action has been saved and will sync when you are back online.');
        if (action === 'complete') {navigation.goBack();}
      } else {
        const res = await TaskClient.transition(taskId, action, payload);

        if (res.task) {
          setTask(res.task);
          if (action === 'complete') {
            Alert.alert('✅ Task Completed', 'Work has been submitted with evidence. Supervisor will be notified.');
            navigation.goBack();
          } else {
            Alert.alert('Success', `Task status updated to ${res.task.status}`);
          }
        }
      }
    } catch (e) {
      Alert.alert('Error', 'API Error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleUnableToFix = async () => {
    if (!unableReason) {
      Alert.alert('Select Reason', 'Please select why you are unable to fix.');
      return;
    }
    setShowUnableModal(false);
    setLoading(true);
    try {
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
      const res = await TaskClient.transition(taskId, 'unable-to-fix', {
        byUserId: auth.userId,
        expectedVersion: task.version,
        reason: unableReason,
      });
      if (res.task) {
        setTask(res.task);
        Alert.alert('Reported', 'Task marked as unable to fix. It will be reassigned.');
        navigation.goBack();
      }
    } catch (e) {
      Alert.alert('Error', 'API Error occurred');
    } finally {
      setLoading(false);
    }
  };

  const navigateToPartsIndent = () => {
    navigation.navigate('PartsIndent', { taskId, workOrderId: task.workOrderId });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#0f172a' }}>
      {offline && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineBannerText}>⚡ You are offline — actions will be queued</Text>
        </View>
      )}
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={styles.header}>
        <Text style={styles.title}>{task.name}</Text>
        <View style={styles.statusRow}>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>{task.status.replace(/_/g, ' ').toUpperCase()}</Text>
          </View>
          <Text style={styles.timer}>00:45:12</Text>
        </View>
        {task.workOrderTitle && <Text style={styles.woTitle}>{task.workOrderTitle}</Text>}
        {task.workOrderCreatedBy && <Text style={styles.raisedBy}>Raised by: {task.workOrderCreatedBy}</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Description</Text>
        <Text style={styles.desc}>{task.description || 'No description provided'}</Text>
      </View>

      {task.status === 'in_progress' && (
        <>
          {/* Checklist */}
          <View style={styles.checklistSection}>
            <Text style={styles.sectionTitle}>Maintenance Checklist</Text>
            {steps.map((step) => (
              <TouchableOpacity
                key={step.id}
                style={[styles.stepCard, step.completed && styles.stepCompleted]}
                onPress={() => toggleStep(step.id)}
              >
                <View style={[styles.checkbox, step.completed && styles.checkboxChecked]}>
                  {step.completed && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepName, step.completed && styles.textStrikethrough]}>
                    {step.name}
                  </Text>
                  {step.mandatory && <Text style={styles.mandatoryText}>* MANDATORY</Text>}
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Photo Evidence */}
          <View style={styles.evidenceSection}>
            <Text style={styles.sectionTitle}>📸 Photo Evidence ({photoUrls.length})</Text>
            <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
              <Text style={styles.photoBtnText}>+ CAPTURE PHOTO</Text>
            </TouchableOpacity>
            {photoUrls.length > 0 && (
              <Text style={styles.photoCount}>{photoUrls.length} photo(s) attached</Text>
            )}
          </View>

          {/* Breakdown Reason */}
          <View style={styles.evidenceSection}>
            <Text style={styles.sectionTitle}>🔧 Actual Breakdown Reason</Text>
            <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowReasonPicker(true)}>
              <Text style={selectedBreakdownReason ? styles.pickerBtnTextSelected : styles.pickerBtnText}>
                {selectedBreakdownReason || 'Select breakdown reason...'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Remarks */}
          <View style={styles.evidenceSection}>
            <Text style={styles.sectionTitle}>📝 Completion Remarks</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe the work performed, parts replaced, and observations..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
              value={remarks}
              onChangeText={setRemarks}
            />
          </View>
        </>
      )}

      {/* Action Buttons */}
      <View style={styles.controls}>
        {task.status === 'assigned' && (
          <>
            {!checkedIn ? (
              <TouchableOpacity
                style={[styles.btnCheckIn, checkingIn && styles.btnDisabled]}
                onPress={handleCheckIn}
                disabled={checkingIn}
              >
                <Text style={styles.btnText}>{checkingIn ? '⏳ VERIFYING...' : '📍 SITE CHECK-IN'}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.btnPrimary} onPress={() => handleAction('start')}>
                <Text style={styles.btnText}>▶ START WORK</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {task.status === 'in_progress' && (
          <>
            <TouchableOpacity
              style={[styles.btnSuccess, (!allMandatoryDone || !selectedBreakdownReason) && styles.btnDisabled]}
              onPress={() => handleAction('complete')}
            >
              <Text style={styles.btnText}>✅ COMPLETE & SUBMIT</Text>
            </TouchableOpacity>
            <View style={styles.row}>
              <TouchableOpacity style={[styles.btnSecondary, { flex: 1, marginRight: 4 }]} onPress={() => handleAction('pause')}>
                <Text style={styles.btnText}>⏸ PAUSE</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnWarning, { flex: 1, marginHorizontal: 4 }]} onPress={navigateToPartsIndent}>
                <Text style={styles.btnText}>🔩 PARTS</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnDanger, { flex: 1, marginLeft: 4 }]} onPress={() => handleAction('unable-to-fix')}>
                <Text style={styles.btnText}>✋ UNABLE</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {task.status === 'paused' && (
          <TouchableOpacity style={styles.btnPrimary} onPress={() => handleAction('resume')}>
            <Text style={styles.btnText}>▶ RESUME WORK</Text>
          </TouchableOpacity>
        )}

        {task.status === 'waiting_for_parts' && (
          <View style={styles.waitingCard}>
            <Text style={styles.waitingText}>⏳ Waiting for spare parts</Text>
            <Text style={styles.waitingSubtext}>{task.pauseReason}</Text>
            <TouchableOpacity style={styles.btnPrimary} onPress={() => handleAction('resume')}>
              <Text style={styles.btnText}>PARTS RECEIVED - RESUME</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>Back to List</Text>
      </TouchableOpacity>

      {/* Breakdown Reason Picker Modal */}
      <Modal visible={showReasonPicker} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Breakdown Reason</Text>
            <FlatList
              data={BREAKDOWN_REASONS}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, selectedBreakdownReason === item && styles.modalItemActive]}
                  onPress={() => { setSelectedBreakdownReason(item); setShowReasonPicker(false); }}
                >
                  <Text style={[styles.modalItemText, selectedBreakdownReason === item && styles.modalItemTextActive]}>{item}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowReasonPicker(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Unable to Fix Modal */}
      <Modal visible={showUnableModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Why are you unable to fix?</Text>
            <FlatList
              data={UNABLE_REASONS}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, unableReason === item && styles.modalItemActive]}
                  onPress={() => setUnableReason(item)}
                >
                  <Text style={[styles.modalItemText, unableReason === item && styles.modalItemTextActive]}>{item}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.btnDanger} onPress={handleUnableToFix}>
              <Text style={styles.btnText}>CONFIRM UNABLE TO FIX</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowUnableModal(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>


    </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  header: { marginBottom: 24, marginTop: 40 },
  title: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  statusBadge: { backgroundColor: '#6366f120', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusText: { color: '#6366f1', fontSize: 12, fontWeight: 'bold' },
  timer: { color: '#f59e0b', fontSize: 16, fontWeight: 'bold', fontFamily: 'monospace' },
  woTitle: { color: '#94a3b8', fontSize: 14, marginTop: 6 },
  raisedBy: { color: '#64748b', fontSize: 12, marginTop: 2 },
  card: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: '#334155' },
  label: { color: '#94a3b8', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 8, letterSpacing: 1 },
  desc: { color: '#fff', fontSize: 16, lineHeight: 24 },
  checklistSection: { marginBottom: 24 },
  sectionTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  stepCard: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 10, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  stepCompleted: { borderColor: '#10b98150', backgroundColor: '#10b98105' },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#6366f1', marginRight: 16, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: '#10b981', borderColor: '#10b981' },
  checkMark: { color: '#fff', fontWeight: 'bold' },
  stepContent: { flex: 1 },
  stepName: { color: '#fff', fontSize: 14, fontWeight: '500' },
  textStrikethrough: { textDecorationLine: 'line-through', color: '#64748b' },
  mandatoryText: { color: '#ef4444', fontSize: 9, fontWeight: 'bold', marginTop: 2 },
  evidenceSection: { marginBottom: 24 },
  photoBtn: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#6366f150', borderStyle: 'dashed', borderRadius: 12, padding: 16, alignItems: 'center' },
  photoBtnText: { color: '#6366f1', fontSize: 14, fontWeight: 'bold' },
  photoCount: { color: '#10b981', fontSize: 12, marginTop: 8, textAlign: 'center', fontWeight: 'bold' },
  pickerBtn: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 12, padding: 16 },
  pickerBtnText: { color: '#64748b', fontSize: 14 },
  pickerBtnTextSelected: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  input: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 12, padding: 16, color: '#fff', fontSize: 16 },
  textArea: { height: 100, textAlignVertical: 'top' },
  controls: { gap: 12, marginTop: 8 },
  row: { flexDirection: 'row' },
  btnCheckIn: { backgroundColor: '#8b5cf6', padding: 18, borderRadius: 12, alignItems: 'center', elevation: 4 },
  btnPrimary: { backgroundColor: '#6366f1', padding: 18, borderRadius: 12, alignItems: 'center', elevation: 4 },
  btnSuccess: { backgroundColor: '#10b981', padding: 18, borderRadius: 12, alignItems: 'center', elevation: 4 },
  btnDisabled: { backgroundColor: '#334155', opacity: 0.5 },
  btnSecondary: { backgroundColor: '#334155', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnWarning: { backgroundColor: '#f59e0b', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnDanger: { backgroundColor: '#ef4444', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  waitingCard: { backgroundColor: '#8b5cf610', borderWidth: 1, borderColor: '#8b5cf640', borderRadius: 16, padding: 20, alignItems: 'center', gap: 12 },
  waitingText: { color: '#8b5cf6', fontSize: 18, fontWeight: 'bold' },
  waitingSubtext: { color: '#94a3b8', fontSize: 13, textAlign: 'center' },
  backBtn: { marginTop: 30, alignItems: 'center' },
  backText: { color: '#94a3b8', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: '#00000099', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1e293b', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '70%' },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  modalItem: { padding: 14, borderRadius: 10, backgroundColor: '#0f172a', marginBottom: 8, borderWidth: 1, borderColor: '#334155' },
  modalItemActive: { backgroundColor: '#6366f120', borderColor: '#6366f1' },
  modalItemText: { color: '#94a3b8', fontSize: 15 },
  modalItemTextActive: { color: '#fff', fontWeight: 'bold' },
  modalClose: { marginTop: 12, alignItems: 'center', padding: 12 },
  modalCloseText: { color: '#64748b', fontSize: 14 },
  offlineBanner: { backgroundColor: '#f59e0b', paddingVertical: 8, paddingHorizontal: 16, alignItems: 'center' },
  offlineBannerText: { color: '#000', fontSize: 13, fontWeight: 'bold' },
});
