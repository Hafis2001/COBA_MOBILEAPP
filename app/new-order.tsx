import { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Image, TextInput, Alert, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getItems, createOrder, Item } from '../src/database/db';
import Colors from '../src/constants/Colors';
import { Plus, Minus, ShoppingCart, Trash2, Search, Package, User, Phone } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { generateBillPdf, sharePdf, printPdf } from '../src/utils/pdf';

interface CartItem extends Item {
  quantity: number;
}

export default function NewOrderScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    const data = await getItems();
    setItems(data);
  };

  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (item: Item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const removeFromCart = (id: number) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === id);
      if (existing && existing.quantity > 1) {
        return prev.map(i => i.id === id ? { ...i, quantity: i.quantity - 1 } : i);
      }
      return prev.filter(i => i.id !== id);
    });
  };

  const deleteFromCart = (id: number) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert('Error', 'Cart is empty');
      return;
    }

    try {
      const orderId = await createOrder(
        total, 
        cart.map(i => ({ 
          itemId: i.id, 
          quantity: i.quantity, 
          price: i.price 
        })),
        customerName,
        customerPhone
      );
      
      Alert.alert(
        'Order Placed!',
        'What would you like to do with the bill?',
        [
          { text: 'Cancel', onPress: () => router.back(), style: 'cancel' },
          { 
            text: 'Print', 
            onPress: async () => {
              const uri = await generateBillPdf(
                { 
                  id: orderId as number, 
                  date: new Date().toISOString(), 
                  totalAmount: total,
                  customerName,
                  customerPhone
                }, 
                cart
              );
              await printPdf(uri);
              router.back();
            }
          },
          { 
            text: 'Share', 
            onPress: async () => {
              const uri = await generateBillPdf(
                { 
                  id: orderId as number, 
                  date: new Date().toISOString(), 
                  totalAmount: total,
                  customerName,
                  customerPhone
                }, 
                cart
              );
              await sharePdf(uri);
              router.back();
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to place order');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Search size={20} color={Colors.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search items..."
            value={search}
            onChangeText={setSearch}
          />
        </View>
        
        <View style={styles.customerInfoContainer}>
          <View style={styles.inputField}>
            <User size={18} color={Colors.textLight} />
            <TextInput
              style={styles.customerInput}
              placeholder="Customer Name"
              value={customerName}
              onChangeText={setCustomerName}
            />
          </View>
          <View style={[styles.inputField, { marginLeft: 8 }]}>
            <Phone size={18} color={Colors.textLight} />
            <TextInput
              style={styles.customerInput}
              placeholder="Phone Number"
              value={customerPhone}
              onChangeText={setCustomerPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>
      </View>

      <View style={styles.mainContent}>
        {/* Items Grid */}
        <View style={styles.itemsSection}>
          <FlatList
            data={filteredItems}
            numColumns={2}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.itemCard} onPress={() => addToCart(item)}>
                {item.imageUri ? (
                  <Image source={{ uri: item.imageUri }} style={styles.itemImage} />
                ) : (
                  <View style={[styles.itemImage, styles.placeholderImage]}>
                    <Package color={Colors.textLight} size={24} />
                  </View>
                )}
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemPrice}>₹{item.price.toFixed(2)} / {item.unit}</Text>
                <View style={styles.addButton}>
                  <Plus size={16} color="#fff" />
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No items found</Text>
            }
          />
        </View>

        {/* Cart Summary */}
        <View style={styles.cartSection}>
          <View style={styles.cartHeader}>
            <ShoppingCart size={20} color={Colors.primary} />
            <Text style={styles.cartTitle}>Cart ({cart.length})</Text>
          </View>
          
          <ScrollView style={styles.cartList}>
            {cart.map(item => (
              <View key={item.id} style={styles.cartItem}>
                <View style={styles.cartItemInfo}>
                  <Text style={styles.cartItemName}>{item.name}</Text>
                  <Text style={styles.cartItemPrice}>₹{(item.price * item.quantity).toFixed(2)} ({item.quantity} {item.unit})</Text>
                </View>
                <View style={styles.quantityControls}>
                  <TouchableOpacity onPress={() => removeFromCart(item.id)} style={styles.qtyBtn}>
                    <Minus size={16} color={Colors.primary} />
                  </TouchableOpacity>
                  <Text style={styles.qtyText}>{item.quantity}</Text>
                  <TouchableOpacity onPress={() => addToCart(item)} style={styles.qtyBtn}>
                    <Plus size={16} color={Colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteFromCart(item.id)} style={[styles.qtyBtn, { marginLeft: 8 }]}>
                    <Trash2 size={16} color={Colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalValue}>₹{total.toFixed(2)}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.checkoutButton, cart.length === 0 && styles.disabledButton]} 
              onPress={handleCheckout}
              disabled={cart.length === 0}
            >
              <Text style={styles.checkoutText}>Checkout</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    padding: 16,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 45,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: Colors.text,
  },
  customerInfoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inputField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
  },
  customerInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 14,
    color: Colors.text,
  },
  mainContent: {
    flex: 1,
    flexDirection: 'column',
  },
  itemsSection: {
    flex: 1.5,
    padding: 8,
  },
  itemCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 10,
    margin: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  itemImage: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    marginBottom: 8,
  },
  placeholderImage: {
    backgroundColor: Colors.indigoLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.text,
    textAlign: 'center',
  },
  itemPrice: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: 'bold',
    marginTop: 4,
  },
  addButton: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: Colors.secondary,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartSection: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
    color: Colors.text,
  },
  cartList: {
    flex: 1,
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 16,
    color: Colors.text,
  },
  cartItemPrice: {
    fontSize: 14,
    color: Colors.textLight,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  qtyText: {
    marginHorizontal: 10,
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    marginTop: 16,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  totalLabel: {
    fontSize: 18,
    color: Colors.textLight,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.primary,
  },
  checkoutButton: {
    backgroundColor: Colors.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: Colors.border,
  },
  checkoutText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 20,
    color: Colors.textLight,
  }
});
