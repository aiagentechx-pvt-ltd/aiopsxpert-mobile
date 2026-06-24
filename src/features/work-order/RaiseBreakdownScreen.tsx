import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, ScrollView, Image } from 'react-native';
import { AssetClient, WorkOrderClient, TemplateClient } from '../../api/work-order';
import { WorkOrderType, WorkOrderPriority } from '../../types/domain';
import { API_BASE_URL } from '../../config';

export const RaiseBreakdownScreen = ({ navigation, route }: any) => {
  const [qrCode, setQrCode] = useState('');
  const [asset, setAsset] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checklists, setChecklists] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: WorkOrderPriority.High,
    checklistCategoryId: '',
    photoUrls: [] as string[]
  });

  useEffect(() => {
    loadChecklists();
  }, []);

  useEffect(() => {
    if (route?.params?.assetId && route?.params?.assetName) {
      setAsset({
        id: route.params.assetId,
        name: route.params.assetName,
        serialNumber: route.params.serialNumber || 'N/A',
        siteId: route.params.siteId || 'N/A'
      });
    }
  }, [route?.params]);

  const loadChecklists = async () => {
    try {
      const res = await TemplateClient.getChecklists();
      if (res && res.data) {
        setChecklists(res.data);
      }
    } catch (e) {
      console.error('Failed to fetch checklists', e);
    }
  };

  const handleScan = async () => {
    if (!qrCode) return;
    setLoading(true);
    try {
      const res = await AssetClient.getByQr(qrCode);
      if (res && res.id) {
        setAsset(res);
      } else {
        Alert.alert('Error', 'Asset not found for this QR code');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to fetch asset info');
    } finally {
      setLoading(false);
    }
  };

  const handleTakePhoto = async () => {
    try {
      const { launchCamera } = await import('react-native-image-picker');
      const result = await launchCamera({ mediaType: 'photo', quality: 0.7 });
      if (result.assets && result.assets[0]) {
        setLoading(true);
        const fileUri = result.assets[0].uri;
        
        const uploadData = new FormData();
        uploadData.append('file', {
          uri: fileUri,
          type: result.assets[0].type || 'image/jpeg',
          name: result.assets[0].fileName || 'photo.jpg'
        } as any);
        uploadData.append('folder', 'work-orders');

        const { UploadClient } = await import('../../api/work-order');
        const data = await UploadClient.upload(uploadData);
        
        if (data && data.url) {
          setFormData(prev => ({ ...prev, photoUrls: [...prev.photoUrls, data.url] }));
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

  const handleSubmit = async () => {
    if (!asset) return;
    if (!formData.title) {
      Alert.alert('Error', 'Please enter a title');
      return;
    }

    setSubmitting(true);
    try {
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
      const payload = {
        ...formData,
        type: WorkOrderType.Breakdown,
        assetIds: [asset.id],
        createdBy: auth.userId 
      };
      
      const res = await WorkOrderClient.create(payload);
      if (res && res.id) {
        if (formData.checklistCategoryId) {
           await WorkOrderClient.generateTasks(res.id, { checklistCategoryId: formData.checklistCategoryId });
        }
        Alert.alert('Success', 'Breakdown reported successfully. Work order #' + res.id.slice(0, 8));
        navigation.goBack();
      } else {
        Alert.alert('Error', 'Failed to create work order');
      }
    } catch (e) {
      Alert.alert('Error', 'API error occurred');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Report Breakdown</Text>
      
      {!asset ? (
        <View style={styles.scanSection}>
          <Text style={styles.instruction}>Scan Asset QR Code to Begin</Text>
          
          <TouchableOpacity style={[styles.scanBtn, { marginBottom: 16 }]} onPress={() => navigation.navigate('QrScanner')}>
            <Text style={styles.btnText}>OPEN CAMERA SCANNER</Text>
          </TouchableOpacity>
          
          <Text style={{ color: '#94a3b8', textAlign: 'center', marginBottom: 16 }}>- OR MANUAL ENTRY -</Text>
          
          <View style={styles.mockScanner}>
            <TextInput
              style={styles.input}
              placeholder="Enter QR Code"
              placeholderTextColor="#64748b"
              value={qrCode}
              onChangeText={setQrCode}
            />
            <TouchableOpacity style={styles.scanBtn} onPress={handleScan} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>LOOKUP ASSET</Text>}
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.formSection}>
          <View style={styles.assetCard}>
            <Text style={styles.assetLabel}>IDENTIFIED ASSET</Text>
            <Text style={styles.assetName}>{asset.name}</Text>
            <Text style={styles.assetSub}>S/N: {asset.serialNumber} | Site: {asset.siteId}</Text>
            <TouchableOpacity onPress={() => {setAsset(null); setQrCode('');}} style={styles.reScan}>
              <Text style={styles.reScanText}>Rescan Different Asset</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Breakdown Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Belt Slipping, Engine Overheat"
              placeholderTextColor="#64748b"
              value={formData.title}
              onChangeText={(text) => setFormData(prev => ({...prev, title: text}))}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Provide more details..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={4}
              value={formData.description}
              onChangeText={(text) => setFormData(prev => ({...prev, description: text}))}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Photos</Text>
            <TouchableOpacity style={styles.photoBtn} onPress={handleTakePhoto}>
              <Text style={styles.photoBtnText}>📸 CAPTURE EVIDENCE</Text>
            </TouchableOpacity>
            {formData.photoUrls.length > 0 && (
              <View style={styles.photoPreviewList}>
                {formData.photoUrls.map((url, i) => (
                  <Image key={i} source={{ uri: url }} style={styles.photoPreview} />
                ))}
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Priority</Text>
            <View style={styles.priorityRow}>
              {[WorkOrderPriority.Medium, WorkOrderPriority.High, WorkOrderPriority.Critical].map(p => (
                <TouchableOpacity 
                  key={p}
                  style={[styles.priorityBtn, formData.priority === p && styles.priorityBtnActive]}
                  onPress={() => setFormData(prev => ({...prev, priority: p}))}
                >
                  <Text style={[styles.priorityText, formData.priority === p && styles.priorityTextActive]}>{p.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Action Checklist (Optional)</Text>
            {checklists.length === 0 ? (
              <Text style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: 12 }}>No checklists available</Text>
            ) : (
              <View style={styles.checklistList}>
                {checklists.map(cl => (
                  <TouchableOpacity
                    key={cl.id}
                    style={[styles.checklistBtn, formData.checklistCategoryId === cl.id && styles.checklistBtnActive]}
                    onPress={() => setFormData(prev => ({...prev, checklistCategoryId: prev.checklistCategoryId === cl.id ? '' : cl.id}))}
                  >
                    <Text style={[styles.checklistText, formData.checklistCategoryId === cl.id && styles.checklistTextActive]}>
                      {cl.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={submitting}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>RAISE BREAKDOWN WO</Text>}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 30, marginTop: 40 },
  scanSection: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  instruction: { color: '#94a3b8', fontSize: 16, marginBottom: 20 },
  mockScanner: { width: '100%', gap: 16 },
  input: { 
    backgroundColor: '#1e293b', 
    borderWidth: 1, 
    borderColor: '#334155', 
    borderRadius: 12, 
    padding: 16, 
    color: '#fff',
    fontSize: 16
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  scanBtn: { backgroundColor: '#6366f1', padding: 18, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  formSection: { gap: 24, paddingBottom: 40 },
  assetCard: { 
    backgroundColor: '#6366f115', 
    borderWidth: 1, 
    borderColor: '#6366f140', 
    borderRadius: 16, 
    padding: 20 
  },
  assetLabel: { color: '#6366f1', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 4 },
  assetName: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  assetSub: { color: '#94a3b8', fontSize: 12 },
  reScan: { marginTop: 12 },
  reScanText: { color: '#6366f1', fontSize: 12, textDecorationLine: 'underline' },
  inputGroup: { gap: 8 },
  label: { color: '#94a3b8', fontSize: 14, fontWeight: '600' },
  priorityRow: { flexDirection: 'row', gap: 8 },
  priorityBtn: { 
    flex: 1, 
    paddingVertical: 10, 
    borderRadius: 8, 
    backgroundColor: '#1e293b', 
    borderWidth: 1, 
    borderColor: '#334155',
    alignItems: 'center'
  },
  priorityBtnActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  priorityText: { color: '#94a3b8', fontSize: 12, fontWeight: 'bold' },
  priorityTextActive: { color: '#fff' },
  checklistList: { gap: 8, marginTop: 4 },
  checklistBtn: {
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155'
  },
  checklistBtnActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  checklistText: { color: '#94a3b8', fontSize: 14, fontWeight: 'bold' },
  checklistTextActive: { color: '#fff' },
  submitBtn: { backgroundColor: '#ef4444', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10, shadowColor: '#ef4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  photoBtn: {
    padding: 16,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderStyle: 'dashed',
    alignItems: 'center'
  },
  photoBtnText: {
    color: '#6366f1',
    fontSize: 14,
    fontWeight: 'bold'
  },
  photoPreviewList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12
  },
  photoPreview: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155'
  }
});
