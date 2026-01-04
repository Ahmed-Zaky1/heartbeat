import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  Alert, 
  ActivityIndicator, 
  KeyboardAvoidingView, 
  Platform, 
  ImageBackground, 
  Dimensions 
} from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebaseConfig';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

// We use the local image for stability (no loading time, works offline)
const BACKGROUND_IMAGE = require('../../assets/default_image.png');

export default function LoginScreen({ navigation }) { 
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (email === '' || password === '') {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);

    try {
      // 1. The Critical Fix: Log in with Firebase
      await signInWithEmailAndPassword(auth, email, password);
      
      console.log("Login Success!");
      setLoading(false);

      // 2. The Critical Fix: Manually Navigate to Home
      navigation.replace('Home');

    } catch (error) {
      setLoading(false);
      // Clean up the error message for the user
      const cleanError = error.message.replace('Firebase: ', '').replace('auth/', '');
      Alert.alert('Login Failed', cleanError);
    }
  };

  return (
    <ImageBackground 
      source={BACKGROUND_IMAGE} 
      style={styles.background} 
      resizeMode="cover"
      blurRadius={3} // Added a slight blur to make text pop
    >
      <LinearGradient colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.8)']} style={styles.overlay}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
          style={styles.container}
        >
          
          {/* HEADER */}
          <View style={styles.headerContainer}>
            <Text style={styles.appTitle}>A & E HeartBeat</Text>
            <Text style={styles.tagline}>We may be away from each other, but we are never far away.</Text>
          </View>

          {/* GLASS CARD FORM */}
          <View style={styles.glassCard}>
            <Text style={styles.cardTitle}>Welcome!</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#ccc"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor="#ccc"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#ff4081" />
              ) : (
                <Text style={styles.buttonText}>Log In</Text>
              )}
            </TouchableOpacity>
          </View>

        </KeyboardAvoidingView>
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: width, height: height },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', width: '100%' },
  
  headerContainer: { marginBottom: 40, alignItems: 'center' },
  appTitle: { 
    fontSize: 48, 
    fontWeight: 'bold', 
    color: 'white', 
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: {width: -1, height: 1},
    textShadowRadius: 10
  },
  tagline: { fontSize: 16, color: '#eee', marginTop: 5, fontStyle: 'italic' },

  glassCard: {
    width: '85%',
    backgroundColor: 'rgba(255, 255, 255, 0.15)', // Glass effect
    borderRadius: 25,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    shadowColor: "#000", 
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3, 
    shadowRadius: 20,
  },
  cardTitle: { fontSize: 24, fontWeight: 'bold', color: 'white', marginBottom: 25 },
  
  input: {
    width: '100%', 
    height: 50, 
    backgroundColor: 'rgba(0,0,0,0.4)', // Darker background for inputs
    borderRadius: 12, 
    paddingHorizontal: 15, 
    marginBottom: 15, 
    fontSize: 16, 
    color: 'white', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.2)'
  },
  
  button: {
    width: '100%', 
    height: 50, 
    backgroundColor: 'white',
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginTop: 10,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  // Used hex #ff4081 to ensure it matches your theme without needing an external colors file
  buttonText: { color: '#ff4081', fontSize: 18, fontWeight: '900' }
});