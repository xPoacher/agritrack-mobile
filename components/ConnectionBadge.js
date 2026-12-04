import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

export default function ConnectionBadge({ syncing }) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return () => unsub();
  }, []);

  return (
    <View style={[styles.banner, online ? styles.online : styles.offline]}>
      <Text style={styles.text}>
        {syncing
          ? '🔄 Syncing data to cloud...'
          : online
          ? '🟢 Online — Auto-Sync Active'
          : '🔴 Offline Mode — Saving Locally'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { paddingVertical: 6, paddingHorizontal: 12, alignItems: 'center' },
  online: { backgroundColor: '#E8F5E9' },
  offline: { backgroundColor: '#FFEBEE' },
  text: { fontSize: 12, fontWeight: 'bold', color: '#1B5E20' },
});