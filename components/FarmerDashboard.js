import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Button,
  ScrollView,
  BackHandler,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withDatabase } from '@nozbe/watermelondb/react';
import { Q } from '@nozbe/watermelondb';
import AddCropForm from './AddCropForm';
import ConnectionBadge from './ConnectionBadge';
import { syncData, subscribeSyncEvents } from '../db/syncEngine';
import OffersScreen from '../src/screens/OffersScreen';

const CropItem = ({ crop, onAdd, onReduce, onOut }) => {
  const [qty, setQty] = React.useState('');

  return (
    <View style={styles.cropCard}>
      <View>
        <Text style={styles.cropTitle}>{crop.cropType || crop.crop_type}</Text>
        <Text style={styles.subtext}>Status: {crop.harvestStatus || crop.harvest_status}</Text>
        <Text style={styles.subtext}>
          Available:{' '}
          {crop.quantityAvailable ?? crop.quantity_available ?? crop.expectedYield ?? crop.expected_yield ?? 0} kg
        </Text>
      </View>

      <View style={styles.stockControlRow}>
        <TextInput
          style={styles.stockInput}
          placeholder="Qty"
          placeholderTextColor="#888"
          keyboardType="numeric"
          value={qty}
          onChangeText={setQty}
        />
        <TouchableOpacity
          style={styles.smallBtn}
          onPress={() => {
            onAdd(crop, Number(qty));
            setQty('');
          }}
        >
          <Text style={styles.btnText}>+ Add</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.smallBtn, { backgroundColor: '#F57C00' }]}
          onPress={() => {
            onReduce(crop, Number(qty));
            setQty('');
          }}
        >
          <Text style={styles.btnText}>- Reduce</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.smallBtn, { backgroundColor: '#D32F2F' }]} onPress={() => onOut(crop)}>
          <Text style={styles.btnText}>Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

class FarmerDashboard extends React.Component {
  state = {
    crops: [],
      offers: [],
    viewMode: 'DASHBOARD',
    activeTab: 'inventory',
    isSyncing: false,
  };

