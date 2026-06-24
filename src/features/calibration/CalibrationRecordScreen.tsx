import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  TextInput, 
  ActivityIndicator,
  Switch,
  Image
} from 'react-native';
import { CameraService } from '../../services/camera-service';
import { enqueue } from '../../offline/event-store/offline-store';
import { isOnline } from '../../offline/sync-engine/sync-engine';

export const CalibrationRecordScreen = ({ route, navigation }: any) => {
  const { assetId, scheduleId, workOrderId } = route.params;
  
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  
  // Form fields
  const [technician, setTechnician] = useState('');
  const [referenceStandard, setReferenceStandard] = useState('');
  const [measuredValue, setMeasuredValue] = useState('');
  const [expectedValue, setExpectedValue] = useState('');
  const [tolerance, setTolerance] = useState('');
  const [temp, setTemp] = useState('');
  const [humidity, setHumidity] = useState('');
  const [notes, setNotes] = useState('');
  const [isPass, setIsPass] = useState(true);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  // 21 CFR Part 11 / ISO 17025 electronic signature fields.
  const [signatureMeaning, setSignatureMeaning] = useState('Verified measurement results');
  const [attested, setAttested] = useState(false);

  useEffect(() => {
    const checkConnection = async () => {
      const online = await isOnline();
      setOffline(!online);
    };
    checkConnection();
  }, []);

  const handleTakePhoto = async () => {
    const result = await CameraService.capturePhoto();
    if (result && result.assets && result.assets[0]) {
      setLoading(true);
      try {
        const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
        const url = await CameraService.uploadPhoto(
          result.assets[0].uri!,
          result.assets[0].type!,
          result.assets[0].fileName!,
          auth.tenantId,
          auth.token
        );
        if (url) {
          setPhotoUrls([...photoUrls, url]);
          Alert.alert('Success', 'Instrument photo attached.');
        } else {
          Alert.alert('Error', 'Failed to upload photo.');
        }
      } catch (e) {
        Alert.alert('Error', 'Photo upload failed.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async () => {
    if (!technician || !referenceStandard) {
      Alert.alert('Required Fields', 'Please enter Technician Name and Reference Standard.');
      return;
    }
    if (!attested) {
      Alert.alert(
        'Electronic signature required',
        'You must attest to the measurement results before submitting. This satisfies the ISO 17025 / 21 CFR Part 11 electronic signature requirement.',
      );
      return;
    }
    if (!signatureMeaning.trim()) {
      Alert.alert('Signature meaning required', 'Enter the reason you are signing this record (e.g. "Verified measurement results").');
      return;
    }

    const payload = {
      assetId,
      scheduleId,
      workOrderId,
      calibratedBy: technician,
      calibratedAt: new Date().toISOString(),
      result: isPass ? 'pass' : 'fail',
      referenceStandard,
      measuredValue: measuredValue ? parseFloat(measuredValue) : undefined,
      expectedValue: expectedValue ? parseFloat(expectedValue) : undefined,
      tolerance: tolerance ? parseFloat(tolerance) : undefined,
      environmentalConditions: {
        temperature: temp ? parseFloat(temp) : undefined,
        humidity: humidity ? parseFloat(humidity) : undefined,
      },
      notes,
      photoUrls,
      electronicSignature: {
        signedBy: technician,
        signedAt: new Date().toISOString(),
        meaning: signatureMeaning.trim(),
      },
    };

    setLoading(true);
    try {
      if (offline) {
        await enqueue({
          eventType: 'RecordCalibration',
          payload,
          tenantId: 'current-tenant' // Handled by sync engine
        });
        Alert.alert('Offline Mode', 'Calibration record saved locally and will sync when online.', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        const { CalibrationClient } = await import('../../api/calibration');
        await CalibrationClient.recordCalibration(payload);
        Alert.alert('Success', 'Calibration record submitted successfully.', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to save calibration record. It has been queued for retry.');
      await enqueue({
        eventType: 'RecordCalibration',
        payload,
        tenantId: 'current-tenant'
      });
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Record Calibration</Text>
        <Text style={styles.subtitle}>Asset: {assetId}</Text>
        {offline && (
          <View style={styles.offlineBadge}>
            <Text style={styles.offlineText}>OFFLINE MODE</Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Technician Name *</Text>
        <TextInput 
          style={styles.input} 
          value={technician} 
          onChangeText={setTechnician}
          placeholder="Enter your name"
          placeholderTextColor="#666"
        />

        <Text style={styles.label}>Reference Standard *</Text>
        <TextInput 
          style={styles.input} 
          value={referenceStandard} 
          onChangeText={setReferenceStandard}
          placeholder="e.g. NIST-S100"
          placeholderTextColor="#666"
        />
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={styles.sectionTitle}>Result: {isPass ? 'PASS' : 'FAIL'}</Text>
          <Switch 
            value={isPass} 
            onValueChange={setIsPass}
            trackColor={{ false: '#ff4d4d', true: '#00cc66' }}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Measurement Data</Text>
        <View style={styles.grid}>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Expected</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric"
              value={expectedValue}
              onChangeText={setExpectedValue}
            />
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Measured</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric"
              value={measuredValue}
              onChangeText={setMeasuredValue}
            />
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Tolerance</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric"
              value={tolerance}
              onChangeText={setTolerance}
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Environment</Text>
        <View style={styles.row}>
          <View style={[styles.gridItem, { marginRight: 10 }]}>
            <Text style={styles.label}>Temp (°C)</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric"
              value={temp}
              onChangeText={setTemp}
            />
          </View>
          <View style={styles.gridItem}>
            <Text style={styles.label}>Humidity (%)</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric"
              value={humidity}
              onChangeText={setHumidity}
            />
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Instrument Photos</Text>
        <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
          <Text style={styles.photoBtnText}>📸 CAPTURE INSTRUMENT PHOTO</Text>
        </TouchableOpacity>
        {photoUrls.length > 0 && (
          <View style={styles.photoPreviewList}>
            {photoUrls.map((url, i) => (
              <Image key={i} source={{ uri: url }} style={styles.photoPreview} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          multiline
          value={notes}
          onChangeText={setNotes}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Electronic Signature</Text>
        <Text style={[styles.label, { lineHeight: 18 }]}>
          By signing, you certify that the measurements above are accurate and were taken under the recorded
          conditions. The signature is recorded against your authenticated identity and timestamped server-side
          for ISO 17025 / 21 CFR Part 11 compliance.
        </Text>

        <Text style={styles.label}>Meaning of signature</Text>
        <TextInput
          style={styles.input}
          value={signatureMeaning}
          onChangeText={setSignatureMeaning}
          placeholder="e.g. Verified measurement results"
          placeholderTextColor="#666"
        />

        <TouchableOpacity
          accessibilityRole="checkbox"
          accessibilityState={{ checked: attested }}
          style={styles.attestRow}
          onPress={() => setAttested(!attested)}
        >
          <View style={[styles.attestBox, attested && styles.attestBoxChecked]}>
            {attested && <Text style={styles.attestCheck}>✓</Text>}
          </View>
          <Text style={styles.attestText}>
            I, {technician || 'the calibration technician'}, attest that these results are accurate.
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.submitButton, (loading || !attested) && styles.disabledButton]}
        onPress={handleSubmit}
        disabled={loading || !attested}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>Sign &amp; Submit</Text>
        )}
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  header: { marginBottom: 25 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  subtitle: { fontSize: 14, color: '#94a3b8', marginTop: 4 },
  section: { marginBottom: 20, backgroundColor: 'rgba(255,255,255,0.05)', padding: 15, borderRadius: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#38bdf8', marginBottom: 15 },
  label: { fontSize: 13, color: '#94a3b8', marginBottom: 8 },
  input: { 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.1)', 
    borderRadius: 8, 
    padding: 12, 
    color: '#fff',
    fontSize: 15
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { flexDirection: 'row', justifyContent: 'space-between' },
  gridItem: { flex: 1, marginHorizontal: 4 },
  submitButton: { 
    backgroundColor: '#38bdf8', 
    padding: 16, 
    borderRadius: 12, 
    alignItems: 'center',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5
  },
  disabledButton: { opacity: 0.6 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  offlineBadge: { backgroundColor: '#f43f5e', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start', marginTop: 8 },
  offlineText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  photoBtn: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: '#38bdf8', borderStyle: 'dashed', padding: 16, borderRadius: 12, alignItems: 'center' },
  photoBtnText: { color: '#38bdf8', fontSize: 14, fontWeight: 'bold' },
  photoPreviewList: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 15 },
  photoPreview: { width: 70, height: 70, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  attestRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  attestBox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#94a3b8',
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  attestBoxChecked: { borderColor: '#38bdf8', backgroundColor: '#38bdf8' },
  attestCheck: { color: '#0f172a', fontSize: 14, fontWeight: 'bold' },
  attestText: { color: '#e2e8f0', fontSize: 13, flex: 1 },
});
