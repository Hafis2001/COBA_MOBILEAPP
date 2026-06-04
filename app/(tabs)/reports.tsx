import { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getReports } from '../../src/database/db';
import Colors from '../../src/constants/Colors';
import { TrendingUp, Package, DollarSign, ChevronRight, ShoppingBag, BarChart3, Star } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

export default function ReportsScreen() {
  const [reports, setReports] = useState<{ totalSales: number, orderCount: number, itemsSold: any[] }>({ totalSales: 0, orderCount: 0, itemsSold: [] });
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const loadReports = async () => {
    const data = await getReports();
    setReports(data as any);
  };

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReports();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={Colors.gradient}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={styles.headerTitle}>Analytics</Text>
        <Text style={styles.headerSubtitle}>Business Insights & Performance</Text>
      </LinearGradient>

      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
      >
        <View style={styles.statsContainer}>
          <LinearGradient
            colors={Colors.gradient}
            style={styles.statCardMaroon}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <DollarSign color="#fff" size={24} />
            </View>
            <Text style={styles.statLabelWhite}>Total Revenue</Text>
            <Text style={styles.statValueWhite}>₹{reports.totalSales.toFixed(2)}</Text>
          </LinearGradient>

          <LinearGradient
            colors={Colors.goldGradient}
            style={styles.statCardGold}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(255,255,255,0.3)' }]}>
              <ShoppingBag color={Colors.primary} size={24} />
            </View>
            <Text style={styles.statLabelPrimary}>Total Orders</Text>
            <Text style={styles.statValuePrimary}>{reports.orderCount}</Text>
          </LinearGradient>
        </View>

        <TouchableOpacity 
          style={styles.detailedBtn}
          onPress={() => router.push('/detailed-report')}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={['#fff', '#F9F9F9']}
            style={styles.detailedBtnGradient}
          >
            <View style={styles.detailedBtnContent}>
              <View style={styles.detailedBtnLeft}>
                <BarChart3 size={20} color={Colors.primary} />
                <Text style={styles.detailedBtnText}>View Sales Breakdown</Text>
              </View>
              <ChevronRight size={20} color={Colors.textLight} />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Star size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Best Selling Products</Text>
          </View>

          {reports.itemsSold.length > 0 ? (
            reports.itemsSold.map((item, index) => (
              <View key={index} style={styles.rankingCard}>
                <View style={styles.rankingInfo}>
                  <View style={[styles.rankBadge, index === 0 && { backgroundColor: Colors.secondary }]}>
                    <Text style={[styles.rankText, index === 0 && { color: '#fff' }]}>{index + 1}</Text>
                  </View>
                  <Text style={styles.itemName}>{item.name}</Text>
                </View>
                <View style={styles.qtyBadge}>
                  <Text style={styles.itemQty}>{item.totalQty} Units</Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyCard}>
              <Package size={40} color={Colors.border} />
              <Text style={styles.emptyText}>No sales data available yet</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  content: {
    flex: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 15,
  },
  statCardMaroon: {
    flex: 1,
    borderRadius: 24,
    padding: 20,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  statCardGold: {
    flex: 1,
    borderRadius: 24,
    padding: 20,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  statLabelWhite: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValueWhite: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  statLabelPrimary: {
    fontSize: 12,
    color: 'rgba(128, 0, 32, 0.7)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValuePrimary: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.primary,
    marginTop: 4,
  },
  detailedBtn: {
    marginHorizontal: 20,
    marginBottom: 24,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  detailedBtnGradient: {
    padding: 18,
  },
  detailedBtnContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailedBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailedBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  section: {
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.text,
  },
  rankingCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  rankingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.text,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  qtyBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  itemQty: {
    fontSize: 12,
    fontWeight: 'bold',
    color: Colors.primary,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 40,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    color: Colors.textLight,
  },
});
