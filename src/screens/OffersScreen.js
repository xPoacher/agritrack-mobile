import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import withObservables from '@nozbe/with-observables';
import { database } from '../../db/index';

const OffersList = ({ offers, cropCycles }) => {
  const [counterPrices, setCounterPrices] = useState({});

  const cropById = useMemo(() => {
    const map = {};
    (cropCycles || []).forEach((crop) => {
      map[crop.id] = crop;
    });
    return map;
  }, [cropCycles]);

  const handleAction = async (offer, actionType) => {
    const counterValue = Number(counterPrices[offer.id]);
    if (actionType === 'Counter' && (Number.isNaN(counterValue) || counterValue <= 0)) {
      Alert.alert('Invalid Counter Price', 'Enter a valid price per kg greater than 0.');
      return;
    }

    try {
      await database.write(async () => {
        const wasAccepted = offer.status?.startsWith('Accepted');
        await offer.update((record) => {
          if (actionType === 'Accept') record.status = 'Accepted';
          if (actionType === 'Reject') record.status = 'Rejected';
          if (actionType === 'Counter') {
            record.status = 'Counter';
            record.offeredPricePerKg = counterValue;
          }
        });

        if (actionType === 'Accept' && !wasAccepted && Number(offer.requestedKg) > 0) {
          const targetCrop = cropById[offer.cropId];
          if (targetCrop) {
            await targetCrop.update((c) => {
              const nextAvail = Math.max(0, Number(c.quantityAvailable ?? c.expectedYield ?? 0) - Number(offer.requestedKg));
              c.quantityAvailable = nextAvail;
              if (nextAvail === 0) c.harvestStatus = 'Out of Stock';
            });
          }
        }
      });

      if (actionType === 'Counter') {
        setCounterPrices((prev) => ({ ...prev, [offer.id]: '' }));
      }
      Alert.alert('Success', `Offer ${actionType.toLowerCase()}ed. Sync to cloud to update the buyer.`);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Could not update the offer locally.');
    }
  };

  const renderItem = ({ item }) => {
    const isPending = item.status === 'Pending';
    const isRejected = item.status?.startsWith('Rejected');
    const isAccepted = item.status?.startsWith('Accepted');
    const isCounter = item.status === 'Counter';
    const kg = Number(item.requestedKg) || 0;
    const price = Number(item.offeredPricePerKg) || 0;
    const crop = cropById[item.cropId];
    const cropLabel = crop?.cropType || `Crop Lot (${item.cropId})`;

    return (
      <View style={[styles.card, isAccepted && styles.cardAccepted, isRejected && styles.cardRejected]}>
        <View style={styles.headerRow}>
          <Text style={[styles.companyText, isRejected && styles.strikeThrough]}>{item.companyName}</Text>
          <Text
            style={[
              styles.statusBadge,
              isAccepted && styles.badgeAccepted,
              isRejected && styles.badgeRejected,
              isCounter && styles.badgeCounter,
            ]}
          >
            {item.status}
          </Text>
        </View>

        <View style={styles.cropBanner}>
          <Text style={styles.cropTitle}>
            Crop: {cropLabel}
            {kg > 0 ? ` • Reserve ${kg} kg` : ''}
          </Text>
          {crop && (
            <Text style={styles.cropMeta}>
              In Stock: {Number(crop.quantityAvailable) || 0} kg{crop.location ? ` • ${crop.location}` : ''}
            </Text>
          )}
        </View>

        <Text style={[styles.priceText, isRejected && styles.strikeThrough]}>
          Offered: KES {price}/kg{kg > 0 ? ` (Total: KES ${(kg * price).toLocaleString()})` : ''}
        </Text>

        {isPending && (
          <>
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
                <Text style={styles.buttonText}>Counter</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    );
  };

  return (
    <FlatList
      data={offers}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListEmptyComponent={<Text style={styles.emptyText}>No procurement history found.</Text>}
      contentContainerStyle={{ padding: 16 }}
    />
  );
};

const enhance = withObservables([], () => ({
  offers: database.collections.get('offers').query().observe(),
  cropCycles: database.collections.get('crop_cycles').query().observe(),
}));

const EnhancedOffersList = enhance(OffersList);

export default function OffersScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Procurement History</Text>
      <EnhancedOffersList />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8E9' },
  header: { fontSize: 22, fontWeight: 'bold', color: '#1B5E20', padding: 16, paddingBottom: 0 },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  cardAccepted: { borderColor: '#4CAF50', backgroundColor: '#E8F5E9' },
  cardRejected: { borderColor: '#E57373', backgroundColor: '#FFEBEE', opacity: 0.8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  companyText: { fontSize: 18, fontWeight: 'bold', color: '#2E7D32', flex: 1 },
  strikeThrough: { textDecorationLine: 'line-through', color: '#9E9E9E' },
  statusBadge: {
    backgroundColor: '#FFC107',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    fontSize: 12,
    fontWeight: 'bold',
    overflow: 'hidden',
  },
  badgeAccepted: { backgroundColor: '#4CAF50', color: '#fff' },
  badgeRejected: { backgroundColor: '#F44336', color: '#fff' },
  badgeCounter: { backgroundColor: '#FF9800', color: '#fff' },
  cropBanner: {
    backgroundColor: '#F1F8E9',
    borderLeftWidth: 3,
    borderLeftColor: '#2E7D32',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    marginBottom: 8,
  },
  cropTitle: { fontSize: 15, fontWeight: 'bold', color: '#1B5E20' },
  cropMeta: { fontSize: 12, color: '#558B2F', marginTop: 2 },
  priceText: { fontSize: 15, color: '#424242', marginBottom: 12 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  acceptButton: { flex: 1, backgroundColor: '#2E7D32', padding: 10, borderRadius: 6, marginRight: 8, alignItems: 'center' },
  rejectButton: { flex: 1, backgroundColor: '#c62828', padding: 10, borderRadius: 6, marginLeft: 8, alignItems: 'center' },
  counterRow: { flexDirection: 'row', alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 8,
    marginRight: 8,
    backgroundColor: '#fff',
    color: '#000',
  },
  counterButton: { backgroundColor: '#f57c00', padding: 10, borderRadius: 6 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#757575', fontSize: 16 },
});
