import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity,
} from 'react-native';
import { DashboardClient } from '../../api/work-order';

interface KpiTile {
  label: string;
  value: string | number;
  subtext?: string;
  color: string;
  bg: string;
}

const FMT_MINUTES = (min: number | null | undefined): string => {
  if (min == null || min === 0) {return '—';}
  if (min < 60) {return `${Math.round(min)}m`;}
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
};

const FMT_PCT = (val: number | null | undefined): string =>
  val != null ? `${Math.round(val)}%` : '—';

export const SummaryReportsScreen = ({ navigation: _navigation }: any) => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await DashboardClient.getStats();
      setStats(data);
      setLastUpdated(new Date());
    } catch (e) {
      console.error('Failed to load dashboard stats', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tiles: KpiTile[] = stats ? [
    {
      label: 'Open Work Orders',
      value: stats.activeWorkOrders ?? stats.openWorkOrders ?? '—',
      subtext: 'Currently active',
      color: '#6366f1',
      bg: '#6366f115',
    },
    {
      label: 'SLA Compliance',
      value: FMT_PCT(stats.slaCompliance),
      subtext: 'Tasks resolved on time',
      color: stats.slaCompliance >= 80 ? '#10b981' : stats.slaCompliance >= 60 ? '#f59e0b' : '#ef4444',
      bg: stats.slaCompliance >= 80 ? '#10b98115' : stats.slaCompliance >= 60 ? '#f59e0b15' : '#ef444415',
    },
    {
      label: 'MTTR',
      value: FMT_MINUTES(stats.mttrMinutes ?? stats.meanTimeToRepairMinutes),
      subtext: 'Mean time to repair',
      color: '#f59e0b',
      bg: '#f59e0b15',
    },
    {
      label: 'Active Downtime',
      value: stats.currentDowntime ?? stats.activeDowntime ?? '—',
      subtext: 'Assets currently down',
      color: '#ef4444',
      bg: '#ef444415',
    },
    {
      label: 'Total Assets',
      value: stats.totalAssets ?? '—',
      subtext: 'Registered in system',
      color: '#8b5cf6',
      bg: '#8b5cf615',
    },
    {
      label: 'Active Sites',
      value: stats.activeSites ?? stats.totalSites ?? '—',
      subtext: 'Operational locations',
      color: '#10b981',
      bg: '#10b98115',
    },
  ] : [];

  if (loading) {return <View style={styles.center}><ActivityIndicator color="#6366f1" /></View>;}

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#6366f1']} />}
    >
      <View style={styles.headerRow}>
        <Text style={styles.header}>Summary</Text>
        <TouchableOpacity onPress={() => { setRefreshing(true); load(); }}>
          <Text style={styles.refreshBtn}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>

      {lastUpdated && (
        <Text style={styles.updatedAt}>
          Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      )}

      {!stats ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>Could not load dashboard data. Pull down to retry.</Text>
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {tiles.map((tile, i) => (
              <View key={i} style={[styles.tile, { backgroundColor: tile.bg, borderColor: tile.color + '30' }]}>
                <Text style={[styles.tileValue, { color: tile.color }]}>{tile.value}</Text>
                <Text style={styles.tileLabel}>{tile.label}</Text>
                {tile.subtext && <Text style={styles.tileSubtext}>{tile.subtext}</Text>}
              </View>
            ))}
          </View>

          {stats.topBreakdownAsset && (
            <View style={styles.insightCard}>
              <Text style={styles.insightLabel}>TOP BREAKDOWN ASSET</Text>
              <Text style={styles.insightValue}>{stats.topBreakdownAsset}</Text>
              {stats.topBreakdownCount && (
                <Text style={styles.insightSub}>{stats.topBreakdownCount} breakdowns in last 30 days</Text>
              )}
            </View>
          )}

          {stats.overdueCount != null && stats.overdueCount > 0 && (
            <View style={[styles.insightCard, { borderColor: '#ef444440', backgroundColor: '#ef444410' }]}>
              <Text style={[styles.insightLabel, { color: '#ef4444' }]}>⚠ OVERDUE TASKS</Text>
              <Text style={[styles.insightValue, { color: '#ef4444' }]}>{stats.overdueCount}</Text>
              <Text style={styles.insightSub}>Tasks past SLA deadline</Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 40, marginBottom: 4 },
  header: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  refreshBtn: { color: '#6366f1', fontSize: 14, fontWeight: 'bold' },
  updatedAt: { color: '#64748b', fontSize: 11, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  tile: {
    width: '47%',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    minHeight: 100,
    justifyContent: 'center',
  },
  tileValue: { fontSize: 28, fontWeight: 'bold', marginBottom: 4 },
  tileLabel: { color: '#e2e8f0', fontSize: 13, fontWeight: '600' },
  tileSubtext: { color: '#64748b', fontSize: 10, marginTop: 2 },
  insightCard: {
    backgroundColor: '#6366f115',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#6366f130',
    marginBottom: 12,
  },
  insightLabel: { color: '#94a3b8', fontSize: 10, fontWeight: 'bold', letterSpacing: 1, marginBottom: 6 },
  insightValue: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 4 },
  insightSub: { color: '#64748b', fontSize: 12 },
  errorBox: { backgroundColor: '#ef444415', borderRadius: 12, padding: 20, borderWidth: 1, borderColor: '#ef444430' },
  errorText: { color: '#ef4444', fontSize: 13, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
});
