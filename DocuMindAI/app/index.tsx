import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';

export default function AuthScreen() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true); // Toggle between Login and Sign Up
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // --- HANDLERS ---

  const handleAuth = async () => {
    if (!username || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    setIsLoading(true);
    const baseUrl = 'http://192.168.1.179:4000'; // Update with your current Mac IP
    
    try {
      if (isLogin) {
        // --- LOGIN LOGIC ---
        const response = await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`,
        });
        const data = await response.json();

        if (response.ok) {
          await SecureStore.setItemAsync('userToken', data.access_token);
          router.replace('/(tabs)/chat.tsx');
        } else {
          Alert.alert("Login Failed", data.detail || "Invalid credentials");
        }
      } else {
        // --- REGISTER LOGIC ---
        // Note: Using URL params for registration as per your main.py setup
        const response = await fetch(`${baseUrl}/auth/register?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`, {
          method: 'POST',
        });
        const data = await response.json();

        if (response.ok) {
          Alert.alert("Success", "Account created! You can now log in.");
          setIsLogin(true); // Switch to login view
        } else {
          Alert.alert("Registration Failed", data.detail || "User might already exist");
        }
      }
    } catch (error) {
      Alert.alert("Network Error", "Make sure the server is running on your Mac.");
    } finally {
      setIsLoading(false);
    }
  };

  const useQuickDemo = () => {
    setUsername('admin');
    setPassword('admin123');
    // Optional: Auto-trigger login after a tiny delay
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>DocuMind AI</Text>
        <Text style={styles.subtitle}>
          {isLogin ? "Welcome back! Please login." : "Create an account to start."}
        </Text>
        
        <TextInput
          style={styles.input}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity 
          style={[styles.button, isLoading && styles.buttonDisabled]} 
          onPress={handleAuth} 
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.buttonText}>{isLogin ? "Login" : "Sign Up"}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={styles.toggleRow}>
          <Text style={styles.toggleText}>
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <Text style={styles.toggleLinkText}>{isLogin ? "Sign Up" : "Login"}</Text>
          </Text>
        </TouchableOpacity>

        {isLogin && (
          <TouchableOpacity onPress={useQuickDemo} style={styles.demoBtn}>
            <Text style={styles.demoBtnText}>Quick Demo Access</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F0F2F5' },
  card: { backgroundColor: 'white', padding: 30, borderRadius: 24, elevation: 5, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 },
  title: { fontSize: 32, fontWeight: '800', textAlign: 'center', color: '#1A1A1A' },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 30, marginTop: 5 },
  input: { backgroundColor: '#F8F9FA', padding: 16, borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#E1E4E8' },
  button: { backgroundColor: '#007AFF', padding: 18, borderRadius: 12, alignItems: 'center' },
  buttonDisabled: { backgroundColor: '#A0CFFF' },
  buttonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  toggleRow: { marginTop: 20, alignItems: 'center' },
  toggleText: { color: '#666', fontSize: 14 },
  toggleLinkText: { color: '#007AFF', fontWeight: 'bold' },
  demoBtn: { marginTop: 30, borderTopWidth: 1, borderTopColor: '#EEE', paddingTop: 15 },
  demoBtnText: { color: '#888', textAlign: 'center', fontSize: 12, textDecorationLine: 'underline' }
});