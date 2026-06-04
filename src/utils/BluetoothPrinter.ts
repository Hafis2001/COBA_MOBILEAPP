import { Platform, PermissionsAndroid } from 'react-native';
import { getSetting } from '../database/db';

// Dynamic import to prevent crash in environments where the module is null
let BluetoothManager: any = null;
let BluetoothEscposPrinter: any = null;

try {
  const BTModule = require('react-native-bluetooth-escpos-printer');
  BluetoothManager = BTModule.BluetoothManager;
  BluetoothEscposPrinter = BTModule.BluetoothEscposPrinter;
} catch (e) {
  console.warn('Bluetooth module not available');
}

export interface BluetoothDevice {
  name: string;
  address: string;
}

export const isBluetoothAvailable = () => {
  return BluetoothManager !== null && BluetoothEscposPrinter !== null;
};

export const requestBluetoothPermissions = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true;

  try {
    if (Platform.Version >= 31) {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      return (
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED &&
        result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED
      );
    } else {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.error('Permission Request Error:', err);
    return false;
  }
};

export const checkBluetoothEnabled = async (): Promise<boolean> => {
  if (!isBluetoothAvailable()) return false;
  try {
    const enabled = await BluetoothManager.isBluetoothEnabled();
    return enabled === 'true' || enabled === true;
  } catch (error) {
    console.error('BT Enabled Check Error:', error);
    return false;
  }
};

export const enableBluetooth = async (): Promise<boolean> => {
  if (!isBluetoothAvailable()) return false;
  try {
    await BluetoothManager.enableBluetooth();
    return true;
  } catch (error) {
    console.error('BT Enable Error:', error);
    return false;
  }
};

export const scanDevices = async (): Promise<BluetoothDevice[]> => {
  if (!isBluetoothAvailable() || Platform.OS !== 'android') return [];
  
  try {
    const devices = await BluetoothManager.scanDevices();
    const found = JSON.parse(devices);
    return found.found || [];
  } catch (error) {
    console.error('BT Scan Error:', error);
    return [];
  }
};

export const connectDevice = async (address: string): Promise<boolean> => {
  if (!isBluetoothAvailable()) return false;
  try {
    await BluetoothManager.connect(address);
    return true;
  } catch (error) {
    console.error('BT Connect Error:', error);
    return false;
  }
};

export const printReceipt = async (order: any, items: any[]) => {
  if (!isBluetoothAvailable()) {
    throw new Error('Bluetooth printer module not initialized');
  }

  const printSize = await getSetting('print_size') || '2';
  const widthMap: Record<string, number> = { '2': 384, '3': 576, '4': 800 };
  const width = widthMap[printSize] || 384;

  try {
    await BluetoothEscposPrinter.printerInit();
    await BluetoothEscposPrinter.printerLeftSpace(0);
    
    // Header
    await BluetoothEscposPrinter.printerAlign(BluetoothEscposPrinter.ALIGN.CENTER);
    await BluetoothEscposPrinter.printText("COBA\n", { encoding: 'GBK', codepage: 0, widthtimes: 1, heigthtimes: 1, fonttype: 1 });
    await BluetoothEscposPrinter.printText("Ph: 9656038010\n", {});
    await BluetoothEscposPrinter.printText("--------------------------------\n", {});
    
    // Info
    await BluetoothEscposPrinter.printerAlign(BluetoothEscposPrinter.ALIGN.LEFT);
    await BluetoothEscposPrinter.printText(`Order #: ${order.id}\n`, {});
    await BluetoothEscposPrinter.printText(`Date: ${new Date(order.date).toLocaleString()}\n`, {});
    if (order.customerName) await BluetoothEscposPrinter.printText(`Customer: ${order.customerName}\n`, {});
    if (order.customerPhone) await BluetoothEscposPrinter.printText(`Phone: ${order.customerPhone}\n`, {});
    await BluetoothEscposPrinter.printText("--------------------------------\n", {});
    
    // Table Header
    // 2" (32 chars), 3" (48 chars), 4" (64 chars) approx
    const colWidths = printSize === '2' ? [12, 4, 8, 8] : (printSize === '3' ? [20, 6, 10, 12] : [32, 8, 12, 12]);
    await BluetoothEscposPrinter.printColumn(colWidths, 
      [BluetoothEscposPrinter.ALIGN.LEFT, BluetoothEscposPrinter.ALIGN.CENTER, BluetoothEscposPrinter.ALIGN.RIGHT, BluetoothEscposPrinter.ALIGN.RIGHT], 
      ["Item", "Qty", "Price", "Final"], {});
    
    // Items
    for (const item of items) {
      const finalUnitPrice = item.price || 0;
      const qty = item.quantity || 0;
      const baseUnitPrice = item.originalPrice || finalUnitPrice;
      const qtyStr = qty % 1 === 0 ? qty.toString() : qty.toFixed(3);
      
      const priceDisplay = baseUnitPrice > finalUnitPrice 
        ? `${baseUnitPrice.toFixed(0)}(${finalUnitPrice.toFixed(0)})`
        : baseUnitPrice.toFixed(0);

      await BluetoothEscposPrinter.printColumn(colWidths, 
        [BluetoothEscposPrinter.ALIGN.LEFT, BluetoothEscposPrinter.ALIGN.CENTER, BluetoothEscposPrinter.ALIGN.RIGHT, BluetoothEscposPrinter.ALIGN.RIGHT], 
        [
          item.itemName || item.name || 'Item', 
          qtyStr, 
          priceDisplay,
          (finalUnitPrice * qty).toFixed(0)
        ], {});
    }
    
    await BluetoothEscposPrinter.printText("--------------------------------\n", {});
    await BluetoothEscposPrinter.printerAlign(BluetoothEscposPrinter.ALIGN.RIGHT);
    await BluetoothEscposPrinter.printText(`GRAND TOTAL: Rs${order.totalAmount.toFixed(2)}\n`, { fonttype: 1 });
    
    await BluetoothEscposPrinter.printerAlign(BluetoothEscposPrinter.ALIGN.CENTER);
    await BluetoothEscposPrinter.printText("\nThank you for choosing COBA!\n", {});
    await BluetoothEscposPrinter.printText("Visit again!\n\n\n", {});
    
  } catch (error) {
    console.error('BT Print Error:', error);
    throw error;
  }
};
