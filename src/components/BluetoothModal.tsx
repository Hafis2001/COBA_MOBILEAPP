import React, { useState, useEffect } from 'react';
import { View, Text, Modal, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import Colors from '../constants/Colors';
import { Bluetooth, X, RefreshCw, Power } from 'lucide-react-native';
import { scanDevices, connectDevice, BluetoothDevice, requestBluetoothPermissions, checkBluetoothEnabled, enableBluetooth, isBluetoothAvailable } from '../utils/BluetoothPrinter';

interface BluetoothModalProps {
  visible: boolean;
  onClose: () => void;
  onDeviceSelected: (device: BluetoothDevice) => void;
}

export default function BluetoothModal({ visible, onClose, onDeviceSelected }: BluetoothModalProps) {
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [btEnabled, setBtModalEnabled] = useState(true);

  useEffect(() => {
    if (visible) {
      initBluetooth();
    }
  }, [visible]);

  const initBluetooth = async () => {
    if (!isBluetoothAvailable()) {
      Alert.alert('Not Supported', 'Bluetooth printing is not supported in this environment (use a Development Build).');
      return;
    }

    const hasPermission = await requestBluetoothPermissions();
    if (!hasPermission) {
      Alert.alert('Permission Denied', 'Bluetooth and Location permissions are required to scan for printers.');
      return;
    }

    const isEnabled = await checkBluetoothEnabled();
    setBtModalEnabled(isEnabled);
    
    if (isEnabled) {
      startScan();
    }
  };

  const handleEnableBT = async () => {
    const success = await enableBluetooth();
    if (success) {
      setBtModalEnabled(true);
      startScan();
    } else {
      Alert.alert('Error', 'Could not enable Bluetooth automatically. Please turn it on in settings.');
    }
  };

  const startScan = async () => {
    setScanning(true);
    try {
      const found = await scanDevices();
      setDevices(found);
    } catch (error) {
      Alert.alert('Scan Error', 'Failed to scan for Bluetooth devices');
    } finally {
      setScanning(false);
    }
  };

  const handleConnect = async (device: BluetoothDevice) => {
    setConnecting(device.address);
    try {
      const success = await connectDevice(device.address);
      if (success) {
        onDeviceSelected(device);
        onClose();
      } else {
        Alert.alert('Connection Failed', `Could not connect to ${device.name}`);
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while connecting');
    } finally {
      setConnecting(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Bluetooth size={24} color={Colors.primary} />
            <Text style={styles.title}>Bluetooth Printers</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>

          {!btEnabled ? (
            <View style={styles.centered}>
              <Power size={48} color={Colors.textLight} />
              <Text style={styles.emptyText}>Bluetooth is turned OFF</Text>
              <TouchableOpacity style={styles.enableBtn} onPress={handleEnableBT}>
                <Text style={styles.enableBtnText}>Turn On Bluetooth</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.scanHeader}>
                <Text style={styles.subtitle}>Available Devices</Text>
                <TouchableOpacity onPress={startScan} disabled={scanning}>
                  {scanning ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <RefreshCw size={20} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              </View>

              <FlatList
                data={devices}
                keyExtractor={(item) => item.address}
                renderItem={({ item }) => (
                  <TouchableOpacity 
                    style={styles.deviceItem}
                    onPress={() => handleConnect(item)}
                    disabled={connecting !== null}
                  >
                    <View style={styles.deviceInfo}>
                      <Text style={styles.deviceName}>{item.name || 'Unknown Device'}</Text>
                      <Text style={styles.deviceAddress}>{item.address}</Text>
                    </View>
                    {connecting === item.address && (
                      <ActivityIndicator size="small" color={Colors.primary} />
                    )}
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.emptyText}>
                    {scanning ? 'Searching...' : 'No devices found. Ensure printer is in pairing mode.'}
                  </Text>
                }
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '60%',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 12,
    flex: 1,
  },
  closeBtn: {
    padding: 5,
  },
  scanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textLight,
    fontWeight: 'bold',
  },
  deviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.text,
  },
  deviceAddress: {
    fontSize: 12,
    color: Colors.textLight,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 20,
    color: Colors.textLight,
  },
  enableBtn: {
    marginTop: 20,
    backgroundColor: Colors.primary,
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
  },
  enableBtnText: {
    color: '#fff',
    fontWeight: 'bold',
  }
});
