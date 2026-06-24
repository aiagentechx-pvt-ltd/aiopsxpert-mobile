import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
} from 'react-native';
import { InventoryClient } from '../../api/inventory';
import { getAuthContext } from '../../api/auth-context';

interface Part {
  id: string;
  name: string;
  partNumber: string;
  currentStock: number;
  unitOfMeasure: string;
}

interface SelectedPart extends Part {
  requestedQuantity: number;
}

export const PartsIndentScreen = ({ route, navigation }: any) => {
  const { taskId, workOrderId } = route.params;
  const [parts, setParts] = useState<Part[]>([]);
  const [selectedParts, setSelectedParts] = useState<Record<string, SelectedPart>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const loadParts = useCallback(async () => {
    try {
      const data = await InventoryClient.fetchParts();
      setParts(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load parts', e);
      Alert.alert('Error', 'Failed to load inventory parts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadParts();
  }, [loadParts]);

  const handleQuantityChange = (part: Part, delta: number) => {
    setSelectedParts(prev => {
      const current = prev[part.id] ? prev[part.id].requestedQuantity : 0;
      const nextQuantity = Math.max(0, current + delta);
      
      const updated = { ...prev };
      if (nextQuantity === 0) {
        delete updated[part.id];
      } else {
        updated[part.id] = { ...part, requestedQuantity: nextQuantity };
      }
      return updated;
    });
  };

  const handleSubmit = async () => {
    const items = Object.values(selectedParts);
    if (items.length === 0) {
      Alert.alert('No Parts Selected', 'Please select at least one part to request.');
      return;
    }

    setSubmitting(true);
    try {
      const auth = await getAuthContext();
      await InventoryClient.createPartsIndent({
        workOrderId,
        taskId,
        requestedBy: auth.userId,
        items: items.map(item => ({
          partId: item.id,
          requestedQuantity: item.requestedQuantity
        })),
        notes: notes.trim()
      });

      Alert.alert('Success', 'Parts request submitted to supervisor for approval.');
      navigation.goBack();
    } catch (e: any) {
      console.error('Submit failed', e);
      Alert.alert('Submission Failed', e.message || 'Could not submit parts request.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredParts = parts.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.partNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderPartItem = ({ item }: { item: Part }) => {
    const selectedCount = selectedParts[item.id]?.requestedQuantity || 0;

    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.partName}>{item.name}</Text>
          <Text style={styles.partNumber}>PN: {item.partNumber}</Text>
          <Text style={styles.stockText}>
            In Stock: {item.currentStock} {item.unitOfMeasure}
          </Text>
        </View>

        <View style={styles.quantityControls}>
          <TouchableOpacity 
            style={styles.qtyBtn} 
            onPress={() => handleQuantityChange(item, -1)}
            disabled={selectedCount === 0}
          >
            <Text style={[styles.qtyBtnText, selectedCount === 0 && styles.qtyBtnDisabled]}>-</Text>
          </TouchableOpacity>
          
          <Text style={styles.qtyValue}>{selectedCount}</Text>
          
          <TouchableOpacity 
            style={styles.qtyBtn} 
            onPress={() => handleQuantityChange(item, 1)}
          >
            <Text style={styles.qtyBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const selectedCount = Object.keys(selectedParts).length;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>Loading inventory...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerArea}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.header}>Request Parts</Text>
        <Text style={styles.subHeader}>Select parts needed for this task</Text>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search parts by name or number..."
          placeholderTextColor="#64748b"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredParts}
        keyExtractor={(item) => item.id}
        renderItem={renderPartItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptySubtitle}>No parts found matching "{searchQuery}"</Text>
          </View>
        }
      />

      <View style={styles.footerArea}>
        <TextInput
          style={styles.notesInput}
          placeholder="Additional notes for supervisor (optional)"
          placeholderTextColor="#64748b"
          value={notes}
          onChangeText={setNotes}
          multiline
        />
        
        <TouchableOpacity
          style={[styles.submitButton, (selectedCount === 0 || submitting) && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={selectedCount === 0 || submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitButtonText}>
              Request {selectedCount} Part{selectedCount !== 1 ? 's' : ''}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  center: { flex: 1, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  headerArea: { paddingTop: 50, paddingHorizontal: 20, paddingBottom: 12 },
  backButton: { marginBottom: 8, paddingVertical: 6 },
  backText: { color: '#6366f1', fontSize: 16, fontWeight: '600' },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  subHeader: { fontSize: 14, color: '#94a3b8', marginTop: 4 },
  searchContainer: { paddingHorizontal: 16, paddingBottom: 12 },
  searchInput: { backgroundColor: '#1e293b', borderRadius: 12, padding: 14, color: '#fff', borderWidth: 1, borderColor: '#334155' },
  listContent: { paddingHorizontal: 16, paddingBottom: 20 },
  card: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#334155' },
  cardInfo: { flex: 1, marginRight: 12 },
  partName: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  partNumber: { color: '#94a3b8', fontSize: 12, fontFamily: 'monospace', marginBottom: 4 },
  stockText: { color: '#10b981', fontSize: 12, fontWeight: 'bold' },
  quantityControls: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f172a', borderRadius: 8, padding: 4 },
  qtyBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: '#334155', borderRadius: 6 },
  qtyBtnText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  qtyBtnDisabled: { color: '#64748b' },
  qtyValue: { color: '#fff', fontSize: 16, fontWeight: 'bold', minWidth: 32, textAlign: 'center', marginHorizontal: 8 },
  emptyState: { padding: 40, alignItems: 'center' },
  emptySubtitle: { color: '#94a3b8', textAlign: 'center' },
  footerArea: { backgroundColor: '#1e293b', padding: 16, borderTopWidth: 1, borderTopColor: '#334155', paddingBottom: 30 },
  notesInput: { backgroundColor: '#0f172a', borderRadius: 12, padding: 14, color: '#fff', borderWidth: 1, borderColor: '#334155', height: 80, textAlignVertical: 'top', marginBottom: 16 },
  submitButton: { backgroundColor: '#6366f1', borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  submitButtonDisabled: { backgroundColor: '#334155', opacity: 0.7 },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
