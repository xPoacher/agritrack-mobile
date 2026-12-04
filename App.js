import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DatabaseProvider } from '@nozbe/watermelondb/react';
import { database } from './db/index';
import { startAutoSync } from './db/syncEngine';
import LoginScreen from './components/LoginScreen';
import FarmerDashboard from './components/FarmerDashboard';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);

  useEffect(() => {
    (async () => {
      const [id, name, location, token] = await Promise.all([
        AsyncStorage.getItem('farmer_id'),
        AsyncStorage.getItem('farmer_name'),
        AsyncStorage.getItem('farmer_location'),
        AsyncStorage.getItem('farmer_token'),
      ]);
      if (id && token) {
        setSession({ id, name, location });
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!session) return;
    const unsubscribe = startAutoSync();
    return () => unsubscribe();
  }, [session]);

  const handleLogin = (id, name, location) => {
    setSession({ id, name, location });
  };

  const handleLogout = async () => {
    await AsyncStorage.multiRemove(['farmer_id', 'farmer_name', 'farmer_location', 'farmer_token']);
    setSession(null);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2E7D32" />
      </View>
    );
  }

  return (
    <DatabaseProvider database={database}>
      {session ? (
        <FarmerDashboard
          farmerId={session.id}
          farmerName={session.name}
          farmerLocation={session.location}
          onLogout={handleLogout}
        />
      ) : (
        <LoginScreen onLogin={handleLogin} />
      )}
    </DatabaseProvider>
  );
}