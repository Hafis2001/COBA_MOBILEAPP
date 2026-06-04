import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl, Alert, StatusBar, Platform } from 'react-native';
import { getOrders, getOrderItems, Order } from '../../src/database/db';
import Colors from '../../src/constants/Colors';
import { Plus, Printer, Share2, User, Phone, Bluetooth, History } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { generateBillPdf, sharePdf } from '../../src/utils/pdf';
import BluetoothModal from '../../src/components/BluetoothModal';
import { printReceipt } from '../../src/utils/BluetoothPrinter';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function OrdersScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [btModalVisible, setBtModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const loadOrders = async () => {
    const data = await getOrders();
    setOrders(data);
  };

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handlePrintOrder = async (order: Order) => {
    setSelectedOrder(order);
    setBtModalVisible(true);
  };

  const onDeviceSelected = async () => {
    if (selectedOrder) {
      try {
        const items = await getOrderItems(selectedOrder.id);
        await printReceipt(selectedOrder, items);
        Alert.alert('Success', 'Printing receipt...');
      } catch (error) {
        Alert.alert('Print Error', 'Failed to print via Bluetooth. Ensure printer is connected.');
      }
    }
  };

  const handleShareOrder = async (order: Order) => {
    try {
      const items = await getOrderItems(order.id);
      const uri = await generateBillPdf(order, items as any);
      await sharePdf(uri);
    } catch (error) {
      Alert.alert('Error', 'Failed to share order');
    }
  };

  const renderOrderItem = ({ item }: { item: Order }) => (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <View style={styles.orderIdBadge}>
          <History size={14} color={Colors.primary} />
          <Text style={styles.orderId}>Order #{item.id}</Text>
        </View>
        <Text style={styles.orderDate}>{new Date(item.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</Text>
      </View>
      
      {(item.customerName || item.customerPhone) && (
        <View style={styles.customerInfo}>
          {item.customerName ? (
            <View style={styles.customerRow}>
              <User size={14} color={Colors.primary} />
              <Text style={styles.customerText}>{item.customerName}</Text>
            </View>
          ) : null}
          {item.customerPhone ? (
            <View style={[styles.customerRow, { marginTop: 6 }]}>
              <Phone size={14} color={Colors.primary} />
              <Text style={styles.customerText}>{item.customerPhone}</Text>
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.orderFooter}>
        <View>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalAmount}>₹{item.totalAmount.toFixed(2)}</Text>
        </View>
        
        <View style={styles.orderActions}>
          <TouchableOpacity 
            onPress={() => handlePrintOrder(item)} 
            style={[styles.actionBtn, { backgroundColor: Colors.primaryLight }]}
          >
            <Printer size={18} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => handleShareOrder(item)} 
            style={[styles.actionBtn, { backgroundColor: Colors.goldLight, marginLeft: 10 }]}
          >
            <Share2 size={18} color={Colors.secondary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={Colors.gradient}
        style={[styles.header, { paddingTop: Math.max(insets.top, 20) + 10 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={styles.headerTitle}>COBA Orders</Text>
        <Text style={styles.headerSubtitle}>Recent Transactions</Text>
      </LinearGradient>

      <FlatList
        data={orders}
        renderItem={renderOrderItem}
AppData/
Desktop/
.gemini/
node_modules/
.expo/        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={[styles.listContent, { paddingBottom: 140 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <History size={48} color={Colors.border} />
            <Text style={styles.emptyText}>No orders yet</Text>
          </View>
        }
      />
      
      <TouchableOpacity 
        style={[styles.fab, { bottom: 100 + insets.bottom }]} 
        onPress={() => router.push('/products')}
      >
        <LinearGradient
          colors={Colors.gradient}
          style={styles.fabGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Plus color="#fff" size={28} />
        </LinearGradient>
      </TouchableOpacity>

      <BluetoothModal 
        visible={btModalVisible}
        onClose={() => setBtModalVisible(false)}
        onDeviceSelected={onDeviceSelected}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingBottom: 24,
    paddingHorizontal: 20,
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
    letterSpacing: 1,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  orderId: {
    fontWeight: '700',
    fontSize: 14,
    color: Colors.primary,
  },
  orderDate: {
    color: Colors.textLight,
    fontSize: 12,
  },
  customerInfo: {
    backgroundColor: '#F9F9F9',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerText: {
    marginLeft: 8,
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
  },
  totalLabel: {
    fontSize: 12,
    color: Colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.primary,
    marginTop: 2,
  },
  orderActions: {
    flexDirection: 'row',
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    borderRadius: 28,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  fabGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 100,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: Colors.textLight,
  },
});
