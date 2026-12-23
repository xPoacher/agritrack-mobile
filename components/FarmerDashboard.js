import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  TextInput,
  Alert,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withDatabase } from '@nozbe/watermelondb/react';
import { Q } from '@nozbe/watermelondb';
import AddCropForm from './AddCropForm';
import ConnectionBadge from './ConnectionBadge';
import { syncData, subscribeSyncEvents } from '../db/syncEngine';
import OffersScreen from '../src/screens/OffersScreen';
import { captureDeviceFarmLocation } from '../src/utils/locationHelper';
import { Colors, CardShadow, SpringConfig } from '../src/theme/agritrackTheme';

const getAvailableQty = (crop) =>
  Number(
    crop.quantityAvailable ??
      crop.quantity_available ??
      crop.expectedYield ??
      crop.expected_yield ??
      0
  );

const CropItem = ({ crop, onAdd, onReduce, onOut }) => {
  const [qty, setQty] = useState('');
  const cardScale = useRef(new Animated.Value(1)).current;

  const status = crop.harvestStatus || crop.harvest_status || 'Planted';
  const available = getAvailableQty(crop);
  const isOut = available <= 0 || status === 'Out of Stock';

  const pulse = (toValue) => {
    Animated.spring(cardScale, { ...SpringConfig, toValue }).start();
  };

  const applyQty = (fn) => {
    const numeric = Number(qty);
    if (!numeric || numeric <= 0) {
      Alert.alert('Invalid Quantity', 'Enter a positive kg amount first.');
      return;
    }
    fn(crop, numeric);
    setQty('');
  };

  return (
    <Animated.View style={[styles.cropCard, { transform: [{ scale: cardScale }] }]}>
      <View style={styles.cropHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cropTitle}>{crop.cropType || crop.crop_type}</Text>
          <Text style={styles.subtext}>
            Location: {crop.location || 'Nyeri Central Ward'}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            isOut
              ? styles.statusOut
              : status === 'Harvested'
              ? styles.statusHarvested
              : styles.statusPlanted,
          ]}
        >
          <Text
            style={[
              styles.statusPillText,
              isOut
                ? styles.statusOutText
                : status === 'Harvested'
                ? styles.statusHarvestedText
                : styles.statusPlantedText,
            ]}
          >
            {isOut ? 'Out of Stock' : status}
          </Text>
        </View>
      </View>

      <Text style={styles.availText}>Available: {available.toLocaleString()} kg</Text>

      <View style={styles.stockControlRow}>
        <TextInput
          style={styles.stockInput}
          placeholder="Qty (kg)"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={qty}
          onChangeText={setQty}
        />
        <TouchableOpacity
          style={styles.smallBtn}
          onPressIn={() => pulse(0.98)}
          onPressOut={() => pulse(1)}
          onPress={() => applyQty(onAdd)}
        >
          <Text style={styles.btnText}>+ Add</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.smallBtn, { backgroundColor: Colors.accent }]}
          onPressIn={() => pulse(0.98)}
          onPressOut={() => pulse(1)}
          onPress={() => applyQty(onReduce)}
        >
          <Text style={styles.btnText}>- Reduce</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.smallBtn, { backgroundColor: Colors.danger }]}
          onPressIn={() => pulse(0.98)}
          onPressOut={() => pulse(1)}
          onPress={() => onOut(crop)}
        >
          <Text style={styles.btnText}>Out</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

class FarmerDashboard extends React.Component {
  state = {
    crops: [],
    offers: [],
    viewMode: 'DASHBOARD',
    activeTab: 'inventory',
    isSyncing: false,
    locatingGps: false,
    gpsLocation: null,
  };

