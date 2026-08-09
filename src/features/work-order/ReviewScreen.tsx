import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ScrollView, ActivityIndicator } from 'react-native';
import { WorkOrderClient } from '../../api/work-order';

export const ReviewScreen = ({ route, navigation }: any) => {
  const { workOrderId } = route.params;
  const [workOrder, setWorkOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Review form
  const [rating, setRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');

  // Reopen form
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  useEffect(() => {
    loadWorkOrder();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadWorkOrder = async () => {
    try {
      const data = await WorkOrderClient.getWorkOrder(workOrderId);
      setWorkOrder(data);
    } catch (e) {
      Alert.alert('Error', 'Failed to load work order');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please select a star rating.');
      return;
    }
    setSubmitting(true);
    try {
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
      await WorkOrderClient.review(workOrderId, {
        byUserId: auth.userId,
        rating,
        reviewComment,
      });
      Alert.alert('✅ Review Submitted', `Rated ${rating}/5 stars. Thank you!`);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopen = async () => {
    if (!reopenReason) {
      Alert.alert('Reason Required', 'Please explain why you want to reopen this ticket.');
      return;
    }
    setSubmitting(true);
    try {
      const auth = await import('../../api/auth-context').then(m => m.getAuthContext());
      await WorkOrderClient.reopen(workOrderId, {
        byUserId: auth.userId,
        reason: reopenReason,
      });
      Alert.alert('🔄 Ticket Reopened', 'The work order has been sent back for rework.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', 'Failed to reopen work order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {return <View style={styles.center}><ActivityIndicator color="#6366f1" /></View>;}
  if (!workOrder) {return <View style={styles.center}><Text style={styles.errorText}>Work order not found</Text></View>;}

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
      <Text style={styles.header}>Review Work</Text>

      {/* Work Order Summary */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>WORK ORDER</Text>
        <Text style={styles.summaryTitle}>{workOrder.title || `WO #${workOrderId.slice(0, 8)}`}</Text>
        <View style={styles.summaryRow}>
          <View style={[styles.badge, { backgroundColor: '#10b98120' }]}>
            <Text style={[styles.badgeText, { color: '#10b981' }]}>{workOrder.status?.toUpperCase()}</Text>
          </View>
          <Text style={styles.summarySubtext}>{workOrder.type?.toUpperCase()} | {workOrder.priority?.toUpperCase()}</Text>
        </View>
      </View>

      {/* Completion Evidence */}
      {workOrder.completionRemarks && (
        <View style={styles.evidenceCard}>
          <Text style={styles.evidenceLabel}>MECHANIC'S REMARKS</Text>
          <Text style={styles.evidenceText}>{workOrder.completionRemarks}</Text>
        </View>
      )}
      {workOrder.actualBreakdownReason && (
        <View style={styles.evidenceCard}>
          <Text style={styles.evidenceLabel}>ACTUAL BREAKDOWN REASON</Text>
          <Text style={styles.evidenceHighlight}>{workOrder.actualBreakdownReason}</Text>
        </View>
      )}
      {workOrder.completionPhotoUrls?.length > 0 && (
        <View style={styles.evidenceCard}>
          <Text style={styles.evidenceLabel}>PHOTOS ATTACHED</Text>
          <Text style={styles.evidenceText}>{workOrder.completionPhotoUrls.length} photo(s) submitted</Text>
        </View>
      )}

      {/* Star Rating */}
      {!showReopenForm && (
        <>
          <Text style={styles.sectionTitle}>Rate the Work</Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map(star => (
              <TouchableOpacity key={star} onPress={() => setRating(star)} style={styles.starBtn}>
                <Text style={[styles.star, star <= rating && styles.starActive]}>★</Text>
              </TouchableOpacity>
            ))}
          </View>
          {rating > 0 && <Text style={styles.ratingLabel}>{rating}/5 stars</Text>}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Review Comment (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Any feedback for the mechanic..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={3}
              value={reviewComment}
              onChangeText={setReviewComment}
            />
          </View>

          <TouchableOpacity style={styles.btnSuccess} onPress={handleSubmitReview} disabled={submitting}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>✅ APPROVE & SUBMIT REVIEW</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.reopenToggle} onPress={() => setShowReopenForm(true)}>
            <Text style={styles.reopenToggleText}>Not satisfied? Reopen this ticket →</Text>
          </TouchableOpacity>
        </>
      )}

      {/* Reopen Form */}
      {showReopenForm && (
        <>
          <Text style={styles.sectionTitle}>🔄 Reopen Ticket</Text>
          <View style={styles.warningCard}>
            <Text style={styles.warningText}>This will send the work order back to the mechanic for rework.</Text>
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Reason for Reopening *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Explain what needs to be redone..."
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={3}
              value={reopenReason}
              onChangeText={setReopenReason}
            />
          </View>

          <TouchableOpacity style={styles.btnDanger} onPress={handleReopen} disabled={submitting}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>🔄 REOPEN TICKET</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.reopenToggle} onPress={() => setShowReopenForm(false)}>
            <Text style={styles.reopenToggleText}>← Go back to review</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
  errorText: { color: '#ef4444', fontSize: 16 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 24, marginTop: 40 },
  summaryCard: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#334155' },
  summaryLabel: { color: '#6366f1', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 4 },
  summaryTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: 'bold' },
  summarySubtext: { color: '#94a3b8', fontSize: 12 },
  evidenceCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  evidenceLabel: { color: '#94a3b8', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 6 },
  evidenceText: { color: '#e2e8f0', fontSize: 14, lineHeight: 22 },
  evidenceHighlight: { color: '#f59e0b', fontSize: 16, fontWeight: 'bold' },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginTop: 24, marginBottom: 16 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  starBtn: { padding: 8 },
  star: { fontSize: 40, color: '#334155' },
  starActive: { color: '#f59e0b' },
  ratingLabel: { color: '#f59e0b', fontSize: 14, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 },
  inputGroup: { marginBottom: 20 },
  label: { color: '#94a3b8', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 12, padding: 16, color: '#fff', fontSize: 16 },
  textArea: { height: 80, textAlignVertical: 'top' },
  btnSuccess: { backgroundColor: '#10b981', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
  btnDanger: { backgroundColor: '#ef4444', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  reopenToggle: { alignItems: 'center', padding: 12 },
  reopenToggleText: { color: '#6366f1', fontSize: 14 },
  warningCard: { backgroundColor: '#ef444410', borderWidth: 1, borderColor: '#ef444430', borderRadius: 12, padding: 16, marginBottom: 16 },
  warningText: { color: '#ef4444', fontSize: 13, lineHeight: 20 },
  backBtn: { marginTop: 30, alignItems: 'center' },
  backText: { color: '#94a3b8', fontSize: 14 },
});
