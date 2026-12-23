import * as Location from 'expo-location';

/**
 * Requests foreground location permission, fetches GPS coordinates,
 * and reverse-geocodes them to a readable Kenyan ward/town/county string.
 */
export async function captureDeviceFarmLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    return {
      ok: false,
      error: 'Location permission denied. Enable GPS access in phone settings or type your location.',
    };
  }

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude } = position.coords;

    let label = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    try {
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (places && places.length > 0) {
        const p = places[0];
        const parts = [p.name, p.district || p.subregion, p.city || p.region]
          .filter(Boolean)
          .filter((v, i, arr) => arr.indexOf(v) === i);
        if (parts.length > 0) {
          label = `${parts.join(', ')} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
        }
      }
    } catch {
      // Reverse geocoding can fail offline; keep raw GPS coordinates
    }

    return {
      ok: true,
      latitude,
      longitude,
      label,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || 'Unable to read GPS signal. Make sure Location is turned on.',
    };
  }
}