  componentDidMount() {
    this.fetchCrops();
    this.unsubSync = subscribeSyncEvents((ev) => {
      if (ev.status === 'syncing') this.setState({ isSyncing: true });
      if (ev.status === 'synced') {
        this.setState({ isSyncing: false });
        this.fetchCrops();
      }
      if (ev.status === 'error') {
        this.setState({ isSyncing: false });
        if (ev.error === 'SESSION_EXPIRED') this.props.onLogout();
      }
    });
    this.sub = this.props.database.withChangesForTables(['crop_cycles', 'offers']).subscribe(() => {
      this.fetchCrops();
    });
    this.backHandler = BackHandler.addEventListener('hardwareBackPress', this.handleBackPress);
  }

  componentWillUnmount() {
    if (this.sub) this.sub.unsubscribe();
    if (this.backHandler) this.backHandler.remove();
    if (this.unsubSync) this.unsubSync();
  }

  handleBackPress = () => {
    if (this.state.viewMode === 'ADD_CROP') {
      this.setState({ viewMode: 'DASHBOARD' });
      this.fetchCrops();
      return true;
    }
    return false;
  };

  fetchCrops = async () => {
    const { database, farmerId } = this.props;
    const cropsCollection = database.get('crop_cycles');
    const offersCollection = database.get('offers');
    const [farmerCrops, allOffers] = await Promise.all([
      cropsCollection.query(Q.where('farmer_id', farmerId)).fetch(),
      offersCollection.query().fetch(),
    ]);
    const cropIds = new Set(farmerCrops.map((c) => c.id));
    const farmerOffers = allOffers.filter((o) => cropIds.has(o.cropId));
    this.setState({ crops: farmerCrops, offers: farmerOffers });
  };

  handleRefreshGps = async () => {
    this.setState({ locatingGps: true });
    const res = await captureDeviceFarmLocation();
    this.setState({ locatingGps: false });

    if (!res.ok) {
      Alert.alert('GPS Unavailable', res.error);
      return;
    }
    this.setState({ gpsLocation: res.label });
  };

  handleAddStock = async (crop, amount) => {
    if (!amount || amount <= 0) return;
    await crop.addStock(amount);
    this.fetchCrops();
  };

  handleReduceStock = async (crop, amount) => {
    if (!amount || amount <= 0) return;
    await crop.reduceStock(amount);
    this.fetchCrops();
  };

  handleMarkOut = async (crop) => {
    await crop.markOutOfStock();
    this.fetchCrops();
  };

  calculateMetrics = () => {
    const { crops, offers } = this.state;
    const acceptedOffers = (offers || []).filter((o) => o.status?.startsWith('Accepted')).length;
    const resolvedOffers = (offers || []).filter(
      (o) => o.status?.startsWith('Accepted') || o.status?.startsWith('Rejected')
    ).length;
    const pendingOffers = (offers || []).filter((o) => o.status === 'Pending').length;
    const rateNumeric =
      resolvedOffers > 0 ? Math.round((acceptedOffers / resolvedOffers) * 100) : 100;
    const successRate = `${rateNumeric}%`;

    const totalStockKg = crops.reduce((sum, crop) => sum + getAvailableQty(crop), 0);

    const yearlyYields = crops.reduce((acc, crop) => {
      const timestamp = crop.datePlanted || crop.date_planted || Date.now();
      const year = new Date(timestamp).getFullYear();
      const yieldAmount = crop.expectedYield || crop.expected_yield || 0;
      acc[year] = (acc[year] || 0) + yieldAmount;
      return acc;
    }, {});

    return { successRate, rateNumeric, pendingOffers, totalStockKg, yearlyYields };
  };

  handleSync = async () => {
    this.setState({ isSyncing: true });
    const result = await syncData();
    this.setState({ isSyncing: false });

    if (result.ok) {
      this.fetchCrops();
    } else if (result.error === 'SESSION_EXPIRED') {
      Alert.alert('Session Expired', 'Your session expired. Please log in again.');
      this.props.onLogout();
    } else {
      Alert.alert('Sync Error', result.error);
    }
  };

