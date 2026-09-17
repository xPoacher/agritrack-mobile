import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LoginScreen = ({ onLogin }) => {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('PHONE');
  const [showCode, setShowCode] = useState(false);

  const handleRequestCode = () => {
    if (phone.length > 8 && name.length > 1) {
      alert('Verification code sent! (For testing, use code: 1234)');
      setStep('VERIFY');
    } else {
      alert('Please enter a valid name and phone number.');
    }
  };

  const handleVerifyCode = async () => {
    if (code === '1234') {
      await AsyncStorage.setItem('farmer_id', phone);
      await AsyncStorage.setItem('farmer_name', name);
      onLogin(phone, name);
    } else {
      alert('Invalid verification code. Try "1234".');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>AgriTrack</Text>
        <Text style={styles.subtitleTitle}>Secure Farmer Portal</Text>
        
        {step === 'PHONE' ? (
          <View style={styles.card}>
            <Text style={styles.instructionText}>Enter your details to receive an SMS code</Text>
            
            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Jackson"
              placeholderTextColor="#9E9E9E"
              value={name}
              onChangeText={setName}
            />
            
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 0712345678"
              placeholderTextColor="#9E9E9E"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            
            <TouchableOpacity style={styles.primaryButton} onPress={handleRequestCode}>
              <Text style={styles.primaryButtonText}>Send Verification Code</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.instructionText}>Enter the 4-digit code sent to {phone}</Text>
            
            <Text style={styles.inputLabel}>Verification Code</Text>
            <View style={styles.codeContainer}>
              <TextInput
                style={[styles.input, styles.codeInput]}
                placeholder="1234"
                placeholderTextColor="#9E9E9E"
                keyboardType="number-pad"
                secureTextEntry={!showCode}
                maxLength={4}
                value={code}
                onChangeText={setCode}
              />
              <TouchableOpacity onPress={() => setShowCode(!showCode)} style={styles.toggleButton}>
                <Text style={styles.toggleText}>{showCode ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.primaryButton} onPress={handleVerifyCode}>
              <Text style={styles.primaryButtonText}>Verify & Login</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep('PHONE')}>
              <Text style={styles.secondaryButtonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <Text style={styles.footerText}>Developed by Levi</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F1F8E9' },
  content: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '900', textAlign: 'center', color: '#1B5E20', letterSpacing: 1 },
  subtitleTitle: { fontSize: 16, color: '#4CAF50', textAlign: 'center', marginBottom: 30, fontWeight: '600' },
  
  card: {
    backgroundColor: '#ffffff',
    padding: 25,
    borderRadius: 20,
    elevation: 4, // Adds a soft shadow on Android
    shadowColor: '#000', // Shadow for iOS
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  
  instructionText: { fontSize: 14, color: '#555', textAlign: 'center', marginBottom: 25, lineHeight: 20 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#2E7D32', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  
  input: { 
    borderWidth: 1.5, 
    borderColor: '#C8E6C9', 
    paddingHorizontal: 15, 
    paddingVertical: 12, 
    marginBottom: 20, 
    borderRadius: 12, // Smooth, professional rounded corners
    backgroundColor: '#FAFAFA', 
    color: '#333',
    fontSize: 16,
  },
  
  codeContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  codeInput: { flex: 1, marginBottom: 0 },
  toggleButton: { 
    marginLeft: 10, 
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: '#E8F5E9', 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
  },
  toggleText: { fontWeight: '700', color: '#1B5E20' },
  
  primaryButton: {
    backgroundColor: '#2E7D32',
    paddingVertical: 15,
    borderRadius: 12, // Matches the input fields
    alignItems: 'center',
    marginTop: 10,
    elevation: 2,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryButtonText: { color: '#795548', fontSize: 15, fontWeight: '600' },
  
  footerText: { textAlign: 'center', marginTop: 'auto', marginBottom: 10, fontStyle: 'italic', color: '#9E9E9E', fontSize: 13 }
});

export default LoginScreen;