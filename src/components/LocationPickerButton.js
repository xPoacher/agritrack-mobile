import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { captureDeviceFarmLocation } from '../utils/locationHelper';

export default function LocationPickerButton({ onSelectLocation, style }) {
  const [locating, setLocating] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  const animatePress = (toValue) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 24,
      bounciness: 6,
    }).start();
  };

  const handlePress = async () => {
    setLocating(true);
    const res = await captureDeviceFarmLocation();
    setLocating(false);

    if (!res.ok) {
      Alert.alert('Location Unavailable', res.error);
      return;
    }

    if (onSelectLocation) {
      onSelectLocation(res.label, res);
    }
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPressIn={() => animatePress(0.96)}
        onPressOut={() => animatePress(1)}
        onPress={handlePress}
        disabled={locating}
        style={[styles.button, locating && styles.buttonBusy]}
      >
        {locating ? (
          <View style={styles.row}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.text}>Getting GPS location...</Text>
          </View>
        ) : (
          <Text style={styles.text}>Use My Exact Farm GPS Location</Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#1B5E20',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  buttonBusy: {
    opacity: 0.75,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
