import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config';

const LoginScreen = ({ onLogin }) => {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('Nyeri Central Ward');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('PHONE');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleRequestCode = async () => {
    if (phone.trim().length < 9 || name.trim().length < 2) {
      Alert.alert('Missing Details', 'Please enter a valid name and phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/farmer/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(),
          name: name.trim(),
          location: location.trim() || 'Nyeri Central Ward',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('OTP Error', data.message || 'Could not send verification code.');
        return;
      }
      const devHint = data.devCode ? `\n\n[Dev/Sandbox OTP: ${data.devCode}]` : '';
      Alert.alert('OTP Sent', `Verification code sent via SMS to ${data.phone || phone.trim()}.${devHint}`);
      if (data.devCode) {
        setCode(String(data.devCode));
        setShowCode(true);
      }
      setStep('VERIFY');
    } catch (err) {
      Alert.alert('Network Error', err.message || 'Unable to reach server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code.trim()) {
      Alert.alert('Required', 'Enter the 6-digit SMS code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/farmer/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.access_token) {
        Alert.alert('Verification Failed', data.message || 'Invalid verification code.');
        return;
      }

      const farmer = data.farmer || {};
      const resolvedId = farmer.phone || phone.trim();
      const resolvedName = farmer.name || name.trim();
      const resolvedLocation = farmer.location || location.trim() || 'Nyeri Central Ward';

      await AsyncStorage.multiSet([
        ['farmer_id', resolvedId],
        ['farmer_name', resolvedName],
        ['farmer_location', resolvedLocation],
        ['farmer_token', data.access_token],
      ]);

      onLogin(resolvedId, resolvedName, resolvedLocation);
    } catch (err) {
      Alert.alert('Network Error', err.message || 'Could not verify code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>AgriTrack</Text>
        <Text style={styles.subtitleTitle}>Secure Farmer Portal</Text>

        {step === 'PHONE' ? (
          <View style={styles.card}>
            <Text style={styles.instructionText}>Enter your details to receive an SMS verification code</Text>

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

            <Text style={styles.inputLabel}>Farm Location / Ward</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Nyeri Central Ward"
              placeholderTextColor="#9E9E9E"
              value={location}
              onChangeText={setLocation}
            />

            <TouchableOpacity style={styles.primaryButton} onPress={handleRequestCode} disabled={submitting}>
              <Text style={styles.primaryButtonText}>
                {submitting ? 'Sending...' : 'Send Verification Code'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.instructionText}>Enter the verification code sent via SMS to {phone}</Text>

            <Text style={styles.inputLabel}>Verification Code</Text>
            <View style={styles.codeContainer}>
              <TextInput
                style={[styles.input, styles.codeInput]}
                placeholder="123456"
                placeholderTextColor="#9E9E9E"
                keyboardType="number-pad"
                secureTextEntry={!showCode}
                maxLength={6}
                value={code}
                onChangeText={setCode}
              />
              <TouchableOpacity onPress={() => setShowCode(!showCode)} style={styles.toggleButton}>
                <Text style={styles.toggleText}>{showCode ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.primaryButton} onPress={handleVerifyCode} disabled={submitting}>
              <Text style={styles.primaryButtonText}>{submitting ? 'Verifying...' : 'Verify & Login'}</Text>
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
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  instructionText: { fontSize: 14, color: '#555', textAlign: 'center', marginBottom: 25, lineHeight: 20 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E7D32',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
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
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
    elevation: 2,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold', letterSpacing: 0.5 },
  secondaryButton: { backgroundColor: 'transparent', paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  secondaryButtonText: { color: '#795548', fontSize: 15, fontWeight: '600' },
  footerText: { textAlign: 'center', marginTop: 'auto', marginBottom: 10, fontStyle: 'italic', color: '#9E9E9E', fontSize: 13 },
});

export default LoginScreen;