import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { database } from '../db/index';

const makeEmptyCrop = () => ({
  cropType: '',
  yieldAmount: '',
  status: 'Planted',
  harvestDate: '',
});

const AddCropForm = ({ farmerId, farmerLocation }) => {
  const [cropsList, setCropsList] = useState([makeEmptyCrop()]);

  const updateCropField = (index, field, value) => {
    const updatedList = [...cropsList];
    updatedList[index][field] = value;
    setCropsList(updatedList);
  };

  const addAnotherCrop = () => {
    setCropsList([...cropsList, makeEmptyCrop()]);
  };

  const removeCrop = (index) => {
    setCropsList(cropsList.filter((_, i) => i !== index));
  };

  const handleLogCrops = async () => {
    const validCrops = cropsList.filter(
      (c) => c.cropType.trim() !== '' && c.yieldAmount.trim() !== '' && !Number.isNaN(parseFloat(c.yieldAmount))
    );
    if (validCrops.length === 0) {
      Alert.alert('Missing Fields', 'Please fill in at least one crop and valid yield amount.');
      return;
    }

    try {
      const cropsCollection = database.get('crop_cycles');
      const resolvedLocation = farmerLocation || 'Nyeri Central Ward';

      await database.write(async () => {
        const recordsToCreate = validCrops.map((crop) =>
          cropsCollection.prepareCreate((record) => {
            const qty = parseFloat(crop.yieldAmount);
            const parsedHarvest = crop.harvestDate ? Date.parse(crop.harvestDate.trim()) : NaN;
            record.cropType = crop.cropType.trim();
            record.harvestStatus = crop.status;
            record.expectedYield = qty;
            record.quantityAvailable = crop.status === 'Planted' ? 0 : qty;
            record.location = resolvedLocation;
            record.datePlanted = Date.now();
            record.estimatedHarvestDate = Number.isNaN(parsedHarvest) ? null : parsedHarvest;
            record.farmerId = farmerId;
          })
        );
        await database.batch(...recordsToCreate);
      });

      Alert.alert('Saved Offline', 'Crops logged locally! They will sync when online.');
      setCropsList([makeEmptyCrop()]);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to log crops.');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.headerTitle}>Log New Crops</Text>
        <Text style={styles.headerSubtitle}>Add details for your upcoming or completed harvest</Text>

        {cropsList.map((crop, index) => (
          <View key={index} style={styles.card}>
            <View style={styles.entryHeader}>
              <Text style={styles.entryTitle}>Crop #{index + 1}</Text>
              {cropsList.length > 1 && (
                <TouchableOpacity onPress={() => removeCrop(index)} style={styles.removeButton}>
                  <Text style={styles.removeText}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.inputLabel}>Crop Status</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.statusBtn, crop.status === 'Planted' && styles.statusBtnActive]}
                onPress={() => updateCropField(index, 'status', 'Planted')}
              >
                <Text style={[styles.statusText, crop.status === 'Planted' && styles.statusTextActive]}>
                  🌱 Planted
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.statusBtn, crop.status === 'Harvested' && styles.statusBtnActive]}
                onPress={() => updateCropField(index, 'status', 'Harvested')}
              >
                <Text style={[styles.statusText, crop.status === 'Harvested' && styles.statusTextActive]}>
                  🌾 Harvested
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Crop Name / Type</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Maize, Beans"
              placeholderTextColor="#9E9E9E"
              value={crop.cropType}
              onChangeText={(text) => updateCropField(index, 'cropType', text)}
            />

            <Text style={styles.inputLabel}>
              {crop.status === 'Planted' ? 'Expected Yield (kg)' : 'Actual Harvested Amount (kg)'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 500"
              placeholderTextColor="#9E9E9E"
              keyboardType="numeric"
              value={crop.yieldAmount}
              onChangeText={(text) => updateCropField(index, 'yieldAmount', text)}
            />

            <Text style={styles.inputLabel}>Expected Harvest Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 2027-03-15"
              placeholderTextColor="#9E9E9E"
              value={crop.harvestDate}
              onChangeText={(text) => updateCropField(index, 'harvestDate', text)}
            />
          </View>
        ))}

        <TouchableOpacity style={styles.secondaryButton} onPress={addAnotherCrop}>
          <Text style={styles.secondaryButtonText}>+ Add Another Crop</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.primaryButton} onPress={handleLogCrops}>
          <Text style={styles.primaryButtonText}>Save All Crops Offline</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40, backgroundColor: '#F1F8E9' },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#1B5E20', letterSpacing: 0.5, marginBottom: 5 },
  headerSubtitle: { fontSize: 14, color: '#4CAF50', marginBottom: 20, fontWeight: '600' },
  card: { backgroundColor: '#ffffff', padding: 20, borderRadius: 20, elevation: 4, marginBottom: 20 },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E8F5E9',
    paddingBottom: 10,
  },
  entryTitle: { fontWeight: 'bold', color: '#1B5E20', fontSize: 18 },
  removeButton: { backgroundColor: '#FFEBEE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  removeText: { color: '#D32F2F', fontWeight: 'bold', fontSize: 12 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  statusBtn: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 5,
    backgroundColor: '#FAFAFA',
  },
  statusBtnActive: { backgroundColor: '#E8F5E9', borderColor: '#4CAF50' },
  statusText: { color: '#9E9E9E', fontWeight: 'bold' },
  statusTextActive: { color: '#2E7D32' },
  input: {
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
    paddingHorizontal: 15,
    paddingVertical: 12,
    marginBottom: 20,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    color: '#333',
    fontSize: 16,
  },
  secondaryButton: {
    backgroundColor: '#E8F5E9',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
    borderStyle: 'dashed',
  },
  secondaryButtonText: { color: '#2E7D32', fontSize: 15, fontWeight: 'bold' },
  primaryButton: { backgroundColor: '#2E7D32', paddingVertical: 15, borderRadius: 12, alignItems: 'center', elevation: 2 },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
});

export default AddCropForm;