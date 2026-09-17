import React from 'react';
import { SafeAreaView, StatusBar, StyleSheet, View } from 'react-native';
import DatabaseProvider from '@nozbe/watermelondb/DatabaseProvider';
import { database } from './db';
import AddCropForm from './components/AddCropForm';

const App = () => {
  return (
    <DatabaseProvider database={database}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <AddCropForm />
      </SafeAreaView>
    </DatabaseProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
  },
});

export default App;