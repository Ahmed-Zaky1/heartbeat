import React, { useEffect, useState } from 'react';
import { View, Text, Modal, Image, StyleSheet, TouchableOpacity, Dimensions, Animated, LogBox } from 'react-native';
import { collection, query, where, onSnapshot, doc, updateDoc, limit } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebaseConfig';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

// 1. HARDCODED ID (Your UID)
const ADMIN_UID = "7mUi2fWqnrgjtNS7cSBE2VrQx3u2";

// 2. YOUR AUDIO FILES (Mapped Correctly)
// If YOU are receiving the message, you want to hear HER voice (squeeze1)
const SOUND_FOR_HIM = require('../../assets/squeeze1.mp3'); 

// If SHE is receiving the message, she wants to hear YOUR voice (squeeze)
const SOUND_FOR_HER = require('../../assets/squeeze.mp3'); 

// Silence permission warnings during logout
LogBox.ignoreLogs(['Firestore: Listen failed', 'permission-denied']);

export default function LoveNotification() {
  const [notification, setNotification] = useState(null);
  const [user, setUser] = useState(null);
  const [fadeAnim] = useState(new Animated.Value(0));

  // Stage 1: Track User
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser); 
    });
    return () => unsubAuth();
  }, []);

  // Stage 2: Listen for Love Notes
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "notifications"),
      where("targetUid", "==", user.uid),
      where("read", "==", false),
      where("type", "==", "heartbeat"),
      limit(1)
    );

    const unsubscribeSnapshot = onSnapshot(q, async (snapshot) => {
      if (!snapshot.empty) {
        const notifDoc = snapshot.docs[0];
        const data = notifDoc.data();

        setNotification({ id: notifDoc.id, ...data });

        // 3. LOGIC: Decide which sound to play
        // If logged in user is YOU (Admin), play squeeze1.mp3
        // If logged in user is HER, play squeeze.mp3
        const soundToPlay = (user.uid === ADMIN_UID) ? SOUND_FOR_HIM : SOUND_FOR_HER;

        try {
          const { sound } = await Audio.Sound.createAsync(soundToPlay);
          await sound.playAsync();
        } catch (e) {
          console.log("Audio Error:", e);
        }

        // Mark as read so it doesn't loop
        try {
            await updateDoc(doc(db, "notifications", notifDoc.id), { read: true });
        } catch (e) {
            console.log("Read receipt failed.");
        }

        Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }).start();
      }
    }, (error) => {
      if (error.code === 'permission-denied') return;
      console.error("Notification Error:", error);
    });

    return () => unsubscribeSnapshot();
  }, [user]);

  if (!notification) return null;

  return (
    <Modal visible={true} transparent animationType="none">
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        
        <Image source={{ uri: notification.imageUrl }} style={styles.bgImage} resizeMode="cover" />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.9)']} style={styles.gradient} />

        <View style={styles.textContainer}>
            <View style={styles.iconContainer}>
                <Ionicons name="heart" size={50} color="#ff4081" />
            </View>
            <Text style={styles.messageText}>"{notification.message}"</Text>
            
            <TouchableOpacity style={styles.closeBtn} onPress={() => setNotification(null)}>
                <Text style={styles.btnText}>RECEIVED 💖</Text>
            </TouchableOpacity>
        </View>

      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  bgImage: { width: width, height: height, position: 'absolute' },
  gradient: { flex: 1, position: 'absolute', width: width, height: height },
  textContainer: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 80, paddingHorizontal: 30 },
  iconContainer: { marginBottom: 20, shadowColor: '#ff4081', shadowOpacity: 0.8, shadowRadius: 20 },
  messageText: { color: 'white', fontSize: 24, fontWeight: 'bold', fontStyle: 'italic', textAlign: 'center', marginBottom: 40, textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: {width: 1, height: 1}, textShadowRadius: 10 },
  closeBtn: { backgroundColor: 'rgba(255, 64, 129, 0.9)', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, borderWidth: 1, borderColor: 'white' },
  btnText: { color: 'white', fontWeight: '900', letterSpacing: 1 }
});