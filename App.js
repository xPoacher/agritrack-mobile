import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { DatabaseProvider } from '@nozbe/watermelondb/react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database } from './db/index';
import LoginScreen from './components/LoginScreen';
import FarmerDashboard from './components/FarmerDashboard';

const App = () => {
  const [farmerId, setFarmerId] = useState(null);
  const [farmerName, setFarmerName] = useState(null); // Track the name

  useEffect(() => {
    const checkLogin = async () => {
      const storedId = await AsyncStorage.getItem('farmer_id');
      const storedName = await AsyncStorage.getItem('farmer_name');
      if (storedId) {
        setFarmerId(storedId);
        setFarmerName(storedName);
      }
    };
    checkLogin();
  }, []);

  const handleLogin = (id, name) => {
    setFarmerId(id);
    setFarmerName(name);
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('farmer_id');
    await AsyncStorage.removeItem('farmer_name');
    setFarmerId(null);
    setFarmerName(null);
  };

  return (
    <DatabaseProvider database={database}>
      <View style={styles.container}>
        {farmerId ? (
          <FarmerDashboard farmerId={farmerId} farmerName={farmerName} onLogout={handleLogout} />
        ) : (
          <LoginScreen onLogin={handleLogin} />
        )}
      </View>
    </DatabaseProvider>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F8E9' }
});

export default App;