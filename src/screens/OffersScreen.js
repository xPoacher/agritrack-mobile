import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import withObservables from '@nozbe/with-observables';
import { database } from '../database'; // Adjust path to your WatermelonDB database instance

const OffersList = ({ offers }) => {
  const [counterPrices, setCounterPrices] = useState({});

  const handleAction = async (offer, actionType) => {
    try {
      await database.write(async () => {
        const localOffer = await database.get('offers').find(offer.id);
        
        await localOffer.update((record) => {
          if (actionType === 'Accept') record.status = 'Accepted';
          if (actionType === 'Reject') record.status = 'Rejected';
          if (actionType === 'Counter') {
            record.status = 'Counter';
            record.offeredPricePerKg = Number(counterPrices[offer.id]);
          }
        });
      });
      
      Alert.alert('Success', `Offer ${actionType.toLowerCase()}ed. Changes will sync shortly.`);
    } catch (error) {
      Alert.alert('Error', 'Could not update the offer.');
    }
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <Text style={styles.companyText}>{item.companyName}</Text>
      <Text style={styles.priceText}>Offered: KES {item.offeredPricePerKg}/kg</Text>
      
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.acceptButton} onPress={() => handleAction(item, 'Accept')}>
          <Text style={styles.buttonText}>Accept</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.rejectButton} onPress={() => handleAction(item, 'Reject')}>
          <Text style={styles.buttonText}>Reject</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.counterRow}>
        <TextInput
          style={styles.input}
          keyboardType="numeric"
          placeholder="Counter Price"
          value={counterPrices[item.id] || ''}
          onChangeText={(val) => setCounterPrices({ ...counterPrices, [item.id]: val })}
        />
        <TouchableOpacity style={styles.counterButton} onPress={() => handleAction(item, 'Counter')}>
          <Text style={styles.buttonText}>Counter Offer</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <FlatList
      data={offers}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListEmptyComponent={<Text style={styles.emptyText}>No pending offers right now.</Text>}
      contentContainerStyle={{ padding: 16 }}
    />
  );
};

// Bind WatermelonDB to automatically re-render when 'offers' change
const enhance = withObservables([], () => ({
  offers: database.collections.get('offers').query().observe(),
}));

const EnhancedOffersList = enhance(OffersList);

export default function OffersScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Pending Procurement Bids</Text>
      <EnhancedOffersList />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8E9' },
  header: { fontSize: 24, fontWeight: 'bold', color: '#1B5E20', padding: 16 },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 8, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  companyText: { fontSize: 18, fontWeight: 'bold', color: '#2E7D32', marginBottom: 4 },
  priceText: { fontSize: 16, color: '#424242', marginBottom: 12 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  acceptButton: { flex: 1, backgroundColor: '#2E7D32', padding: 10, borderRadius: 6, marginRight: 8, alignItems: 'center' },
  rejectButton: { flex: 1, backgroundColor: '#c62828', padding: 10, borderRadius: 6, marginLeft: 8, alignItems: 'center' },
  counterRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 8, marginRight: 8 },
  counterButton: { backgroundColor: '#f57c00', padding: 10, borderRadius: 6 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#757575' }
});