import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, Dimensions, 
  Modal, Animated, TouchableWithoutFeedback, Easing 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av'; 
import { doc, setDoc, collection, onSnapshot, getDoc } from 'firebase/firestore'; // Added getDoc
import { listAll, getDownloadURL, ref } from 'firebase/storage'; 
import { db, auth, storage } from '../firebaseConfig'; 

const { width, height } = Dimensions.get('window');
const LOCAL_IMAGE = require('../../assets/default_image.png'); 

// --- CONFIGURATION ---
const MY_EMAIL = "admin@gmail.com"; 

// HARDCODED UIDS
const ADMIN_UID = "7mUi2fWqnrgjtNS7cSBE2VrQx3u2"; // You
const HER_UID = "bNozDEW0WgguXL6mxCRr9GU6oE53";   // Her

// --- IMPORTANT DATES (FINAL) ---
const ANNIVERSARY_DATE = "2023-08-02"; 
const HER_BIRTHDAY = "2002-02-02";     
const HIS_BIRTHDAY = "1999-12-12";     

// --- QUIP LISTS ---
const KISS_QUIPS_FOR_HER = ["She definitely felt that.", "Her knees just got weak.", "Blush detected.", "She's smiling like a dork.", "Target: Her Lips. Captured.", "You ruined her focus.", "She loves you. Obviously.", "Digital lipstick applied.", "Heart rate spike (Hers).", "Smooch delivered.", "She's typing 'I miss you'.", "She might demand a real one.", "Butterflies deployed.", "She's rolling her eyes (affectionately).", "Direct hit to her heart.", "She checked her reflection.", "She's trying to act cool.", "She bit her lip.", "She's showing her friends.", "She's thinking about you.", "She is now distracted.", "She whispered 'idiot' (affectionately).", "She loves you more than coffee.", "She got chills.", "She's looking at your pic.", "She sighed happily.", "Sending cheesy emoji...", "She's yours.", "She forgot what she was doing."];
const SQUEEZE_QUIPS_FOR_HER = ["She's stuck.", "Oxygen dropping... from love.", "Squished virtually.", "She feels safe.", "Maximum coziness.", "Blanket mode activated.", "Rib-popping hug.", "Warmth received.", "She took a deep breath.", "Bear hug: Success.", "She wishes you were here.", "Holding her close.", "She's melting.", "Comfort: 100%.", "Shoulders relaxed.", "She feels tiny.", "Never letting go.", "Closed eyes, smiling.", "Feels protected.", "Snuggling her phone.", "Needs a real one ASAP.", "Warm and fuzzy.", "Happy squeak noise.", "Trapped in love.", "Feeling smol.", "Loves your hugs."];
const KISS_QUIPS_FOR_HIM = ["He felt that.", "Grinning like an idiot.", "Ego skyrocketed.", "Distracted him.", "Target: His Lips. Destroyed.", "He got butterflies.", "Major simp detected.", "He's melting.", "Heart rate spike (His).", "Smooch delivered.", "Typing cheesy reply...", "He might come over.", "He's blushing.", "Stopped gaming for this.", "Direct hit.", "Fixed his hair.", "Showing the boys.", "Main character energy.", "Forgot how to speak.", "Weak for you.", "Staring and smiling.", "He's the lucky one.", "Weird happy noise.", "Obsessed with you."];
const SQUEEZE_QUIPS_FOR_HIM = ["He needed that.", "Superhero feeling.", "Squished virtually.", "Never letting go.", "Maximum coziness.", "Squeezing phone back.", "Forgot his name.", "Warmth received.", "Happy sigh.", "Koala hug: Success.", "Wishes you were here.", "Holding him close.", "Soft for you.", "Comfort: 100%.", "Strong but soft.", "Relaxed jaw.", "Better mood instantly.", "Teddy bear mode.", "Not letting go first.", "Closed eyes.", "Loves your hugs.", "Charging up."];

// --- TIMING ---
const VIEW_DURATION = 6000; 
const FADE_DURATION = 1500; 

