import React, { useRef, useState } from 'react';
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
  Animated,
} from 'react-native';
import { database } from '../db/index';
import LocationPickerButton from '../src/components/LocationPickerButton';
import { Colors, CardShadow, SpringConfig } from '../src/theme/agritrackTheme';

const makeEmptyCrop = () => ({
  cropType: '',
  yieldAmount: '',
  status: 'Planted',
  harvestDate: '',
});

const AddCropForm = ({ farmerId, farmerLocation }) => {
  const [cropsList, setCropsList] = useState([makeEmptyCrop()]);
  const [farmLocation, setFarmLocation] = useState(farmerLocation || 'Nyeri Central Ward');
  const [gpsCoords, setGpsCoords] = useState(null);

  const primaryScale = useRef(new Animated.Value(1)).current;
  const secondaryScale = useRef(new Animated.Value(1)).current;

  const animatePress = (anim, toValue) => {
    Animated.spring(anim, { ...SpringConfig, toValue }).start();
  };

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

  const totalBatchKg = cropsList.reduce((sum, c) => {
    const n = parseFloat(c.yieldAmount);
    return sum + (Number.isNaN(n) || n <= 0 ? 0 : n);
  }, 0);

  const handleLogCrops = async () => {
    const validCrops = cropsList.filter(
      (c) =>
        c.cropType.trim() !== '' &&
        c.yieldAmount.trim() !== '' &&
        !Number.isNaN(parseFloat(c.yieldAmount))
    );
    if (validCrops.length === 0) {
      Alert.alert('Missing Fields', 'Please fill in at least one crop and valid yield amount.');
      return;
    }

    try {
      const cropsCollection = database.get('crop_cycles');
      const resolvedLocation = (farmLocation || farmerLocation || 'Nyeri Central Ward').trim();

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

      Alert.alert('Saved Offline', 'Crops logged locally! They will sync automatically when online.');
      setCropsList([makeEmptyCrop()]);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to log crops.');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Log New Crops</Text>
            <Text style={styles.headerSubtitle}>Add details for your upcoming or completed harvest</Text>
          </View>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryCount}>{cropsList.length} lot(s)</Text>
            <Text style={styles.summaryKg}>{totalBatchKg.toLocaleString()} kg</Text>
          </View>
        </View>

        {/* Device GPS Farm Location Card */}
        <View style={styles.locationCard}>
          <Text style={styles.inputLabel}>Farm Location (GPS Assisted)</Text>
          <TextInput
            style={styles.locationInput}
            placeholder="e.g., Nyeri Central Ward"
            placeholderTextColor="#9E9E9E"
            value={farmLocation}
            onChangeText={(text) => {
              setFarmLocation(text);
              setGpsCoords(null);
            }}
          />
          <LocationPickerButton
            onSelectLocation={(label, coords) => {
              setFarmLocation(label);
              if (coords?.latitude && coords?.longitude) {
                setGpsCoords(coords);
              }
            }}
          />
          {gpsCoords && (
            <Text style={styles.gpsMeta}>
              GPS locked: {gpsCoords.latitude.toFixed(5)}, {gpsCoords.longitude.toFixed(5)}
            </Text>
          )}
        </View>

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

        <Animated.View style={{ transform: [{ scale: secondaryScale }] }}>
          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.9}
            onPressIn={() => animatePress(secondaryScale, 0.97)}
            onPressOut={() => animatePress(secondaryScale, 1)}
            onPress={addAnotherCrop}
          >
            <Text style={styles.secondaryButtonText}>+ Add Another Crop</Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={{ transform: [{ scale: primaryScale }] }}>
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.9}
            onPressIn={() => animatePress(primaryScale, 0.97)}
            onPressOut={() => animatePress(primaryScale, 1)}
            onPress={handleLogCrops}
          >
            <Text style={styles.primaryButtonText}>Save All Crops Offline</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40, backgroundColor: Colors.background },
  heroRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '900', color: Colors.primary, letterSpacing: 0.5, marginBottom: 4 },
  headerSubtitle: { fontSize: 13, color: '#4CAF50', fontWeight: '600' },
  summaryPill: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'flex-end',
    ...CardShadow,
  },
  summaryCount: { color: '#C8E6C9', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  summaryKg: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  locationCard: {
    backgroundColor: Colors.surface,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 18,
    ...CardShadow,
  },
  locationInput: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#FAFAFA',
    color: Colors.text,
    fontSize: 15,
  },
  gpsMeta: { marginTop: 8, fontSize: 12, color: Colors.primaryLight, fontWeight: '600' },
  card: {
    backgroundColor: Colors.surface,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8F5E9',
    marginBottom: 20,
    ...CardShadow,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E8F5E9',
    paddingBottom: 10,
  },
  entryTitle: { fontWeight: 'bold', color: Colors.primary, fontSize: 18 },
  removeButton: { backgroundColor: '#FFEBEE', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  removeText: { color: Colors.danger, fontWeight: 'bold', fontSize: 12 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryLight,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  statusBtn: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 5,
    backgroundColor: '#FAFAFA',
  },
  statusBtnActive: { backgroundColor: '#E8F5E9', borderColor: '#4CAF50' },
  statusText: { color: '#9E9E9E', fontWeight: 'bold' },
  statusTextActive: { color: Colors.primaryLight },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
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
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  secondaryButtonText: { color: Colors.primaryLight, fontSize: 15, fontWeight: 'bold' },
  primaryButton: {
    backgroundColor: Colors.primaryLight,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    ...CardShadow,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
});

export default AddCropForm;