import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Alert, Modal, ScrollView } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { AssetClient, TaskClient } from '../../api/work-order';
import { AssignedTaskLike, findOpenTasksForAsset } from './open-task-for-asset';
// Workaround for v5 removing useCodeScanner
const useCodeScanner = (config: any) => config;
import { getAuthContext } from '../../api/auth-context';

export function QrScannerScreen({ navigation }: { navigation: any }) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [asset, setAsset] = useState<any | null>(null);
  const [taskChoices, setTaskChoices] = useState<AssignedTaskLike[]>([]);
  const AnyCamera = Camera as any;

  // Closes the action sheet and resumes scanning.
  const resetScan = () => {
    setAsset(null);
    setTaskChoices([]);
    setLoading(false);
    setScanned(false);
  };

  const openTask = (task: AssignedTaskLike) => {
    setAsset(null);
    setTaskChoices([]);
    navigation.navigate('TaskExecution', { taskId: task.id, task });
  };

  // "Start Work": continue one of the technician's own open tasks on this asset.
  const startWork = async () => {
    if (!asset) {return;}
    setLoading(true);
    try {
      const auth = await getAuthContext();
      const tasks = auth?.userId ? await TaskClient.getAssignedTasks(auth.userId) : [];
      const open = findOpenTasksForAsset(tasks as AssignedTaskLike[], asset.id);
      if (open.length === 0) {
        Alert.alert('No open task', `You have no open task assigned on ${asset.name}. Ask your planner to assign one.`);
      } else if (open.length === 1) {
        openTask(open[0]);
      } else {
        setTaskChoices(open);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not load your tasks.');
    } finally {
      setLoading(false);
    }
  };

  const goTo = (route: string, params: Record<string, unknown>) => {
    setAsset(null);
    navigation.navigate(route, params);
  };

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  const onCodeScanned = async (codes: any[]) => {
    if (scanned || codes.length === 0) {return;}
    const value = codes[0].value;
    if (!value) {return;}

    setScanned(true);
    setLoading(true);

    try {
      const found = await AssetClient.getByQr(value);
      if (!found) {
        Alert.alert('Error', 'Asset not found');
        setScanned(false);
        setLoading(false);
        return;
      }
      // Android shows at most three Alert buttons, so the actions live in a sheet.
      setLoading(false);
      setAsset(found);
    } catch (e: any) {
      Alert.alert('Scan Error', e.message || 'Failed to fetch asset');
      setScanned(false);
      setLoading(false);
    }
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13', 'code-128'],
    onCodeScanned: onCodeScanned,
  });

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Requesting camera permission...</Text>
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AnyCamera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={!scanned}
        codeScanner={codeScanner}
      />

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Fetching Asset Info...</Text>
        </View>
      )}

      <Modal visible={asset !== null} transparent animationType="slide" onRequestClose={resetScan}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{asset?.name}</Text>
            {asset?.serialNumber ? <Text style={styles.sheetSubtitle}>{asset.serialNumber}</Text> : null}

            {taskChoices.length > 0 ? (
              <ScrollView style={styles.choiceList}>
                <Text style={styles.sheetSubtitle}>Choose the task to work on:</Text>
                {taskChoices.map((task) => (
                  <TouchableOpacity key={task.id} style={styles.sheetAction} onPress={() => openTask(task)}>
                    <Text style={styles.sheetActionText}>{String(task.name ?? task.id)}</Text>
                    {task.workOrderTitle ? <Text style={styles.sheetActionHint}>{String(task.workOrderTitle)}</Text> : null}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <>
                <TouchableOpacity style={styles.sheetAction} onPress={startWork}>
                  <Text style={styles.sheetActionText}>Start Work</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.sheetAction}
                  onPress={() => goTo('RaiseBreakdown', { assetId: asset.id, assetName: asset.name })}
                >
                  <Text style={styles.sheetActionText}>Report Issue</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.sheetAction} onPress={() => goTo('RecordCalibration', { assetId: asset.id })}>
                  <Text style={styles.sheetActionText}>Record Calibration</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.sheetAction} onPress={() => goTo('CalibrationHistory', { assetId: asset.id })}>
                  <Text style={styles.sheetActionText}>View Calibration History</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity style={styles.sheetCancel} onPress={resetScan}>
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backBtnText}>Close</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Scan Asset QR</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  text: {
    color: '#94a3b8',
    fontSize: 16,
  },
  header: {
    position: 'absolute',
    top: 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  backBtnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 20,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: '#1e293b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  sheetTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  sheetSubtitle: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 4,
    marginBottom: 12,
  },
  choiceList: {
    maxHeight: 320,
  },
  sheetAction: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
  },
  sheetActionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sheetActionHint: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  sheetCancel: {
    padding: 16,
    marginTop: 10,
    alignItems: 'center',
  },
  sheetCancelText: {
    color: '#f87171',
    fontSize: 16,
    fontWeight: '600',
  },
});
