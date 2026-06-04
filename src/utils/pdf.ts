import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Asset } from 'expo-asset';
import { Alert, Platform, Linking } from 'react-native';
import { Order, Item, OrderItem } from '../database/db';

export const generateBillPdf = async (order: Order, cart: OrderItem[]) => {
  let logoBase64 = '';
  try {
    const asset = Asset.fromModule(require('../../assets/images/icon.png'));
    await asset.downloadAsync();
    if (asset.localUri) {
      logoBase64 = await FileSystem.readAsStringAsync(asset.localUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
    }
  } catch (e) {
    console.warn('Logo asset not found, using text-only header');
  }

  // Receipt size HTML (optimized for 58mm/80mm thermal printers)
  const html = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
        <style>
          @page { margin: 0; }
          body { 
            font-family: 'Helvetica', 'Arial', sans-serif; 
            padding: 20px; 
            color: #333; 
            max-width: 500px; 
            margin: 0 auto;
            background-color: #fff;
          }
          .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #800020; padding-bottom: 15px; }
          .logo { width: 80px; height: 80px; margin-bottom: 10px; border-radius: 15px; }
          .brand { font-size: 28px; font-weight: bold; color: #800020; letter-spacing: 2px; text-transform: uppercase; }
          .subtitle { font-size: 14px; margin-top: 5px; color: #666; font-weight: 500; }
          .info { font-size: 12px; margin-bottom: 20px; line-height: 1.6; display: flex; justify-content: space-between; flex-wrap: wrap; }
          .info-block { min-width: 45%; margin-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th { border-bottom: 2px solid #800020; text-align: left; padding: 12px 5px; font-size: 13px; color: #800020; text-transform: uppercase; }
          td { padding: 12px 5px; border-bottom: 1px solid #eee; font-size: 12px; }
          .total-section { text-align: right; font-size: 20px; font-weight: bold; padding-top: 20px; color: #800020; border-top: 2px dashed #eee; }
          .footer { text-align: center; margin-top: 40px; font-size: 11px; border-top: 1px solid #eee; padding-top: 20px; color: #777; line-height: 1.5; }
          .text-right { text-align: right; }
          .discount-text { font-size: 10px; color: #800020; font-style: italic; margin-top: 2px; display: block; }
        </style>
      </head>
      <body>
        <div class="header">
          ${logoBase64 ? `<img src="data:image/png;base64,${logoBase64}" class="logo" />` : ''}
          <div class="brand">COBA</div>
          <div class="subtitle">Ph: 9656038010</div>
        </div>
        
        <div class="info">
          <div class="info-block">
            <strong>Order Details:</strong><br>
            ID: #${order.id}<br>
            Date: ${new Date(order.date).toLocaleString()}
          </div>
          <div class="info-block" style="text-align: right;">
            <strong>Customer Details:</strong><br>
            ${order.customerName ? `${order.customerName}<br>` : 'Cash Customer<br>'}
            ${order.customerPhone ? `${order.customerPhone}` : ''}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40%">Item</th>
              <th style="width: 15%" class="text-right">Qty</th>
              <th style="width: 20%" class="text-right">Price</th>
              <th style="width: 25%" class="text-right">Final Price</th>
            </tr>
          </thead>
          <tbody>
            ${cart.map(item => {
              const finalUnitPrice = item.price || 0;
              const qty = item.quantity || 0;
              const baseUnitPrice = item.originalPrice || finalUnitPrice;
              const hasDiscount = baseUnitPrice > finalUnitPrice;
              
              const priceDisplay = hasDiscount 
                ? `${baseUnitPrice.toFixed(0)} (${finalUnitPrice.toFixed(0)})` 
                : baseUnitPrice.toFixed(0);

              return `
                <tr>
                  <td>
                    ${item.itemName || 'Item'}
                  </td>
                  <td class="text-right">${qty % 1 === 0 ? qty.toString() : qty.toFixed(3)}</td>
                  <td class="text-right">₹${priceDisplay}</td>
                  <td class="text-right">₹${(finalUnitPrice * qty).toFixed(0)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>

        <div class="total-section">
          GRAND TOTAL: ₹${order.totalAmount.toFixed(2)}
        </div>

        <div class="footer">
          Thank you for choosing COBA!<br>
          Visit again!
        </div>
      </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({ html });
    return uri;
  } catch (error) {
    console.error('PDF Generation Error:', error);
    throw error;
  }
};

export const openBluetoothSettings = () => {
  if (Platform.OS === 'android') {
    Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS');
  } else {
    Linking.openURL('App-Prefs:root=Bluetooth');
  }
};

export const printPdf = async (uri: string) => {
  try {
    if (Platform.OS === 'android') {
      Alert.alert(
        'Bluetooth Printer',
        'Please ensure your Bluetooth printer is ON and paired. If you haven\'t paired it, go to settings.',
        [
          { text: 'Bluetooth Settings', onPress: () => openBluetoothSettings() },
          { 
            text: 'Share to Printer App', 
            onPress: () => sharePdf(uri) 
          },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } else {
      await Print.printAsync({ filePath: uri });
    }
  } catch (error) {
    console.error('Printing Error:', error);
    Alert.alert('Error', 'Failed to print. Try sharing to your printer app.');
  }
};

export const sharePdf = async (uri: string) => {
  try {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Print to Bluetooth / Share Bill',
        UTI: 'com.adobe.pdf'
      });
    } else {
      Alert.alert('Error', 'Sharing is not available on this device');
    }
  } catch (error) {
    console.error('Sharing Error:', error);
    Alert.alert('Error', 'Failed to share the bill.');
  }
};
