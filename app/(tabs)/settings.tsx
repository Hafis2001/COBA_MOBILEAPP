import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '../../src/constants/Colors';
import { Database, Download, Upload, Info, ShieldCheck, Printer, Check, ChevronRight } from 'lucide-react-native';
import { exportDatabase, importDatabase } from '../../src/database/backup';
import { useEffect, useState } from 'react';
import { getSetting, updateSetting } from '../../src/database/db';
import { LinearGradient } from 'expo-linear-gradient';

const PRINT_SIZES = [
  { id: '2', label: '2 Inch (58mm)' },
  { id: '3', label: '3 Inch (80mm)' },
  { id: '4', label: '4 Inch (100mm)' },
];

export default function SettingsScreen() {
  const [printSize, setPrintSize] = useState('2');
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const size = await getSetting('print_size');
    if (size) setPrintSize(size);
  };

  const handleUpdatePrintSize = async (size: string) => {
    await updateSetting('print_size', size);
    setPrintSize(size);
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
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Manage your app data and preferences</Text>
      </LinearGradient>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Printer size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Printer Settings</Text>
          </View>
          
          <View style={styles.printSizeContainer}>
            <Text style={styles.settingLabelSmall}>Receipt Paper Size</Text>
            <View style={styles.sizeOptions}>
              {PRINT_SIZES.map((size) => (
                <TouchableOpacity 
                  key={size.id} 
                  style={[styles.sizeBtn, printSize === size.id && styles.sizeBtnActive]}
                  onPress={() => handleUpdatePrintSize(size.id)}
                >
                  <Text style={[styles.sizeBtnText, printSize === size.id && styles.sizeBtnTextActive]}>
                    {size.label}
                  </Text>
                  {printSize === size.id && <Check size={16} color="#fff" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Database size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Backup & Restore</Text>
          </View>

          <TouchableOpacity style={styles.settingCard} onPress={exportDatabase} activeOpacity={0.7}>
            <View style={[styles.iconContainer, { backgroundColor: Colors.primaryLight }]}>
              <Download size={22} color={Colors.primary} />
            </View>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Backup Database</Text>
              <Text style={styles.settingDesc}>Export all your orders, items, and customers to a file.</Text>
            </View>
            <ChevronRight size={20} color={Colors.border} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingCard} onPress={importDatabase} activeOpacity={0.7}>
            <View style={[styles.iconContainer, { backgroundColor: Colors.goldLight }]}>
              <Upload size={22} color={Colors.secondary} />
            </View>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Merge Data</Text>
              <Text style={styles.settingDesc}>Add items, orders, and customers from a backup to your current data.</Text>
            </View>
            <ChevronRight size={20} color={Colors.border} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ShieldCheck size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Data Privacy</Text>
          </View>
          <View style={styles.infoBox}>
            <Info size={20} color={Colors.primary} opacity={0.6} />
            <Text style={styles.infoText}>
              All your data is stored locally on this device. Use the backup option regularly to prevent data loss.
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.versionText}>COBA App Professional v1.2.0</Text>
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
  content: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 10,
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
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingInfo: {
    flex: 1,
    marginLeft: 15,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: Colors.text,
  },
  settingLabelSmall: {
    fontSize: 12,
    color: Colors.textLight,
    marginBottom: 12,
    textTransform: 'uppercase',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  settingDesc: {
    fontSize: 12,
    color: Colors.textLight,
    marginTop: 2,
    lineHeight: 16,
  },
  printSizeContainer: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.02)',
  },
  sizeOptions: {
    flexDirection: 'column',
    gap: 10,
  },
  sizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  sizeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  sizeBtnText: {
    fontSize: 15,
    color: Colors.text,
    fontWeight: '500',
  },
  sizeBtnTextActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: Colors.primaryLight,
    padding: 16,
    borderRadius: 16,
    gap: 12,
    alignItems: 'center',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: Colors.primary,
    lineHeight: 18,
    fontWeight: '500',
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
  },
  versionText: {
    fontSize: 12,
    color: Colors.textLight,
    fontWeight: '500',
  },
});
