import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Button, ScrollView, SafeAreaView, BackHandler, TextInput, Platform, StatusBar } from 'react-native';
import { withDatabase } from '@nozbe/watermelondb/react';
import { Q } from '@nozbe/watermelondb';
import AddCropForm from './AddCropForm';
import { synchronize } from '@nozbe/watermelondb/sync';

// Sub-component to manage local text input state for each crop
const CropItem = ({ crop, onAdd, onReduce, onOut }) => {
  const [qty, setQty] = React.useState('');

  return (
    <View style={styles.cropCard}>
      <View>
        <Text style={styles.cropTitle}>{crop.cropType}</Text>
        <Text style={styles.subtext}>Status: {crop.harvestStatus}</Text>
        <Text style={styles.subtext}>Available: {crop.quantityAvailable ?? crop.expectedYield} kg</Text>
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
        <TouchableOpacity style={styles.smallBtn} onPress={() => { onAdd(crop, Number(qty)); setQty(''); }}>
        <Text style={styles.btnText}>+ Add</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.smallBtn, {backgroundColor: '#F57C00'}]} onPress={() => { onReduce(crop, Number(qty)); setQty(''); }}>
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
    viewMode: 'DASHBOARD', 
  };

  componentDidMount() {
    this.fetchCrops();
    this.backHandler = BackHandler.addEventListener('hardwareBackPress', this.handleBackPress);
  }

  componentWillUnmount() {
    if (this.backHandler) this.backHandler.remove();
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
    const farmerCrops = await cropsCollection.query(Q.where('farmer_id', farmerId)).fetch();
    this.setState({ crops: farmerCrops });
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
    const { crops } = this.state;
    const totalCrops = crops.length;
    if (totalCrops === 0) return { successRate: '100%', yearlyYields: {} };

    const successful = crops.filter(c => c.harvestStatus === 'Harvested' || c.quantityAvailable > 0).length;
    const successRate = Math.round((successful / totalCrops) * 100) + '%';

    const yearlyYields = crops.reduce((acc, crop) => {
      const year = new Date(crop.datePlanted).getFullYear() || '2026';
      acc[year] = (acc[year] || 0) + (crop.expectedYield || 0);
      return acc;
    }, {});

    return { successRate, yearlyYields };
  };

  handleSync = async () => {
    this.setState({ isSyncing: true });
    try {
      await synchronize({
        database: this.props.database,
        pullChanges: async ({ lastPulledAt }) => {
          const response = await fetch(`https://agritrack-backend-zyo1.onrender.com/sync/pull?lastPulledAt=${lastPulledAt || 0}`);
          if (!response.ok) throw new Error(await response.text());
          const { changes, timestamp } = await response.json();
          return { changes, timestamp };
        },
        pushChanges: async ({ changes, lastPulledAt }) => {
          const response = await fetch(`https://agritrack-backend-zyo1.onrender.com/sync/push`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ changes, lastPulledAt }),
          });
          if (!response.ok) throw new Error(await response.text());
        },
      
      });
      alert('Sync Complete! Your crops are now live on the marketplace.');
    } catch (error) {
  console.error('Sync failed:', error);
  alert(`Sync Error: ${error.message}`);
    } finally {
      this.setState({ isSyncing: false });
    }
  };

  render() {
    const { farmerId, farmerName, onLogout } = this.props;
    const { crops, viewMode, isSyncing } = this.state;
    const { successRate, yearlyYields } = this.calculateMetrics();
    const displayName = farmerName || 'Farmer';

    if (viewMode === 'ADD_CROP') {
      return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.backButtonContainer}>
            <Button title="← Back to Dashboard" color="#795548" onPress={this.handleBackPress} />
          </View>
          <AddCropForm farmerId={farmerId} />
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Farmer Profile</Text>
            <Text style={styles.text}>👤 Name: {displayName}</Text>
            <Text style={styles.text}>📱 Phone: {farmerId}</Text>
            <Text style={styles.text}>📍 Location: Nyeri Central Ward</Text>
            <Text style={styles.successText}>🎯 System Success Rate: {successRate}</Text>
          </View>

          {/* New Sync Button */}
          <TouchableOpacity 
            style={[styles.syncBtn, isSyncing && styles.syncBtnDisabled]} 
            onPress={this.handleSync}
            disabled={isSyncing}
          >
            <Text style={styles.syncBtnText}>
              {isSyncing ? '🔄 Syncing to Cloud...' : '☁️ Sync Data to Cloud'}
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
                <Text key={year} style={styles.text}>📅 {year}: {yieldTotal} kg</Text>
              ))
            )}
          </View>

          <Text style={styles.sectionTitle}>Crops in Stock Inventory</Text>
          {crops.length === 0 ? (
            <Text style={styles.subtext}>No active crop batches found.</Text>
          ) : (
            crops.map(crop => (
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
      </SafeAreaView>
    );
  }
}

const safePadding = Platform.OS === 'android' ? StatusBar.currentHeight : 0;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F8E9', paddingTop: safePadding },
  backButtonContainer: { paddingHorizontal: 15, paddingBottom: 10 },
  container: { padding: 20 },
  card: { backgroundColor: '#fff', padding: 15, borderRadius: 8, marginBottom: 15, elevation: 2, borderColor: '#C8E6C9', borderWidth: 1 },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 5, color: '#1B5E20' },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginVertical: 10, color: '#1B5E20' },
  text: { fontSize: 14, color: '#424242', marginBottom: 4 },
  subtext: { fontSize: 12, color: '#757575' },
  successText: { fontSize: 14, fontWeight: 'bold', color: '#2E7D32', marginTop: 5 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  
  // New Sync Button Styles
  syncBtn: { backgroundColor: '#0288D1', paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginBottom: 15, elevation: 2 },
  syncBtnDisabled: { backgroundColor: '#81D4FA' },
  syncBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },

  cropCard: { backgroundColor: '#fff', padding: 12, borderRadius: 6, marginBottom: 10, elevation: 1, borderColor: '#C8E6C9', borderWidth: 1 },
  cropTitle: { fontSize: 16, fontWeight: 'bold', color: '#1B5E20' },
  stockControlRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, justifyContent: 'space-between' },
  stockInput: { borderWidth: 1, borderColor: '#A5D6A7', borderRadius: 4, padding: 8, flex: 1, marginRight: 5, backgroundColor: '#fff', color: '#000', textAlign: 'center' },
  smallBtn: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 4, marginLeft: 5, backgroundColor: '#4CAF50' },
  btnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' }
});

export default withDatabase(FarmerDashboard);