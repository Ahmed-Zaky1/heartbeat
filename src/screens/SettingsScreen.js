import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, TextInput, 
  Alert, ActivityIndicator, Image, ScrollView, Dimensions 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';

// FIREBASE IMPORTS
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore'; 
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { signOut } from 'firebase/auth'; // <--- ADDED THIS FOR SAFE LOGOUT
import { auth, db, storage } from '../firebaseConfig'; 
import colors from '../constants/colors';

const { width } = Dimensions.get('window');
const LOCAL_IMAGE = require('../../assets/default_image.png');

// --- CONFIGURATION ---
const ADMIN_UID = "7mUi2fWqnrgjtNS7cSBE2VrQx3u2"; // Your UID
const HER_UID = "bNozDEW0WgguXL6mxCRr9GU6oE53";   // Her UID

export default function SettingsScreen({ navigation }) {
  // ADMIN STATE
  const [frequency, setFrequency] = useState("120"); // Default 120 minutes
  const [loading, setLoading] = useState(false);
  const [wallpaperUrl, setWallpaperUrl] = useState(null);

  // PERSONAL STATE (ME)
  const [myStatus, setMyStatus] = useState("");
  const [myPfp, setMyPfp] = useState(null);       
  const [myName, setMyName] = useState("");       

  // PARTNER STATE (HER)
  const [partnerName, setPartnerName] = useState(""); 
  const [partnerPfp, setPartnerPfp] = useState(null); 
  const [partnerStatus, setPartnerStatus] = useState("Waiting for update..."); 

  const currentUser = auth.currentUser;
  
  // LOGIC: Determine who is logged in
  const isAdmin = currentUser?.uid === ADMIN_UID;
  
  // LOGIC: Set the target UID based on who is logged in
  const PARTNER_UID = isAdmin ? HER_UID : ADMIN_UID;
  
  // LABELS: Dynamic text based on gender/role
  const partnerLabel = isAdmin ? "Her" : "His";
  const partnerPlaceholder = isAdmin ? "Name her..." : "Name him...";

  useEffect(() => {
    // 1. ADMIN FETCH (Global Settings)
    if (isAdmin) {
      const fetchSettings = async () => {
        try {
          const docSnap = await getDoc(doc(db, "settings", "config"));
          if (docSnap.exists()) {
            // Load interval in minutes (default to 120 if missing)
            setFrequency(String(docSnap.data().intervalMinutes || "120"));
            if (docSnap.data().chatWallpaper) setWallpaperUrl(docSnap.data().chatWallpaper);
          }
        } catch (e) { console.log(e); }
      };
      fetchSettings();
    }

    // 2. LISTEN TO PARTNER (Read her Status, Read what I set for her)
    const unsubPartner = onSnapshot(doc(db, "users", PARTNER_UID), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setPartnerStatus(data.status || "No status set yet.");
        // Read back the Name/PFP I set for her
        setPartnerName(data.displayName || "");
        setPartnerPfp(data.pfp || null);
      }
    });

    // 3. LISTEN TO ME (Read my Status, Read what SHE set for me)
    const unsubMe = onSnapshot(doc(db, "users", currentUser.uid), (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            setMyStatus(data.status || "");
            // Read the PFP/Name SHE chose for me
            setMyPfp(data.pfp || null);
            setMyName(data.displayName || "My Profile");
        }
    });

    return () => { unsubPartner(); unsubMe(); };
  }, []);

  // --- ACTIONS ---

  // *** THE NEW SAFE LOGOUT FUNCTION ***
  const handleLogout = async () => {
    try {
      // 1. The "Eject" - Kill all screens immediately
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });

      // 2. Wait a split second for listeners to detach
      setTimeout(async () => {
        // 3. Now verify with Firebase
        await signOut(auth);
        console.log("Safely Logged Out");
      }, 500);
      
    } catch (error) {
      Alert.alert("Logout Error", error.message);
    }
  };

  const saveMyStatus = async () => {
      if (!myStatus.trim()) return;
      await setDoc(doc(db, "users", currentUser.uid), { status: myStatus }, { merge: true });
      Alert.alert("Sent", "Status updated on Home Screen.");
  };

  const updatePartnerName = async () => {
      if (!partnerName.trim()) return;
      // Write to PARTNER'S document
      await setDoc(doc(db, "users", PARTNER_UID), { displayName: partnerName }, { merge: true });
      Alert.alert("Renamed", `You changed ${partnerLabel.toLowerCase()} display name.`);
  };

  const pickPartnerPfp = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });

    if (!result.canceled) {
        setLoading(true);
        try {
            const response = await fetch(result.assets[0].uri);
            const blob = await response.blob();
            // Save to storage
            const storageRef = ref(storage, `profiles/${PARTNER_UID}_pfp.jpg`);
            await uploadBytes(storageRef, blob);
            const url = await getDownloadURL(storageRef);

            // Update PARTNER'S document
            await setDoc(doc(db, "users", PARTNER_UID), { pfp: url }, { merge: true });
            Alert.alert("Updated", `You changed ${partnerLabel.toLowerCase()} profile picture.`);
        } catch (error) {
            Alert.alert("Error", "Upload failed.");
        } finally {
            setLoading(false);
        }
    }
  };

  // --- ADMIN SYSTEM CONTROLS ---

  const saveFrequency = async () => {
    setLoading(true);
    // Parse as integer minutes
    const minutes = parseInt(frequency);
    if (isNaN(minutes) || minutes < 1) { 
        Alert.alert("Error", "Enter a valid number of minutes."); 
        setLoading(false); 
        return; 
    }
    try {
      // Saving as 'intervalMinutes' for precision
      await setDoc(doc(db, "settings", "config"), { 
          intervalMinutes: minutes, 
          updatedBy: currentUser.uid 
      }, { merge: true });
      Alert.alert("Success", `Heartbeat set to every ${minutes} minutes!`);
    } catch (error) { Alert.alert("Error", error.message); }
    setLoading(false);
  };

  const pickWallpaper = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) {
        setLoading(true);
        try {
            const response = await fetch(result.assets[0].uri);
            const blob = await response.blob();
            const storageRef = ref(storage, 'settings/chat_wallpaper.jpg');
            await uploadBytes(storageRef, blob);
            const url = await getDownloadURL(storageRef);
            
            await setDoc(doc(db, "settings", "config"), { chatWallpaper: url }, { merge: true });
            setWallpaperUrl(url);
            Alert.alert("Beautiful!", "Chat wallpaper updated.");
        } catch (error) { Alert.alert("Error", "Upload failed."); }
        setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Image source={LOCAL_IMAGE} style={StyleSheet.absoluteFillObject} blurRadius={10} />
      <LinearGradient colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.85)']} style={styles.overlay}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* 1. IDENTITY CARD */}
          <View style={styles.glassCard}>
             <View style={styles.cardHeaderRow}>
               <Ionicons name="id-card-outline" size={24} color="#fff" />
               <Text style={[styles.cardTitle, { color: 'white' }]}>MY IDENTITY (CHOSEN BY {partnerLabel.toUpperCase()})</Text>
            </View>
            <View style={styles.identityRow}>
                <Image source={myPfp ? { uri: myPfp } : LOCAL_IMAGE} style={styles.myPfpLarge} />
                <View style={styles.identityInfo}>
                    <Text style={styles.myIdentityName}>{myName || "Waiting for name..."}</Text>
                    <Text style={styles.myIdentitySub}>This is how you appear to {partnerLabel.toLowerCase()}.</Text>
                </View>
            </View>
          </View>

          {/* 2. STATUS EXCHANGE (Paper Airplane) */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeaderRow}>
               <Ionicons name="chatbubble-ellipses-outline" size={24} color="#fff" />
               <Text style={[styles.cardTitle, { color: 'white' }]}>STATUS UPDATES</Text>
            </View>

            {/* A. SEE PARTNER STATUS */}
            <View style={styles.partnerStatusBox}>
                <Text style={styles.partnerStatusLabel}>{partnerLabel}'s Current Status:</Text>
                <Text style={styles.partnerStatusText}>"{partnerStatus}"</Text>
            </View>
            
            {/* B. SET MY STATUS */}
            <View style={styles.airplaneInputContainer}>
                <TextInput 
                    style={styles.airplaneInput} 
                    value={myStatus} 
                    onChangeText={setMyStatus} 
                    placeholder="Update your status..." 
                    placeholderTextColor="#aaa"
                />
                <TouchableOpacity style={styles.airplaneBtn} onPress={saveMyStatus}>
                    <Ionicons name="paper-plane" size={20} color="white" style={{ marginLeft: -2 }} />
                </TouchableOpacity>
            </View>
          </View>

          {/* 3. CUSTOMIZE PARTNER */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeaderRow}>
               <Ionicons name="heart-circle-outline" size={24} color="#ff4081" />
               <Text style={[styles.cardTitle, { color: '#ff4081' }]}>CUSTOMIZE {partnerLabel.toUpperCase()}</Text>
            </View>

            <View style={styles.partnerRow}>
                <TouchableOpacity onPress={pickPartnerPfp}>
                    <Image source={partnerPfp ? { uri: partnerPfp } : LOCAL_IMAGE} style={styles.partnerThumb} />
                    <View style={styles.cameraBadge}>
                        <Ionicons name="camera" size={12} color="white" />
                    </View>
                </TouchableOpacity>

                <View style={[styles.airplaneInputContainer, {flex: 1, marginLeft: 15}]}>
                    <TextInput 
                        style={styles.airplaneInput} 
                        value={partnerName} 
                        onChangeText={setPartnerName} 
                        placeholder={partnerPlaceholder}
                        placeholderTextColor="#aaa"
                    />
                    <TouchableOpacity style={styles.editBtn} onPress={updatePartnerName}>
                        <Ionicons name="checkmark" size={20} color="white" />
                    </TouchableOpacity>
                </View>
            </View>
          </View>

          {/* 4. ADMIN SYSTEM CONTROLS (MINUTES) */}
          {isAdmin && (
            <View style={styles.glassCard}>
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="options-outline" size={24} color="#80d8ff" />
                  <Text style={[styles.cardTitle, { color: '#80d8ff' }]}>SYSTEM CONTROL</Text>
                </View>
                
                {/* Frequency in MINUTES */}
                <View style={styles.systemRow}>
                    <Text style={styles.systemLabel}>Heartbeat Interval (Min)</Text>
                    <View style={styles.miniInputBox}>
                        <TextInput 
                            style={styles.miniInput} 
                            value={frequency} 
                            onChangeText={setFrequency} 
                            keyboardType="numeric"
                            placeholder="Min"
                            placeholderTextColor="#aaa"
                        />
                    </View>
                    <TouchableOpacity style={styles.systemSaveBtn} onPress={saveFrequency}>
                        <Text style={styles.systemSaveText}>SAVE</Text>
                    </TouchableOpacity>
                </View>

                {/* Wallpaper */}
                {wallpaperUrl && (
                  <View style={styles.previewContainer}>
                    <Image source={{ uri: wallpaperUrl }} style={styles.previewImage} />
                  </View>
                )}
                <TouchableOpacity style={styles.wallpaperBtn} onPress={pickWallpaper}>
                    <Text style={styles.wallpaperText}>Change Chat Wallpaper</Text>
                    <Ionicons name="image" size={18} color="white" />
                </TouchableOpacity>
            </View>
          )}

          {/* LOGOUT BUTTON - NOW USES SAFE LOGOUT */}
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>Log Out</Text>
            <Ionicons name="log-out-outline" size={20} color="#ff4444" />
          </TouchableOpacity>
          
          <View style={{height: 100}} /> 
        </ScrollView>

        {/* GLASS NAV */}
        <View style={styles.glassNav}>
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Home')}>
             <Ionicons name="home-outline" size={24} color="#ccc" />
             <Text style={styles.navLabel}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Chat')}>
             <Ionicons name="chatbox-outline" size={24} color="#ccc" />
             <Text style={styles.navLabel}>Chat</Text>
          </TouchableOpacity>
          {isAdmin && (
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Vault')}>
               <Ionicons name="images-outline" size={24} color="#ccc" />
               <Text style={styles.navLabel}>Vault</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.navItem}>
             <Ionicons name="settings" size={24} color="#ff4081" />
             <Text style={[styles.navLabel, {color: '#ff4081', fontWeight: 'bold'}]}>Set</Text>
          </TouchableOpacity>
        </View>

      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { flex: 1, paddingTop: 60 },
  header: { marginBottom: 10, paddingHorizontal: 20 },
  headerTitle: { fontSize: 34, fontWeight: '900', color: 'white', letterSpacing: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 10 },

  glassCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 25,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  cardTitle: { fontSize: 13, fontWeight: '900', letterSpacing: 1, marginLeft: 10 },

  // IDENTITY CARD STYLES
  identityRow: { flexDirection: 'row', alignItems: 'center' },
  myPfpLarge: { width: 70, height: 70, borderRadius: 35, borderWidth: 2, borderColor: '#fff' },
  identityInfo: { marginLeft: 15, flex: 1 },
  myIdentityName: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  myIdentitySub: { color: '#ccc', fontSize: 12, marginTop: 4 },

  // STATUS CARD STYLES
  partnerStatusBox: { marginBottom: 15, paddingLeft: 5 },
  partnerStatusLabel: { color: '#ff4081', fontSize: 11, fontWeight: 'bold', marginBottom: 2, textTransform: 'uppercase' },
  partnerStatusText: { color: 'white', fontSize: 16, fontStyle: 'italic' },
  
  // INPUT STYLES
  airplaneInputContainer: { 
    flexDirection: 'row', 
    backgroundColor: 'rgba(0,0,0,0.3)', 
    borderRadius: 25, 
    padding: 5, 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  airplaneInput: { flex: 1, color: 'white', paddingHorizontal: 15, height: 45, fontSize: 15 },
  airplaneBtn: { 
    backgroundColor: '#ff4081', 
    width: 40, height: 40, 
    borderRadius: 20, 
    justifyContent: 'center', alignItems: 'center',
    marginRight: 2
  },
  editBtn: { 
    backgroundColor: 'rgba(255,255,255,0.2)', 
    width: 40, height: 40, 
    borderRadius: 20, 
    justifyContent: 'center', alignItems: 'center',
    marginRight: 2
  },

  // PARTNER ROW
  partnerRow: { flexDirection: 'row', alignItems: 'center' },
  partnerThumb: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#fff' },
  cameraBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#ff4081', padding: 5, borderRadius: 12 },

  // ADMIN SYSTEM ROW
  systemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
  systemLabel: { color: '#ccc', fontSize: 14, fontWeight: 'bold' },
  miniInputBox: { backgroundColor: 'rgba(0,0,0,0.3)', width: 80, height: 45, borderRadius: 10, justifyContent: 'center' },
  miniInput: { color: 'white', textAlign: 'center', fontSize: 18, fontWeight: 'bold' },
  systemSaveBtn: { backgroundColor: 'rgba(255,255,255,0.15)', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  systemSaveText: { color: '#ff80ab', fontWeight: 'bold', fontSize: 12 },
  
  wallpaperBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', padding: 15, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  wallpaperText: { color: '#ddd', fontWeight: 'bold' },
  previewContainer: { height: 100, borderRadius: 10, overflow: 'hidden', marginBottom: 15 },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },

  logoutButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 15, borderRadius: 15, marginTop: 10 },
  logoutText: { fontSize: 16, fontWeight: 'bold', color: '#ff4444', marginRight: 8 },

  glassNav: { position: 'absolute', bottom: 30, flexDirection: 'row', width: '90%', alignSelf: 'center', justifyContent: 'space-around', backgroundColor: 'rgba(20, 20, 20, 0.9)', paddingVertical: 12, borderRadius: 35, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  navItem: { alignItems: 'center', padding: 5, minWidth: 50 },
  navLabel: { fontSize: 10, color: '#ccc', marginTop: 3, fontWeight: 'bold' }
});