export default function HomeScreen({ navigation }) {
  const [vaultUrls, setVaultUrls] = useState([]); 
  const [indexA, setIndexA] = useState(0);
  const [indexB, setIndexB] = useState(1);
  const fadeAnim = useRef(new Animated.Value(0)).current; 
  const [showingA, setShowingA] = useState(true);
  const [energy, setEnergy] = useState(1000000);
  const [isCharging, setIsCharging] = useState(false);
  const [particles, setParticles] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalEnergy, setModalEnergy] = useState("");
  const [modalQuip, setModalQuip] = useState("");
  const [partnerStatus, setPartnerStatus] = useState("");
  const [dateDisplay, setDateDisplay] = useState({ text: "Loading...", isSpecial: false });

  const scaleKiss = useRef(new Animated.Value(1)).current; 
  const scaleSqueeze = useRef(new Animated.Value(1)).current;
  const fillAnim = useRef(new Animated.Value(0)).current;
  const breatheAnim = useRef(new Animated.Value(1)).current;
  const particleInterval = useRef(null);
  const energyTimer = useRef(null);

  const currentUser = auth.currentUser;
  const isAdmin = currentUser?.email.toLowerCase() === MY_EMAIL.toLowerCase();

  // --- NEW: PUSH NOTIFICATION SENDER ---
  const sendPushNotification = async (targetToken, title, body) => {
    if (!targetToken) return;
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: targetToken,
          sound: 'default',
          title: title,
          body: body,
          data: { type: 'heartbeat' },
        }),
      });
    } catch (e) { console.log("Push Error:", e); }
  };

  useEffect(() => {
    const init = async () => {
      try { await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, staysActiveInBackground: false, shouldDuckAndroid: true }); } catch (e) {}
      try {
        const res = await listAll(ref(storage, '')); 
        if (res.items.length > 0) {
          const urls = await Promise.all(res.items.map(item => getDownloadURL(item)));
          setVaultUrls(urls);
          if (urls.length > 1) setIndexB(1);
        }
      } catch (e) { console.log("Vault Error:", e); }
    };
    init();
    calculateRelationshipDays();

    Animated.loop(
      Animated.sequence([
        Animated.timing(breatheAnim, { toValue: 1.05, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(breatheAnim, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
      ])
    ).start();

    const partnerUid = isAdmin ? HER_UID : ADMIN_UID;
    const unsubStatus = onSnapshot(doc(db, "users", partnerUid), (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            setPartnerStatus(data.status || "");
        }
    });

    return () => unsubStatus();
  }, [isAdmin]);

  const calculateRelationshipDays = () => {
    const today = new Date();
    const start = new Date(ANNIVERSARY_DATE);
    const herBday = new Date(HER_BIRTHDAY);
    const hisBday = new Date(HIS_BIRTHDAY);

    const isAnniversary = (today.getMonth() === start.getMonth() && today.getDate() === start.getDate());
    const isHerBday = (today.getMonth() === herBday.getMonth() && today.getDate() === herBday.getDate());
    const isHisBday = (today.getMonth() === hisBday.getMonth() && today.getDate() === hisBday.getDate());

    if (isAnniversary) {
        const years = today.getFullYear() - start.getFullYear();
        setDateDisplay({ text: `HAPPY ${years} YEAR ANNIVERSARY! 🥂`, isSpecial: true });
        return;
    }
    if (isHerBday) {
        const age = today.getFullYear() - herBday.getFullYear();
        setDateDisplay({ text: `HAPPY ${age}th BIRTHDAY TO HER! 🎂`, isSpecial: true });
        return;
    }
    if (isHisBday) {
        const age = today.getFullYear() - hisBday.getFullYear();
        setDateDisplay({ text: `HAPPY ${age}th BIRTHDAY TO HIM! 🎉`, isSpecial: true });
        return;
    }

    const diffTime = Math.abs(today - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    setDateDisplay({ text: `${diffDays} DAYS TOGETHER`, isSpecial: false });
  };

  useEffect(() => {
    if (vaultUrls.length <= 1) return;
    const total = vaultUrls.length;
    const timer = setTimeout(() => {
        const toValue = showingA ? 1 : 0;
        Animated.timing(fadeAnim, { toValue: toValue, duration: FADE_DURATION, useNativeDriver: true }).start(({ finished }) => {
            if (finished) {
                if (showingA) setIndexA((indexB + 1) % total);
                else setIndexB((indexA + 1) % total);
                setShowingA(!showingA);
            }
        });
    }, VIEW_DURATION);
    return () => clearTimeout(timer);
  }, [vaultUrls, showingA, indexA, indexB]); 

  const playSound = async (type) => {
    try {
        let soundFile = type === 'kiss' ? require('../../assets/kiss.mp3') : (isAdmin ? require('../../assets/squeeze.mp3') : require('../../assets/squeeze1.mp3'));
        const { sound } = await Audio.Sound.createAsync(soundFile);
        await sound.playAsync();
        sound.setOnPlaybackStatusUpdate(async (s) => { if (s.didJustFinish) await sound.unloadAsync(); });
    } catch (e) { console.log("Sound Error:", e); }
  };

  useEffect(() => {
    if (isCharging) {
      Animated.timing(fillAnim, { toValue: 1, duration: 3000, useNativeDriver: false }).start();
      energyTimer.current = setInterval(() => setEnergy(prev => prev + 75000), 100);
    } else {
      fillAnim.stopAnimation(); fillAnim.setValue(0);
      clearInterval(energyTimer.current);
    }
    return () => clearInterval(energyTimer.current);
  }, [isCharging]);

  const createParticle = (type) => {
    const id = Math.random().toString();
    const emoji = type === 'kiss' ? "💋" : "❤️";
    const startX = type === 'kiss' ? width * 0.25 : width * 0.75; 
    const newParticle = { id, emoji, x: startX + (Math.random() * 50 - 25), y: new Animated.Value(height * 0.55), opacity: new Animated.Value(1) };
    setParticles((prev) => [...prev, newParticle]);
    Animated.parallel([
      Animated.timing(newParticle.y, { toValue: height * 0.1, duration: 2500, useNativeDriver: true }),
      Animated.timing(newParticle.opacity, { toValue: 0, duration: 2500, useNativeDriver: true }),
    ]).start(() => setParticles((prev) => prev.filter((p) => p.id !== id)));
  };

  const startAction = (anim, type) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsCharging(true); setEnergy(1000000); 
    Animated.timing(anim, { toValue: 1.5, duration: 3000, useNativeDriver: true }).start();
    particleInterval.current = setInterval(() => createParticle(type), 150);
  };

  const endAction = async (anim, type) => {
    setIsCharging(false); 
    clearInterval(particleInterval.current); 
    anim.stopAnimation();
    let pool = isAdmin ? (type === 'kiss' ? KISS_QUIPS_FOR_HER : SQUEEZE_QUIPS_FOR_HER) : (type === 'kiss' ? KISS_QUIPS_FOR_HIM : SQUEEZE_QUIPS_FOR_HIM);

    if (energy > 1100000) { 
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSound(type);
      const score = Math.floor(energy).toLocaleString();
      const randomQuip = pool[Math.floor(Math.random() * pool.length)];
      setModalTitle(type === 'kiss' ? "KISS SENT" : "SQUEEZE SENT"); 
      setModalEnergy(score); 
      setModalQuip(randomQuip); 
      setModalVisible(true);

      const targetUid = isAdmin ? HER_UID : ADMIN_UID;
      
      // 1. Log to Firestore (Database Update)
      const newNotifRef = doc(collection(db, "notifications"));
      setDoc(newNotifRef, { targetUid, message: randomQuip, type: "heartbeat", read: false, imageUrl: "", sender: currentUser.uid, timestamp: Date.now() });
      setDoc(doc(db, "signals", "latest"), { type, sender: currentUser.uid, timestamp: Date.now(), energyVal: score, quipText: randomQuip });

      // 2. TRIGGER PUSH NOTIFICATION (Buzzer)
      try {
        const userDoc = await getDoc(doc(db, "users", targetUid));
        if (userDoc.exists()) {
          const token = userDoc.data().pushToken;
          if (token) {
            const pushTitle = type === 'kiss' ? "A Kiss Received! 💋" : "A Squeeze Received! ❤️";
            sendPushNotification(token, pushTitle, randomQuip);
          }
        }
      } catch (e) { console.log("Token Fetch Error:", e); }
    }
    Animated.spring(anim, { toValue: 1, friction: 4, useNativeDriver: true }).start();
  };

  // --- RENDER HELPERS ---
  const hasVault = vaultUrls.length > 0;
  const uriA = hasVault ? vaultUrls[indexA] : null; const sourceA = uriA ? { uri: uriA } : LOCAL_IMAGE;
  const uriB = hasVault ? vaultUrls[indexB] : null; const sourceB = uriB ? { uri: uriB } : LOCAL_IMAGE;
  const opacityA = fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const opacityB = fadeAnim; 

  return (
    <View style={styles.container}>
      <Animated.Image source={sourceA} style={[StyleSheet.absoluteFillObject, { opacity: opacityA }]} blurRadius={10} />
      <Animated.Image source={sourceB} style={[StyleSheet.absoluteFillObject, { opacity: opacityB }]} blurRadius={10} />
      
      <LinearGradient colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0.85)']} style={styles.overlay}>
        <View style={styles.topSection}>
            <View style={[styles.datePill, dateDisplay.isSpecial && styles.specialPill]}>
                <Text style={[styles.dateText, dateDisplay.isSpecial && styles.specialText]}>{dateDisplay.text}</Text>
            </View>
            {partnerStatus ? (
                <View style={styles.statusGlass}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>{partnerStatus}</Text>
                </View>
            ) : null}
        </View>

        {particles.map((p) => (
          <Animated.Text key={p.id} style={[styles.particle, { transform: [{ translateY: p.y }], opacity: p.opacity, left: p.x }]}>{p.emoji}</Animated.Text>
        ))}

        <Modal visible={modalVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.glassModal}>
                <Text style={styles.modalTitle}>{modalTitle}</Text>
                <Text style={styles.modalEnergy}>{modalEnergy}</Text>
                <Text style={styles.modalQuip}>{modalQuip}</Text>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setModalVisible(false)}>
                    <Text style={styles.closeBtnText}>NICE.</Text>
                </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <View style={styles.cardContainer}>
          <View style={styles.photoFrame}>
            <View style={{flex:1, backgroundColor: 'rgba(255,255,255,0.05)'}}>
                <Animated.Image source={sourceA} style={[StyleSheet.absoluteFillObject, { opacity: opacityA }]} resizeMode="cover" />
                <Animated.Image source={sourceB} style={[StyleSheet.absoluteFillObject, { opacity: opacityB }]} resizeMode="cover" />
            </View>
          </View>
        </View>

        <View style={styles.midActions}>
          <View style={{alignItems:'center'}}>
              <TouchableWithoutFeedback onPressIn={() => startAction(scaleKiss, 'kiss')} onPressOut={() => endAction(scaleKiss, 'kiss')}>
                <Animated.View style={[styles.glassBtn, { transform: [{ scale: Animated.multiply(scaleKiss, breatheAnim) }] }]}>
                    <Text style={{fontSize: 40}}>💋</Text>
                </Animated.View>
              </TouchableWithoutFeedback>
              <Text style={styles.btnLabel}>KISS</Text>
          </View>
          <View style={{alignItems:'center'}}>
              <TouchableWithoutFeedback onPressIn={() => startAction(scaleSqueeze, 'squeeze')} onPressOut={() => endAction(scaleSqueeze, 'squeeze')}>
                <Animated.View style={[styles.glassBtn, { transform: [{ scale: Animated.multiply(scaleSqueeze, breatheAnim) }] }]}>
                    <Ionicons name="heart" size={40} color="#ff4081" />
                </Animated.View>
              </TouchableWithoutFeedback>
              <Text style={styles.btnLabel}>SQUEEZE</Text>
          </View>
        </View>

        <View style={styles.meterContainer} pointerEvents="none">
          <Animated.View style={[styles.meterFill, { height: fillAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 130] }) }]}>
            <Ionicons name="heart" size={130} color="#ff4081" style={{ position: 'absolute', bottom: 0 }} />
          </Animated.View>
        </View>

        <View style={styles.glassNav}>
          <TouchableOpacity onPress={() => {}}><Ionicons name="home" size={26} color="#ff4081" /></TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Chat')}><Ionicons name="chatbox-outline" size={26} color="#ccc" /></TouchableOpacity>
          {isAdmin && (
            <TouchableOpacity onPress={() => navigation.navigate('Vault')}>
                <Ionicons name="images-outline" size={26} color="#ccc" />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}><Ionicons name="settings-outline" size={26} color="#ccc" /></TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { flex: 1, paddingHorizontal: 20, paddingTop: 60 },
  topSection: { alignItems: 'center', marginBottom: 20 },
  datePill: { marginBottom: 10, paddingHorizontal: 15, paddingVertical: 5, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  dateText: { color: '#ccc', fontSize: 12, fontWeight: 'bold', letterSpacing: 1 },
  specialPill: { backgroundColor: 'rgba(255, 215, 0, 0.2)', borderColor: '#ffd700' },
  specialText: { color: '#ffd700', fontSize: 14, fontWeight: '900' },
  statusGlass: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00e676', marginRight: 8 },
  statusText: { color: 'white', fontWeight: '600', fontSize: 13, letterSpacing: 0.5 },
  particle: { position: 'absolute', fontSize: 32, zIndex: 1, color: 'white' },
  cardContainer: { alignItems: 'center', marginBottom: 40 },
  photoFrame: { width: width * 0.8, height: width * 0.8, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  midActions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 },
  glassBtn: { width: 90, height: 90, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  btnLabel: { color: 'white', marginTop: 10, fontSize: 12, fontWeight: 'bold', opacity: 0.7, letterSpacing: 1 },
  meterContainer: { position: 'absolute', bottom: 245, left: 0, right: 0, alignItems: 'center' },
  meterFill: { width: 130, overflow: 'hidden' },
  glassNav: { position: 'absolute', bottom: 30, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-around', backgroundColor: 'rgba(0,0,0,0.9)', paddingVertical: 20, borderRadius: 40, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  glassModal: { width: '85%', backgroundColor: '#1a1a1a', borderRadius: 30, padding: 35, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { color: '#ff4081', fontWeight: 'bold', letterSpacing: 2, fontSize: 16, marginBottom: 10 },
  modalEnergy: { color: 'white', fontSize: 36, fontWeight: '900', marginBottom: 15 },
  modalQuip: { color: '#bbb', textAlign: 'center', fontStyle: 'italic', fontSize: 18, marginBottom: 25 },
  closeBtn: { backgroundColor: '#ff4081', paddingHorizontal: 40, paddingVertical: 15, borderRadius: 25 },
  closeBtnText: { color: 'white', fontWeight: '900', letterSpacing: 1 }
});