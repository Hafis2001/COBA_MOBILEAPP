import { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Image, TextInput, Alert, ScrollView, Modal, Dimensions, StatusBar, Platform } from 'react-native';
import { getItems, createOrder, getCustomers, Item, Customer } from '../../src/database/db';
import Colors from '../../src/constants/Colors';
import { Plus, Minus, ShoppingCart, Trash2, Search, Package, User, Phone, X, Edit3, ChevronRight, UserPlus, Filter } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { generateBillPdf, sharePdf } from '../../src/utils/pdf';
import BluetoothModal from '../../src/components/BluetoothModal';
import { printReceipt } from '../../src/utils/BluetoothPrinter';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
const COLUMN_WIDTH = (width - 48) / 2;

interface CartItem extends Item {
  quantity: number;
  offerPrice: number;
  selectedUnit: string;
}

const UNITS = ['Piece', 'Box', 'Kg'];

export default function ProductsScreen() {
  const [items, setItems] = useState<Item[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [btModalVisible, setBtModalVisible] = useState(false);
  const [selectionModalVisible, setSelectionModalVisible] = useState(false);
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  
  const [selectedProduct, setSelectedProduct] = useState<Item | null>(null);
  const [selectionQty, setSelectionQty] = useState('1');
  const [selectionUnit, setSelectionUnit] = useState('Piece');
  const [selectionPrice, setSelectionPrice] = useState(''); // Unit Price
  const [selectionTotal, setSelectionTotal] = useState(''); // Total Price

  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [editingTotal, setEditingTotal] = useState(''); // Total price being edited

  const router = useRouter();
  const insets = useSafeAreaInsets();

  const loadData = async () => {
    const [itemsData, customersData] = await Promise.all([getItems(), getCustomers()]);
    setItems(itemsData);
    setCustomers(customersData);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    (c.phone && c.phone.includes(customerSearch))
  );

  const openSelectionModal = (product: Item) => {
    setSelectedProduct(product);
    setSelectionQty('1');
    setSelectionUnit(product.unit || 'Piece');
    setSelectionPrice(product.price.toString());
    setSelectionTotal(product.price.toString());
    setSelectionModalVisible(true);
  };

  // Helper to handle Selection Qty change
  const handleSelectionQtyChange = (val: string) => {
    setSelectionQty(val);
    const qty = parseFloat(val) || 0;
    const unitPrice = parseFloat(selectionPrice) || 0;
    setSelectionTotal((qty * unitPrice).toFixed(2));
  };

  // Helper to handle Selection Total change (Back-calculate Unit Price)
  const handleSelectionTotalChange = (val: string) => {
    setSelectionTotal(val);
    const total = parseFloat(val) || 0;
    const qty = parseFloat(selectionQty) || 1;
    if (qty > 0) {
      setSelectionPrice((total / qty).toString());
    }
  };

  const addToCartFromSelection = () => {
    if (!selectedProduct) return;
    
    const qty = parseFloat(selectionQty) || 1;
    const price = parseFloat(selectionPrice) || selectedProduct.price;

    setCart(prev => {
      const existing = prev.find(i => i.id === selectedProduct.id);
      if (existing) {
        return prev.map(i => i.id === selectedProduct.id ? { 
          ...i, 
          quantity: i.quantity + qty,
          offerPrice: price,
          selectedUnit: selectionUnit
        } : i);
      }
      return [...prev, { 
        ...selectedProduct, 
        quantity: qty, 
        offerPrice: price, 
        selectedUnit: selectionUnit 
      }];
    });
    setSelectionModalVisible(false);
  };

  const removeFromCart = useCallback((id: number) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === id);
      if (existing && existing.quantity > 1) {
        return prev.map(i => i.id === id ? { ...i, quantity: i.quantity - 1 } : i);
      }
      return prev.filter(i => i.id !== id);
    });
  }, []);

  const deleteFromCart = (id: number) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const openEditModal = (item: CartItem) => {
    setEditingItem({ ...item });
    setEditingTotal((item.offerPrice * item.quantity).toFixed(2));
    setEditModalVisible(true);
  };

  // Helper to handle Edit Qty change
  const handleEditQtyChange = (val: string) => {
    if (!editingItem) return;
    const qty = parseFloat(val) || 0;
    setEditingItem({ ...editingItem, quantity: qty });
    setEditingTotal((qty * editingItem.offerPrice).toFixed(2));
  };

  // Helper to handle Edit Total change (Back-calculate Unit Price)
  const handleEditTotalChange = (val: string) => {
    if (!editingItem) return;
    setEditingTotal(val);
    const total = parseFloat(val) || 0;
    const qty = editingItem.quantity || 1;
    if (qty > 0) {
      setEditingItem({ ...editingItem, offerPrice: total / qty });
    }
  };

  const saveEdit = () => {
    if (editingItem) {
      setCart(prev => prev.map(i => i.id === editingItem.id ? editingItem : i));
      setEditModalVisible(false);
      setEditingItem(null);
    }
  };

  const total = cart.reduce((sum, item) => sum + (item.offerPrice * item.quantity), 0);

  const [lastOrderId, setLastOrderId] = useState<number | null>(null);
  const [lastOrderTotal, setLastOrderTotal] = useState(0);
  const [lastOrderItems, setLastOrderItems] = useState<any[]>([]);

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
          price: i.offerPrice,
          originalPrice: i.price
        })),
        customerName,
        customerPhone
      );
      
      setLastOrderId(orderId as number);
      setLastOrderTotal(total);
      setLastOrderItems(cart.map(c => ({ ...c, price: c.offerPrice, itemName: c.name })));

      Alert.alert(
        'Order Placed!',
        'Select an action',
        [
          { text: 'Done', onPress: () => { resetAll(); setCartModalVisible(false); } },
          { 
            text: 'Print (BT)', 
            onPress: () => setBtModalVisible(true)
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
                cart.map(c => ({ ...c, price: c.offerPrice, originalPrice: c.price, itemName: c.name, unit: c.selectedUnit })) as any
              );
              await sharePdf(uri);
              resetAll();
              setCartModalVisible(false);
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to place order');
    }
  };

  const onDeviceSelected = async () => {
    if (lastOrderId) {
      try {
        await printReceipt(
          { id: lastOrderId, date: new Date().toISOString(), totalAmount: lastOrderTotal, customerName, customerPhone },
          lastOrderItems
        );
        Alert.alert('Success', 'Printing receipt...');
        resetAll();
        setCartModalVisible(false);
      } catch (error) {
        Alert.alert('Print Error', 'Failed to print via Bluetooth.');
      }
    }
  };

  const selectCustomer = (customer: Customer) => {
    setCustomerName(customer.name);
    setCustomerPhone(customer.phone || '');
    setCustomerModalVisible(false);
  };

  const clearCustomer = () => {
    setCustomerName('');
    setCustomerPhone('');
  };

  const resetAll = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
  };

  const renderProductItem = ({ item }: { item: Item }) => (
    <TouchableOpacity 
      style={styles.itemCard} 
      onPress={() => openSelectionModal(item)}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        {item.imageUri ? (
          <Image source={{ uri: item.imageUri }} style={styles.itemImage} resizeMode="cover" />
        ) : (
          <LinearGradient
            colors={[Colors.primaryLight, '#fff']}
            style={styles.placeholderImage}
          >
            <Package color={Colors.primary} size={40} opacity={0.2} />
          </LinearGradient>
        )}
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeText}>{item.category}</Text>
        </View>
      </View>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
        <View style={styles.itemPriceRow}>
          <Text style={styles.itemPrice}>₹{item.price.toFixed(0)}</Text>
          <Text style={styles.itemUnit}>/ {item.unit}</Text>
        </View>
      </View>
      <View style={styles.addButton}>
        <Plus size={16} color="#fff" />
      </View>
    </TouchableOpacity>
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
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>COBA Shop</Text>
            <Text style={styles.headerSubtitle}>Premium Drinks & Spices</Text>
          </View>
          <TouchableOpacity 
            style={styles.customerHeader}
            onPress={() => setCustomerModalVisible(true)}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
              style={styles.customerHeaderGradient}
            >
              <User size={18} color="#fff" />
              <View style={{ marginLeft: 8, maxWidth: 100 }}>
                <Text style={styles.customerHeaderText} numberOfLines={1}>
                  {customerName || 'Select Customer'}
                </Text>
              </View>
              {customerName ? (
                <TouchableOpacity onPress={clearCustomer} style={{ marginLeft: 4 }}>
                  <X size={14} color="#fff" />
                </TouchableOpacity>
              ) : (
                <ChevronRight size={14} color="#fff" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.searchBar}>
          <Search size={20} color={Colors.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            value={search}
            onChangeText={setSearch}
            placeholderTextColor={Colors.textLight}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={18} color={Colors.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      <View style={styles.mainContent}>
        <FlatList
          data={filteredItems}
          numColumns={2}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={[styles.listContent, { paddingBottom: 140 + insets.bottom }]}
          renderItem={renderProductItem}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Package size={64} color={Colors.border} />
              <Text style={styles.emptyText}>No items found</Text>
            </View>
          }
        />
      </View>

      {/* Floating Cart Bar */}
      {cart.length > 0 && (
        <TouchableOpacity 
          style={[styles.cartBar, { bottom: 100 + insets.bottom }]} 
          onPress={() => setCartModalVisible(true)}
          activeOpacity={0.9}
        >
          <LinearGradient
            colors={Colors.gradient}
            style={styles.cartGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <View style={styles.cartLeft}>
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cart.reduce((s, i) => s + i.quantity, 0)}</Text>
              </View>
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.cartLabel}>Total Amount</Text>
                <Text style={styles.cartTotalValue}>₹{total.toFixed(2)}</Text>
              </View>
            </View>
            <View style={styles.cartRight}>
              <Text style={styles.viewCartText}>View Cart</Text>
              <ShoppingCart color="#fff" size={20} />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      )}

      {/* Customer Selection Modal */}
      <Modal visible={customerModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.customerModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Customer</Text>
              <TouchableOpacity onPress={() => setCustomerModalVisible(false)}><X size={24} color={Colors.text} /></TouchableOpacity>
            </View>

            <View style={styles.customerSearchBox}>
              <Search size={18} color={Colors.textLight} />
              <TextInput 
                style={styles.customerSearchInput}
                placeholder="Search or type new name..."
                value={customerSearch}
                onChangeText={setCustomerSearch}
              />
            </View>

            <FlatList
              data={filteredCustomers}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={{ paddingBottom: 20 }}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.customerCard}
                  onPress={() => selectCustomer(item)}
                >
                  <View style={styles.customerAvatar}>
                    <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 15 }}>
                    <Text style={styles.customerCardName}>{item.name}</Text>
                    {item.phone ? <Text style={styles.customerCardPhone}>{item.phone}</Text> : null}
                  </View>
                  <ChevronRight size={18} color={Colors.border} />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                customerSearch.length > 0 ? (
                  <TouchableOpacity 
                    style={styles.addNewCustomerCard}
                    onPress={() => {
                      setCustomerName(customerSearch);
                      setCustomerPhone('');
                      setCustomerModalVisible(false);
                    }}
                  >
                    <UserPlus size={24} color={Colors.primary} />
                    <Text style={styles.addNewText}>Add "{customerSearch}" as new customer</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.emptyText}>No customers found</Text>
                )
              }
            />
            
            {customerSearch.length > 0 && (
              <View style={styles.phoneInputRow}>
                <Text style={styles.editLabel}>Phone (Optional)</Text>
                <TextInput 
                  style={styles.editInput}
                  placeholder="Enter phone number..."
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  keyboardType="phone-pad"
                />
                <TouchableOpacity 
                  style={styles.saveEditBtn}
                  onPress={() => {
                    setCustomerName(customerSearch);
                    setCustomerModalVisible(false);
                  }}
                >
                  <Text style={styles.saveEditBtnText}>Use This Customer</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Product Selection Modal */}
      <Modal visible={selectionModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.selectionModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add to Cart</Text>
              <TouchableOpacity onPress={() => setSelectionModalVisible(false)}><X size={24} color={Colors.text} /></TouchableOpacity>
            </View>
            {selectedProduct && (
              <ScrollView>
                <Text style={styles.itemNameLarge}>{selectedProduct.name}</Text>
                <Text style={styles.editLabel}>Quantity</Text>
                <View style={styles.qtyRow}>
                  <TouchableOpacity onPress={() => handleSelectionQtyChange((Math.max(0, parseFloat(selectionQty)-1)).toString())} style={styles.qtyActionBtn}><Minus size={20} color={Colors.primary} /></TouchableOpacity>
                  <TextInput style={[styles.editInput, { flex: 1, textAlign: 'center', marginHorizontal: 15 }]} value={selectionQty} onChangeText={handleSelectionQtyChange} keyboardType="decimal-pad" />
                  <TouchableOpacity onPress={() => handleSelectionQtyChange((parseFloat(selectionQty)+1).toString())} style={styles.qtyActionBtn}><Plus size={20} color={Colors.primary} /></TouchableOpacity>
                </View>

                <Text style={styles.editLabel}>Unit</Text>
                <View style={styles.unitSelector}>
                  {UNITS.map(u => (
                    <TouchableOpacity key={u} style={[styles.unitBtn, selectionUnit === u && styles.unitBtnActive]} onPress={() => setSelectionUnit(u)}>
                      <Text style={[styles.unitBtnText, selectionUnit === u && styles.unitBtnTextActive]}>{u}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.priceGrid}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.editLabel}>Unit Price</Text>
                    <TextInput style={styles.editInput} value={selectionPrice} editable={false} selectTextOnFocus={false} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.editLabel}>Final Price</Text>
                    <TextInput style={[styles.editInput, { fontWeight: 'bold', color: Colors.primary }]} value={selectionTotal} onChangeText={handleSelectionTotalChange} keyboardType="decimal-pad" />
                  </View>
                </View>

                <TouchableOpacity style={styles.saveEditBtn} onPress={addToCartFromSelection}>
                  <Text style={styles.saveEditBtnText}>Add to Cart - ₹{parseFloat(selectionTotal || '0').toFixed(2)}</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Cart Modal */}
      <Modal visible={cartModalVisible} animationType="slide" transparent>
        <View style={styles.cartModalOverlay}>
          <View style={styles.cartModalContent}>
            <View style={styles.cartHeader}>
              <ShoppingCart size={24} color={Colors.primary} />
              <Text style={styles.cartTitle}>Your Cart ({cart.length})</Text>
              <TouchableOpacity onPress={() => setCartModalVisible(false)}><X size={24} color={Colors.text} /></TouchableOpacity>
            </View>
            <ScrollView style={styles.cartList}>
              {cart.map(item => (
                <View key={item.id} style={styles.cartItem}>
                  <View style={styles.cartItemInfo}>
                    <Text style={styles.cartItemName}>{item.name}</Text>
                    <Text style={styles.cartItemPrice}>₹{(item.offerPrice * item.quantity).toFixed(2)} {item.offerPrice < item.price && <Text style={styles.origPriceSmall}>(Orig: ₹{item.price})</Text>}</Text>
                    <Text style={styles.unitTextSmall}>{item.quantity % 1 === 0 ? item.quantity : item.quantity.toFixed(3)} {item.selectedUnit}</Text>
                  </View>
                  <View style={styles.cartActions}>
                    <TouchableOpacity onPress={() => openEditModal(item)} style={styles.editBtn}><Edit3 size={18} color={Colors.primary} /></TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteFromCart(item.id)} style={styles.deleteBtn}><Trash2 size={18} color={Colors.error} /></TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.cartFooter}>
              <View style={styles.totalRow}><Text style={styles.totalLabel}>Grand Total</Text><Text style={styles.totalValue}>₹{total.toFixed(2)}</Text></View>
              <TouchableOpacity style={[styles.checkoutButton, cart.length === 0 && styles.disabledButton]} onPress={handleCheckout} disabled={cart.length === 0}>
                <Text style={styles.checkoutText}>Complete Order & Print</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Cart Item Modal */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.editModalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Edit3 size={20} color={Colors.primary} />
                <Text style={styles.modalTitle}>Adjust Item</Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}><X size={24} color={Colors.text} /></TouchableOpacity>
            </View>
            {editingItem && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.itemNameLarge}>{editingItem.name}</Text>
                
                <View style={styles.editSection}>
                  <Text style={styles.editLabel}>Quantity</Text>
                  <View style={styles.qtyRow}>
                    <TouchableOpacity onPress={() => handleEditQtyChange((Math.max(0, editingItem.quantity - 1)).toString())} style={styles.qtyActionBtn}><Minus size={20} color={Colors.primary} /></TouchableOpacity>
                    <TextInput style={[styles.editInput, { flex: 1, textAlign: 'center', marginHorizontal: 15 }]} value={editingItem.quantity.toString()} onChangeText={handleEditQtyChange} keyboardType="decimal-pad" />
                    <TouchableOpacity onPress={() => handleEditQtyChange((editingItem.quantity + 1).toString())} style={styles.qtyActionBtn}><Plus size={20} color={Colors.primary} /></TouchableOpacity>
                  </View>
                </View>

                <View style={styles.editSection}>
                  <Text style={styles.editLabel}>Unit</Text>
                  <View style={styles.unitSelector}>
                    {UNITS.map(u => (
                      <TouchableOpacity key={u} style={[styles.unitBtn, editingItem.selectedUnit === u && styles.unitBtnActive]} onPress={() => setEditingItem({ ...editingItem, selectedUnit: u })}>
                        <Text style={[styles.unitBtnText, editingItem.selectedUnit === u && styles.unitBtnTextActive]}>{u}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.priceGrid}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.editLabel}>Unit Price</Text>
                    <TextInput style={styles.editInput} value={editingItem.offerPrice.toFixed(2)} editable={false} selectTextOnFocus={false} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.editLabel}>Final Price</Text>
                    <TextInput style={[styles.editInput, { fontWeight: 'bold', color: Colors.primary }]} value={editingTotal} onChangeText={handleEditTotalChange} keyboardType="decimal-pad" />
                  </View>
                </View>

                <TouchableOpacity style={styles.saveEditBtn} onPress={saveEdit}>
                  <Text style={styles.saveEditBtnText}>Update Cart - ₹{parseFloat(editingTotal || '0').toFixed(2)}</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <BluetoothModal visible={btModalVisible} onClose={() => setBtModalVisible(false)} onDeviceSelected={onDeviceSelected} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: Colors.background 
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
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  customerHeader: {
    borderRadius: 15,
    overflow: 'hidden',
  },
  customerHeaderGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  customerHeaderText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '600',
  },
  searchBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#fff', 
    borderRadius: 15, 
    paddingHorizontal: 15, 
    height: 50,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  searchInput: { 
    flex: 1, 
    marginLeft: 10, 
    fontSize: 16, 
    color: Colors.text 
  },
  mainContent: { 
    flex: 1 
  },
  listContent: { 
    padding: 12, 
    paddingBottom: 100 
  },
  itemCard: { 
    width: COLUMN_WIDTH, 
    backgroundColor: Colors.surface, 
    borderRadius: 20, 
    margin: 8, 
    overflow: 'hidden', 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  imageContainer: {
    width: '100%',
    height: 140,
    backgroundColor: '#F0F0F0',
  },
  itemImage: { 
    width: '100%', 
    height: '100%' 
  },
  placeholderImage: { 
    flex: 1,
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  categoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  itemInfo: { 
    padding: 12 
  },
  itemName: { 
    fontSize: 15, 
    fontWeight: '700', 
    color: Colors.text 
  },
  itemPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  itemPrice: { 
    fontSize: 16, 
    color: Colors.primary, 
    fontWeight: 'bold' 
  },
  itemUnit: {
    fontSize: 12,
    color: Colors.textLight,
    marginLeft: 2,
  },
  addButton: { 
    position: 'absolute', 
    right: 10, 
    bottom: 10, 
    backgroundColor: Colors.primary, 
    width: 32, 
    height: 32, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center', 
    elevation: 4 
  },
  cartBar: { 
    position: 'absolute', 
    bottom: 20, 
    right: 20, 
    left: 20, 
    borderRadius: 20, 
    overflow: 'hidden',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  cartGradient: {
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20, 
    paddingVertical: 12,
  },
  cartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartBadge: { 
    backgroundColor: '#fff', 
    width: 28, 
    height: 28, 
    borderRadius: 10, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  cartBadgeText: { 
    color: Colors.primary, 
    fontSize: 14, 
    fontWeight: 'bold' 
  },
  cartLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cartTotalValue: { 
    color: '#fff', 
    fontSize: 18, 
    fontWeight: 'bold' 
  },
  cartRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  viewCartText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 100,
  },
  emptyText: { 
    marginTop: 16,
    fontSize: 16, 
    color: Colors.textLight 
  },
  // Modal styles (refined)
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.5)', 
    justifyContent: 'center', 
    padding: 20 
  },
  priceGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  editSection: {
    marginBottom: 20,
  },
  selectionModalContent: {
    backgroundColor: '#fff',
    width: '92%',
    maxHeight: '85%',
    padding: 24,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    elevation: 15,
  },
  editModalContent: {
    backgroundColor: '#fff',
    width: '92%',
    maxHeight: '85%',
    padding: 24,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    elevation: 15,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  modalHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20 
  },
  modalTitle: { 
    fontSize: 22, 
    fontWeight: 'bold',
    color: Colors.text,
  },
  itemNameLarge: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    color: Colors.primary, 
    marginBottom: 15 
  },
  editLabel: { 
    fontSize: 13, 
    color: Colors.textLight, 
    marginBottom: 8, 
    marginTop: 16,
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  editInput: { 
    backgroundColor: Colors.background,
    borderRadius: 12, 
    padding: 14, 
    fontSize: 16,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qtyRow: { 
    flexDirection: 'row', 
    alignItems: 'center',
    gap: 15,
  },
  qtyActionBtn: { 
    width: 50, 
    height: 50, 
    borderRadius: 15, 
    backgroundColor: '#fff', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  unitSelector: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    gap: 10,
    marginTop: 4,
  },
  unitBtn: { 
    paddingHorizontal: 16, 
    paddingVertical: 10, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: Colors.border,
    backgroundColor: '#fff',
  },
  unitBtnActive: { 
    backgroundColor: Colors.primary, 
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  unitBtnText: { 
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },
  unitBtnTextActive: { 
    color: '#fff', 
    fontWeight: 'bold' 
  },
  saveEditBtn: { 
    backgroundColor: Colors.primary, 
    padding: 18, 
    borderRadius: 16, 
    alignItems: 'center', 
    marginTop: 30,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  saveEditBtnText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    fontSize: 18 
  },
  // Customer modal refinements
  customerModalContent: { 
    backgroundColor: Colors.surface, 
    borderTopLeftRadius: 30, 
    borderTopRightRadius: 30, 
    height: '85%', 
    padding: 24 
  },
  customerSearchBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: Colors.background, 
    borderRadius: 15, 
    paddingHorizontal: 15, 
    height: 54, 
    marginBottom: 20, 
    borderWidth: 1, 
    borderColor: Colors.border 
  },
  customerSearchInput: { 
    flex: 1, 
    marginLeft: 12, 
    fontSize: 16 
  },
  customerCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#fff', 
    borderRadius: 20, 
    padding: 16, 
    marginBottom: 12, 
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  customerAvatar: { 
    width: 46, 
    height: 46, 
    borderRadius: 15, 
    backgroundColor: Colors.primaryLight, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  avatarText: { 
    color: Colors.primary, 
    fontWeight: 'bold', 
    fontSize: 20 
  },
  customerCardName: { 
    fontSize: 16, 
    fontWeight: '700', 
    color: Colors.text 
  },
  customerCardPhone: { 
    fontSize: 13, 
    color: Colors.textLight, 
    marginTop: 2 
  },
  addNewCustomerCard: { 
    alignItems: 'center', 
    padding: 30, 
    borderStyle: 'dashed', 
    borderWidth: 2, 
    borderColor: Colors.primary, 
    borderRadius: 24, 
    marginTop: 20,
    backgroundColor: Colors.primaryLight,
  },
  addNewText: { 
    marginTop: 12, 
    fontSize: 15, 
    color: Colors.primary, 
    fontWeight: 'bold' 
  },
  // Cart modal refinements
  cartModalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.5)', 
    justifyContent: 'flex-end' 
  },
  cartModalContent: { 
    backgroundColor: Colors.surface, 
    borderTopLeftRadius: 30, 
    borderTopRightRadius: 30, 
    height: '85%', 
    padding: 24 
  },
  cartHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginBottom: 24, 
    paddingBottom: 16,
    borderBottomWidth: 1, 
    borderBottomColor: Colors.border 
  },
  cartTitle: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    marginLeft: 15, 
    flex: 1,
    color: Colors.text,
  },
  cartItem: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingVertical: 16, 
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(0,0,0,0.05)' 
  },
  cartItemName: { 
    fontSize: 16, 
    fontWeight: '700', 
    color: Colors.text 
  },
  cartItemPrice: { 
    fontSize: 14, 
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  origPriceSmall: { 
    fontSize: 11, 
    color: Colors.textLight, 
    textDecorationLine: 'line-through',
    fontWeight: '400',
  },
  cartFooter: { 
    marginTop: 20, 
    paddingTop: 20, 
    borderTopWidth: 1, 
    borderTopColor: Colors.border 
  },
  totalRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    marginBottom: 20 
  },
  totalValue: { 
    fontSize: 26, 
    fontWeight: 'bold', 
    color: Colors.primary 
  },
  checkoutButton: { 
    backgroundColor: Colors.primary, 
    padding: 18, 
    borderRadius: 20, 
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
});