  render() {
    const { farmerId, farmerName, farmerLocation, onLogout } = this.props;
    const { crops, viewMode, activeTab, isSyncing, locatingGps, gpsLocation } = this.state;
    const { successRate, rateNumeric, pendingOffers, totalStockKg, yearlyYields } =
      this.calculateMetrics();
    const displayName = farmerName || 'Farmer';
    const effectiveLocation = gpsLocation || farmerLocation || 'Nyeri Central Ward';

    if (viewMode === 'ADD_CROP') {
      return (
        <SafeAreaView style={styles.safeArea}>
          <ConnectionBadge syncing={isSyncing} />
          <View style={{ flex: 1, backgroundColor: Colors.background }}>
            <AddCropForm farmerId={farmerId} farmerLocation={effectiveLocation} />
          </View>
          <View style={styles.bottomBackButtonContainer}>
            <TouchableOpacity style={styles.bottomBackBtn} onPress={this.handleBackPress}>
              <Text style={styles.bottomBackBtnText}>← Back to Dashboard</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBadge syncing={isSyncing} />

        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'inventory' && styles.activeTabButton]}
            onPress={() => this.setState({ activeTab: 'inventory' })}
          >
            <Text style={[styles.tabText, activeTab === 'inventory' && styles.activeTabText]}>
              🌱 My Crops ({crops.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'offers' && styles.activeTabButton]}
            onPress={() => this.setState({ activeTab: 'offers' })}
          >
            <Text style={[styles.tabText, activeTab === 'offers' && styles.activeTabText]}>
              💼 Offers ({pendingOffers})
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'offers' ? (
          <View style={{ flex: 1, backgroundColor: Colors.background }}>
            <OffersScreen />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.profileCard}>
              <View style={styles.profileHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {displayName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join('') || 'F'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{displayName}</Text>
                  <Text style={styles.subtext}>📱 {farmerId}</Text>
                </View>
                <TouchableOpacity
                  style={styles.gpsChip}
                  onPress={this.handleRefreshGps}
                  disabled={locatingGps}
                >
                  {locatingGps ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.gpsChipText}>📍 GPS</Text>
                  )}
                </TouchableOpacity>
              </View>

              <Text style={styles.text}>📍 Location: {effectiveLocation}</Text>

              <View style={styles.rateRow}>
                <Text style={styles.successText}>🎯 Trade Fulfillment Rate</Text>
                <Text style={styles.successText}>{successRate}</Text>
              </View>
              <View style={styles.rateTrack}>
                <View style={[styles.rateFill, { width: `${rateNumeric}%` }]} />
              </View>

              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiValue}>{crops.length}</Text>
                  <Text style={styles.kpiLabel}>Crop Lots</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiValue}>{totalStockKg.toLocaleString()} kg</Text>
                  <Text style={styles.kpiLabel}>Live Stock</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiValue}>{pendingOffers}</Text>
                  <Text style={styles.kpiLabel}>Pending Bids</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.syncBtn, isSyncing && styles.syncBtnDisabled]}
              onPress={this.handleSync}
              disabled={isSyncing}
            >
              <Text style={styles.syncBtnText}>
                {isSyncing ? '🔄 Syncing to Cloud...' : '☁️ Auto-Sync Active (Tap to Force Sync)'}
              </Text>
            </TouchableOpacity>

            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: Colors.primaryLight, marginRight: 6 }]}
                onPress={() => this.setState({ viewMode: 'ADD_CROP' })}
              >
                <Text style={styles.actionBtnText}>+ Log New Crop</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: Colors.danger, marginLeft: 6 }]}
                onPress={onLogout}
              >
                <Text style={styles.actionBtnText}>Logout</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Annual Yield Report (kg)</Text>
              {Object.keys(yearlyYields).length === 0 ? (
                <Text style={styles.subtext}>No yield history logged yet.</Text>
              ) : (
                Object.entries(yearlyYields).map(([year, yieldTotal]) => (
                  <View key={year} style={styles.yearRow}>
                    <Text style={styles.text}>📅 {year}</Text>
                    <Text style={styles.yearTotal}>{Number(yieldTotal).toLocaleString()} kg</Text>
                  </View>
                ))
              )}
            </View>

            <Text style={styles.sectionTitle}>Crops in Stock Inventory</Text>
            {crops.length === 0 ? (
              <Text style={styles.subtext}>No active crop batches found.</Text>
            ) : (
              crops.map((crop) => (
                <CropItem
                  key={crop.id}
                  crop={crop}
                  onAdd={this.handleAddStock}
                  onReduce={this.handleReduceStock}
                  onOut={this.handleMarkOut}
                />
              ))
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.surface },
  container: { padding: 20, backgroundColor: Colors.background, flexGrow: 1, paddingBottom: 36 },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    elevation: 3,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tabButton: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  activeTabButton: { borderBottomWidth: 3, borderBottomColor: Colors.primaryLight },
  tabText: { fontSize: 14, fontWeight: 'bold', color: Colors.muted },
  activeTabText: { color: Colors.primaryLight },
  bottomBackButtonContainer: {
    padding: 15,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    elevation: 4,
  },
  bottomBackBtn: {
    backgroundColor: '#795548',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  bottomBackBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  profileCard: {
    backgroundColor: Colors.surface,
    padding: 18,
    borderRadius: 18,
    marginBottom: 14,
    borderColor: Colors.border,
    borderWidth: 1,
    ...CardShadow,
  },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  gpsChip: {
    backgroundColor: '#E8F5E9',
    borderColor: '#A5D6A7',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  gpsChipText: { color: Colors.primary, fontWeight: '800', fontSize: 12 },
  rateRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 6 },
  rateTrack: {
    height: 8,
    backgroundColor: '#E8F5E9',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 14,
  },
  rateFill: { height: '100%', backgroundColor: Colors.primaryLight, borderRadius: 999 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: {
    flex: 1,
    backgroundColor: '#F9FBF9',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  kpiValue: { fontSize: 15, fontWeight: '900', color: Colors.primary },
  kpiLabel: { fontSize: 11, color: Colors.muted, fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 15,
    borderColor: Colors.border,
    borderWidth: 1,
    ...CardShadow,
  },
  title: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginVertical: 10, color: Colors.primary },
  text: { fontSize: 14, color: Colors.text, marginBottom: 4 },
  subtext: { fontSize: 12, color: Colors.muted },
  successText: { fontSize: 13, fontWeight: '800', color: Colors.primaryLight },
  yearRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F8E9',
  },
  yearTotal: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  actionBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: 'center', elevation: 2 },
  actionBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  syncBtn: {
    backgroundColor: '#0288D1',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
    elevation: 2,
  },
  syncBtnDisabled: { backgroundColor: '#81D4FA' },
  syncBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  cropCard: {
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
    borderColor: Colors.border,
    borderWidth: 1,
    ...CardShadow,
  },
  cropHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  cropTitle: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  availText: { fontSize: 14, fontWeight: '700', color: Colors.text, marginTop: 8 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusHarvested: { backgroundColor: '#E8F5E9' },
  statusPlanted: { backgroundColor: '#FFF3E0' },
  statusOut: { backgroundColor: '#FEE2E2' },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  statusHarvestedText: { color: Colors.primaryLight },
  statusPlantedText: { color: Colors.accent },
  statusOutText: { color: Colors.danger },
  stockControlRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, justifyContent: 'space-between' },
  stockInput: {
    borderWidth: 1,
    borderColor: '#A5D6A7',
    borderRadius: 8,
    padding: 8,
    flex: 1,
    marginRight: 6,
    backgroundColor: '#FAFAFA',
    color: '#000',
    textAlign: 'center',
  },
  smallBtn: { paddingVertical: 9, paddingHorizontal: 10, borderRadius: 8, marginLeft: 5, backgroundColor: '#4CAF50' },
  btnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
});

export default withDatabase(FarmerDashboard);