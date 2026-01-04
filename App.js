import React from 'react';
import { View } from 'react-native'; // <--- This fixes the "View doesn't exist" error
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

// --- YOUR SCREENS ---
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import ChatScreen from './src/screens/ChatScreen';
import VaultScreen from './src/screens/VaultScreen';
import SettingsScreen from './src/screens/SettingsScreen';

// --- THE NEW NOTIFICATION SYSTEM ---
import LoveNotification from './src/components/LoveNotification';

const Stack = createStackNavigator();

export default function App() {
  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          
          {/* 1. Login is the first screen */}
          <Stack.Screen name="Login" component={LoginScreen} />
          
          {/* 2. Main App Screens */}
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="Vault" component={VaultScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          
        </Stack.Navigator>
      </NavigationContainer>

      {/* 3. The Love Notification (Sits on top of everything invisible) */}
      <LoveNotification />
      
    </View>
  );
}