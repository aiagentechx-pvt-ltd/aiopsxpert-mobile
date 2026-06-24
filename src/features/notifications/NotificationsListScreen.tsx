import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';

export const NotificationsListScreen = ({ navigation }: any) => {
  const [notifications, setNotifications] = useState<any[]>([
    { id: '1', title: 'Task Assigned', body: 'New breakdown at Conveyor 4', type: 'task', entityId: 'WO-1234', timestamp: new Date().toISOString() },
    { id: '2', title: 'Parts Available', body: 'Your part indent PI-789 is ready', type: 'parts', entityId: 'PI-789', timestamp: new Date().toISOString() },
    { id: '3', title: 'Calibration Overdue', body: 'Pressure Gauge PG-001 needs calibration', type: 'calibration', entityId: 'PG-001', timestamp: new Date().toISOString() },
  ]);
  const [loading, setLoading] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Notification Center</Text>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => {
            if (item.type === 'task') navigation.navigate('Tasks');
            if (item.type === 'calibration') navigation.navigate('CalibrationTasks');
          }}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeText}>{item.type.toUpperCase()}</Text>
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.body}</Text>
            <Text style={styles.timestamp}>{new Date(item.timestamp).toLocaleTimeString()}</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No new notifications</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', padding: 20 },
  header: { marginBottom: 25, marginTop: 40 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  card: { backgroundColor: '#1e293b', borderRadius: 16, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: '#334155' },
  typeBadge: { backgroundColor: '#6366f120', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginBottom: 8 },
  typeText: { color: '#6366f1', fontSize: 10, fontWeight: 'bold' },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  cardBody: { color: '#94a3b8', fontSize: 14, lineHeight: 20 },
  timestamp: { color: '#64748b', fontSize: 10, marginTop: 10, textAlign: 'right' },
  empty: { color: '#94a3b8', textAlign: 'center', marginTop: 100 },
});
