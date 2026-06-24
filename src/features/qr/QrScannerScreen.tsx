import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { AssetClient } from '../../api/work-order';
// Workaround for v5 removing useCodeScanner
const useCodeScanner = (config: any) => config;
import { getAuthContext } from '../../api/auth-context';

export function QrScannerScreen({ navigation }: { navigation: any }) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const AnyCamera = Camera as any;

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  const onCodeScanned = async (codes: any[]) => {
    if (scanned || codes.length === 0) return;
    const value = codes[0].value;
    if (!value) return;

    setScanned(true);
    setLoading(true);

    try {
      const asset = await AssetClient.getByQr(value);
      if (!asset) {
        Alert.alert('Error', 'Asset not found');
        setScanned(false);
        setLoading(false);
        return;
      }

      const auth = await getAuthContext();
      
      Alert.alert(
        'Asset Found',
        `${asset.name} (${asset.serialNumber})\nWhat would you like to do?`,
        [
          { text: 'Cancel', onPress: () => { setScanned(false); setLoading(false); }, style: 'cancel' },
          { 
            text: 'Report Issue', 
            onPress: () => {
              setLoading(false);
              navigation.navigate('RaiseBreakdown', { assetId: asset.id, assetName: asset.name });
            } 
          },
          // Executor could go to TaskExecution if an active task exists
          {
            text: 'Start Work',
            onPress: () => {
              setLoading(false);
              Alert.alert('Info', 'Executor task execution flow not fully hooked up here yet.');
              setScanned(false);
            }
          },
          {
            text: 'Record Calibration',
            onPress: () => {
              setLoading(false);
              navigation.navigate('RecordCalibration', { assetId: asset.id });
            }
          },
          {
            text: 'View Calibration History',
            onPress: () => {
              setLoading(false);
              navigation.navigate('CalibrationHistory', { assetId: asset.id });
            }
          }
        ]
      );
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
  }
});
