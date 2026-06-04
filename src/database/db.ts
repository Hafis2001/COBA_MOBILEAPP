import * as SQLite from 'expo-sqlite';

// Use openDatabaseSync for more reliable synchronous access to prevent NPE during init
export const db = SQLite.openDatabaseSync('coba.db');

let _initPromise: Promise<void> | null = null;

export const initDatabase = async () => {
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    try {
      // Basic table creation
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          price REAL NOT NULL,
          imageUri TEXT,
          unit TEXT DEFAULT 'Piece'
        );
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          totalAmount REAL NOT NULL,
          customerName TEXT,
          customerPhone TEXT
        );
        CREATE TABLE IF NOT EXISTS order_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          orderId INTEGER NOT NULL,
          itemId INTEGER NOT NULL,
          quantity REAL NOT NULL,
          price REAL NOT NULL,
          originalPrice REAL,
          FOREIGN KEY (orderId) REFERENCES orders (id),
          FOREIGN KEY (itemId) REFERENCES items (id)
        );
        CREATE TABLE IF NOT EXISTS customers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          phone TEXT,
          lastOrderDate TEXT
        );
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT
        );
        INSERT OR IGNORE INTO settings (key, value) VALUES ('print_size', '2');
      `);
      
      // Separate migration blocks for robustness
      try {
        const tableInfo = await db.getAllAsync<any>("PRAGMA table_info(items)");
        if (!tableInfo.some(col => col.name === 'unit')) {
          await db.execAsync(`ALTER TABLE items ADD COLUMN unit TEXT DEFAULT 'Piece';`);
        }
      } catch (e) { console.error('Migration error (items):', e); }

      try {
        const orderInfo = await db.getAllAsync<any>("PRAGMA table_info(orders)");
        if (!orderInfo.some(col => col.name === 'customerName')) {
          await db.execAsync(`ALTER TABLE orders ADD COLUMN customerName TEXT;`);
        }
        if (!orderInfo.some(col => col.name === 'customerPhone')) {
          await db.execAsync(`ALTER TABLE orders ADD COLUMN customerPhone TEXT;`);
        }
      } catch (e) { console.error('Migration error (orders):', e); }

      try {
        const orderItemsInfo = await db.getAllAsync<any>("PRAGMA table_info(order_items)");
        if (!orderItemsInfo.some(col => col.name === 'originalPrice')) {
          await db.execAsync(`ALTER TABLE order_items ADD COLUMN originalPrice REAL;`);
        }
      } catch (e) { console.error('Migration error (order_items):', e); }
      
      console.log('Database initialized successfully');
    } catch (error) {
      _initPromise = null;
      console.error('Database initialization critical failure:', error);
      throw error;
    }
  })();

  return _initPromise;
};

export interface Item {
  id: number;
  name: string;
  category: string;
  price: number;
  imageUri: string | null;
  unit: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  lastOrderDate: string | null;
}

export interface Order {
  id: number;
  date: string;
  totalAmount: number;
  customerName?: string;
  customerPhone?: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  itemId: number;
  quantity: number;
  price: number;
  originalPrice?: number;
  itemName?: string;
  unit?: string;
}

// Database Helper Functions
export const getItems = async (): Promise<Item[]> => {
  await initDatabase();
  return await db.getAllAsync<Item>('SELECT * FROM items');
};

export const addItem = async (name: string, category: string, price: number, imageUri: string | null, unit: string) => {
  await initDatabase();
  return await db.runAsync(
    'INSERT INTO items (name, category, price, imageUri, unit) VALUES (?, ?, ?, ?, ?)', 
    [name, category, price, imageUri, unit]
  );
};

export const updateItem = async (id: number, name: string, category: string, price: number, imageUri: string | null, unit: string) => {
  await initDatabase();
  return await db.runAsync(
    'UPDATE items SET name = ?, category = ?, price = ?, imageUri = ?, unit = ? WHERE id = ?', 
    [name, category, price, imageUri, unit, id]
  );
};

export const deleteItem = async (id: number) => {
  await initDatabase();
  return await db.runAsync('DELETE FROM items WHERE id = ?', [id]);
};

export const getCustomers = async (): Promise<Customer[]> => {
  await initDatabase();
  return await db.getAllAsync<Customer>('SELECT * FROM customers ORDER BY name ASC');
};

export const saveOrUpdateCustomer = async (name: string, phone?: string) => {
  await initDatabase();
  const existing = await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE name = ?', [name]);
  const now = new Date().toISOString();
  if (existing) {
    return await db.runAsync('UPDATE customers SET phone = ?, lastOrderDate = ? WHERE id = ?', [phone || existing.phone, now, existing.id]);
  } else {
    return await db.runAsync('INSERT INTO customers (name, phone, lastOrderDate) VALUES (?, ?, ?)', [name, phone || '', now]);
  }
};

export const createOrder = async (
  totalAmount: number, 
  items: { itemId: number, quantity: number, price: number, originalPrice?: number }[],
  customerName?: string,
  customerPhone?: string
) => {
  await initDatabase();
  const date = new Date().toISOString();
  const result = await db.runAsync(
    'INSERT INTO orders (date, totalAmount, customerName, customerPhone) VALUES (?, ?, ?, ?)', 
    [date, totalAmount, customerName || '', customerPhone || '']
  );
  const orderId = result.lastInsertRowId;

  for (const item of items) {
    await db.runAsync('INSERT INTO order_items (orderId, itemId, quantity, price, originalPrice) VALUES (?, ?, ?, ?, ?)', 
      [orderId, item.itemId, item.quantity, item.price, item.originalPrice || item.price]);
  }

  if (customerName) {
    await saveOrUpdateCustomer(customerName, customerPhone);
  }

  return orderId;
};

export const getOrders = async (): Promise<Order[]> => {
  await initDatabase();
  return await db.getAllAsync<Order>('SELECT * FROM orders ORDER BY date DESC');
};

export const getOrderItems = async (orderId: number): Promise<OrderItem[]> => {
  await initDatabase();
  return await db.getAllAsync<OrderItem>(`
    SELECT oi.*, i.name as itemName, i.unit 
    FROM order_items oi 
    JOIN items i ON oi.itemId = i.id 
    WHERE oi.orderId = ?
  `, [orderId]);
};

export const getReports = async () => {
  await initDatabase();
  const totalSales = await db.getFirstAsync<{ total: number }>('SELECT SUM(totalAmount) as total FROM orders');
  const orderCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM orders');
  const itemsSold = await db.getAllAsync<{ name: string, totalQty: number }>(`
    SELECT i.name, SUM(oi.quantity) as totalQty
    FROM order_items oi
    JOIN items i ON oi.itemId = i.id
    GROUP BY i.id
    ORDER BY totalQty DESC
  `);
  return { 
    totalSales: totalSales?.total || 0, 
    orderCount: orderCount?.count || 0,
    itemsSold 
  };
};

export const getDetailedReport = async () => {
  await initDatabase();
  return await db.getAllAsync<any>(`
    SELECT o.*, 
      (SELECT GROUP_CONCAT(i.name || ' (' || oi.quantity || ')', ', ') 
       FROM order_items oi 
       JOIN items i ON oi.itemId = i.id 
       WHERE oi.orderId = o.id) as itemBreakdown
    FROM orders o
    ORDER BY o.date DESC
  `);
};

export const getSetting = async (key: string): Promise<string | null> => {
  await initDatabase();
  const res = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return res ? res.value : null;
};

export const updateSetting = async (key: string, value: string) => {
  await initDatabase();
  return await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
};