  componentDidMount() {
    this.fetchCrops();
    this.unsubSync = subscribeSyncEvents((ev) => {
      if (ev.status === "syncing") this.setState({ isSyncing: true });
      if (ev.status === "synced") {
        this.setState({ isSyncing: false });
        this.fetchCrops();
      }
      if (ev.status === "error") {
        this.setState({ isSyncing: false });
        if (ev.error === "SESSION_EXPIRED") this.props.onLogout();
      }
    });
    this.sub = this.props.database.withChangesForTables(['crop_cycles']).subscribe(() => {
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
    const successRate =
      resolvedOffers > 0 ? Math.round((acceptedOffers / resolvedOffers) * 100) + '%' : '100%';

    const yearlyYields = crops.reduce((acc, crop) => {
      const timestamp = crop.datePlanted || crop.date_planted || Date.now();
      const year = new Date(timestamp).getFullYear();
      const yieldAmount = crop.expectedYield || crop.expected_yield || 0;
      acc[year] = (acc[year] || 0) + yieldAmount;
      return acc;
    }, {});

    return { successRate, yearlyYields };
  };

  handleSync = async () => {
    this.setState({ isSyncing: true });
    const result = await syncData();
    this.setState({ isSyncing: false });

    if (result.ok) {
      this.fetchCrops();
      // Silent refresh — auto-sync keeps cloud state current
    } else if (result.error === 'SESSION_EXPIRED') {
      Alert.alert('Session Expired', 'Your session expired. Please log in again.');
      this.props.onLogout();
    } else {
      Alert.alert('Sync Error', result.error);
    }
  };

  render() {
    const { farmerId, farmerName, farmerLocation, onLogout } = this.props;
    const { crops, viewMode, activeTab, isSyncing } = this.state;
    const { successRate, yearlyYields } = this.calculateMetrics();
    const displayName = farmerName || 'Farmer';

    if (viewMode === 'ADD_CROP') {
      return (
        <SafeAreaView style={styles.safeArea}>
          <ConnectionBadge syncing={isSyncing} />
          <View style={{ flex: 1, backgroundColor: '#F1F8E9' }}>
            <AddCropForm farmerId={farmerId} farmerLocation={farmerLocation} />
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
            <Text style={[styles.tabText, activeTab === 'inventory' && styles.activeTabText]}>🌱 My Crops</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'offers' && styles.activeTabButton]}
            onPress={() => this.setState({ activeTab: 'offers' })}
          >
            <Text style={[styles.tabText, activeTab === 'offers' && styles.activeTabText]}>💼 Pending Offers</Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'offers' ? (
          <View style={{ flex: 1, backgroundColor: '#F1F8E9' }}>
            <OffersScreen />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.card}>
              <Text style={styles.title}>Farmer Profile</Text>
              <Text style={styles.text}>👤 Name: {displayName}</Text>
              <Text style={styles.text}>📱 Phone: {farmerId}</Text>
              <Text style={styles.text}>📍 Location: {farmerLocation || 'Nyeri Central Ward'}</Text>
              <Text style={styles.successText}>🎯 Trade Fulfillment Rate: {successRate}</Text>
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
              <View style={{ flex: 1, marginRight: 5 }}>
                <Button title="Log New Crop" color="#2E7D32" onPress={() => this.setState({ viewMode: 'ADD_CROP' })} />
              </View>
              <View style={{ flex: 1, marginLeft: 5 }}>
                <Button title="Logout" color="#D32F2F" onPress={onLogout} />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Annual Yield Report (kg)</Text>
              {Object.keys(yearlyYields).length === 0 ? (
                <Text style={styles.subtext}>No yield history logged yet.</Text>
              ) : (
                Object.entries(yearlyYields).map(([year, yieldTotal]) => (
                  <Text key={year} style={styles.text}>
                    📅 {year}: {yieldTotal} kg
                  </Text>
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
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 20, backgroundColor: '#F1F8E9', flexGrow: 1 },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    elevation: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#C8E6C9',
  },
  tabButton: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  activeTabButton: { borderBottomWidth: 3, borderBottomColor: '#2E7D32' },
  tabText: { fontSize: 14, fontWeight: 'bold', color: '#757575' },
  activeTabText: { color: '#2E7D32' },
  bottomBackButtonContainer: { padding: 15, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#C8E6C9', elevation: 4 },
  bottomBackBtn: { backgroundColor: '#795548', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  bottomBackBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  card: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
    elevation: 2,
    borderColor: '#C8E6C9',
    borderWidth: 1,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 5, color: '#1B5E20' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginVertical: 10, color: '#1B5E20' },
  text: { fontSize: 14, color: '#424242', marginBottom: 4 },
  subtext: { fontSize: 12, color: '#757575' },
  successText: { fontSize: 14, fontWeight: 'bold', color: '#2E7D32', marginTop: 5 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  syncBtn: { backgroundColor: '#0288D1', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginBottom: 15, elevation: 2 },
  syncBtnDisabled: { backgroundColor: '#81D4FA' },
  syncBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  cropCard: { backgroundColor: '#fff', padding: 12, borderRadius: 6, marginBottom: 10, elevation: 1, borderColor: '#C8E6C9', borderWidth: 1 },
  cropTitle: { fontSize: 16, fontWeight: 'bold', color: '#1B5E20' },
  stockControlRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, justifyContent: 'space-between' },
  stockInput: {
    borderWidth: 1,
    borderColor: '#A5D6A7',
    borderRadius: 4,
    padding: 8,
    flex: 1,
    marginRight: 5,
    backgroundColor: '#fff',
    color: '#000',
    textAlign: 'center',
  },
  smallBtn: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 4, marginLeft: 5, backgroundColor: '#4CAF50' },
  btnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
});

export default withDatabase(FarmerDashboard);