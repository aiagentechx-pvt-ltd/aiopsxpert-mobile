import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { GpsService, GpsCoordinates, GpsError } from '../../services/gps-service';
import { getAuthContext } from '../../api/auth-context';

export default function CheckInScreen({ route, navigation }: any) {
  const { workOrderId, siteName } = route.params || {};
  const [location, setLocation] = useState<GpsCoordinates | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    fetchLocation();
  }, []);

  const fetchLocation = async () => {
    setLoading(true);
    try {
      const loc = await GpsService.getCurrentLocation();
      setLocation(loc);
    } catch (error) {
      Alert.alert(
        'Location Error',
        error instanceof GpsError ? error.message : 'Unable to fetch your location. Please ensure GPS is enabled.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    if (!location || !workOrderId) {return;}

    setCheckingIn(true);
    try {
      const auth = await getAuthContext();
      if (!auth) {throw new Error('Not authenticated');}

      const { FieldServiceClient } = await import('../../api/work-order');
      const payload = {
        lat: location.lat.toString(),
        lng: location.lng.toString(),
        accuracy: location.accuracy.toString(),
      };

      await FieldServiceClient.checkInForWorkOrder(workOrderId, payload);

      Alert.alert('Success', 'You are checked in!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      Alert.alert('Check-in Failed', error.message || 'Are you at the correct location?');
    } finally {
      setCheckingIn(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Acquiring GPS Signal...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Site Check-In</Text>
      <Text style={styles.subtitle}>{siteName || 'Unknown Site'}</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Your Location Status</Text>
        {location ? (
          <>
            <View style={styles.row}>
              <Text>Accuracy:</Text>
              <Text style={{ color: location.accuracy <= 50 ? 'green' : 'red', fontWeight: 'bold' }}>
                {location.accuracy.toFixed(1)} meters
              </Text>
            </View>
            <View style={styles.row}>
              <Text>Coordinates:</Text>
              <Text>{location.lat.toFixed(4)}, {location.lng.toFixed(4)}</Text>
            </View>
            {location.accuracy > 50 && (
              <Text style={styles.warning}>
                Accuracy is too low. Try moving to a clear area with open sky.
              </Text>
            )}
          </>
        ) : (
          <Text>Location not available.</Text>
        )}
      </View>

      <TouchableOpacity
        style={[styles.button, (!location || location.accuracy > 50 || checkingIn) && styles.buttonDisabled]}
        onPress={handleCheckIn}
        disabled={!location || location.accuracy > 50 || checkingIn}
      >
        <Text style={styles.buttonText}>{checkingIn ? 'Verifying...' : 'Confirm Check-In'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryButton} onPress={fetchLocation}>
        <Text style={styles.secondaryButtonText}>Refresh GPS</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 4 },
  subtitle: { fontSize: 16, color: '#64748b', marginBottom: 32 },
  loadingText: { marginTop: 16, color: '#64748b' },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 12, marginBottom: 24, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  label: { fontSize: 14, fontWeight: 'bold', color: '#64748b', marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  warning: { color: '#ef4444', fontSize: 12, marginTop: 12 },
  button: { backgroundColor: '#2563eb', padding: 16, borderRadius: 8, alignItems: 'center' },
  buttonDisabled: { backgroundColor: '#94a3b8' },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  secondaryButton: { padding: 16, alignItems: 'center', marginTop: 12 },
  secondaryButtonText: { color: '#2563eb', fontWeight: 'bold' },
});
