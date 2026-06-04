import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as SQLite from 'expo-sqlite';
import { Alert } from 'react-native';
import { getDb, initDatabase } from './db';

const DB_NAME = 'coba.db';
const DB_PATH = `${FileSystem.documentDirectory}SQLite/${DB_NAME}`;

export const exportDatabase = async () => {
  try {
    const info = await FileSystem.getInfoAsync(DB_PATH);
    if (!info.exists) {
      Alert.alert('Error', 'Database file not found');
      return;
    }

    const backupUri = `${FileSystem.cacheDirectory}${DB_NAME}_backup_${new Date().getTime()}.db`;
    await FileSystem.copyAsync({ from: DB_PATH, to: backupUri });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(backupUri, {
        mimeType: 'application/octet-stream',
        dialogTitle: 'Backup COBA Database',
        UTI: 'public.database'
      });
    } else {
      Alert.alert('Success', 'Backup created in cache.');
    }
  } catch (error) {
    Alert.alert('Error', 'Failed to export database');
  }
};

export const importDatabase = async () => {
  try {
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (result.canceled) return;

    const selectedFile = result.assets[0];
    const tempDbName = `temp_${new Date().getTime()}.db`;
    const tempDbPath = `${FileSystem.documentDirectory}SQLite/${tempDbName}`;

    // Ensure SQLite folder exists
    const sqliteDir = `${FileSystem.documentDirectory}SQLite`;
    const dirInfo = await FileSystem.getInfoAsync(sqliteDir);
    if (!dirInfo.exists) await FileSystem.makeDirectoryAsync(sqliteDir);

    // Copy imported file to SQLite directory to open it with expo-sqlite
    await FileSystem.copyAsync({ from: selectedFile.uri, to: tempDbPath });

    Alert.alert(
      'Import Data',
      'This will add all items, orders, and customers from the file to your current list. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Merge Data', 
          onPress: async () => {
            try {
              await initDatabase();
              const db = await getDb();
              const tempDb = SQLite.openDatabaseSync(tempDbName);
              
              // 1. Merge Items (by Name)
              const importedItems = await tempDb.getAllAsync<any>('SELECT * FROM items');
              const itemMap: Record<number, number> = {}; // oldId -> newId

              for (const item of importedItems) {
                const existing = await db.getFirstAsync<any>('SELECT id FROM items WHERE name = ?', [item.name]);
                if (existing) {
                  itemMap[item.id] = existing.id;
                } else {
                  const res = await db.runAsync(
                    'INSERT INTO items (name, category, price, imageUri, unit) VALUES (?, ?, ?, ?, ?)',
                    [item.name, item.category, item.price, item.imageUri, item.unit]
                  );
                  itemMap[item.id] = res.lastInsertRowId;
                }
              }

              // 2. Merge Customers (by Name)
              const importedCustomers = await tempDb.getAllAsync<any>('SELECT * FROM customers');
              for (const cust of importedCustomers) {
                const existing = await db.getFirstAsync<any>('SELECT id FROM customers WHERE name = ?', [cust.name]);
                if (!existing) {
                  await db.runAsync(
                    'INSERT INTO customers (name, phone, lastOrderDate) VALUES (?, ?, ?)',
                    [cust.name, cust.phone, cust.lastOrderDate]
                  );
                }
              }

              // 3. Merge Orders & Order Items
              const importedOrders = await tempDb.getAllAsync<any>('SELECT * FROM orders');
              for (const order of importedOrders) {
                // Insert Order
                const res = await db.runAsync(
                  'INSERT INTO orders (date, totalAmount, customerName, customerPhone) VALUES (?, ?, ?, ?)',
                  [order.date, order.totalAmount, order.customerName, order.customerPhone]
                );
                const newOrderId = res.lastInsertRowId;

                // Fetch and Insert Order Items
                const importedOrderItems = await tempDb.getAllAsync<any>('SELECT * FROM order_items WHERE orderId = ?', [order.id]);
                for (const oi of importedOrderItems) {
                  const newItemId = itemMap[oi.itemId];
                  if (newItemId) {
                    await db.runAsync(
                      'INSERT INTO order_items (orderId, itemId, quantity, price, originalPrice) VALUES (?, ?, ?, ?, ?)',
                      [newOrderId, newItemId, oi.quantity, oi.price, oi.originalPrice]
                    );
                  }
                }
              }

              // Clean up: Close database before deleting the file
              await tempDb.closeAsync();
              await FileSystem.deleteAsync(tempDbPath, { idempotent: true });
              Alert.alert('Success', 'Data merged successfully! All records have been added.');
            } catch (e) {
              console.error('Merge Error:', e);
              Alert.alert('Error', 'Failed to merge data. Ensure the file is a valid COBA backup.');
            }
          }
        }
      ]
    );
  } catch (error) {
    Alert.alert('Error', 'Failed to read backup file');
  }
};
