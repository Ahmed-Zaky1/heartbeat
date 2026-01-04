import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, TextInput, TouchableOpacity, 
  FlatList, KeyboardAvoidingView, Platform, ActivityIndicator, Image, Alert, ImageBackground 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard'; 
import { Video, ResizeMode, Audio } from 'expo-av'; 

// FIREBASE
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, doc, writeBatch, updateDoc, setDoc } from 'firebase/firestore'; 
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../firebaseConfig'; 
import colors from '../constants/colors';

const MY_EMAIL = "admin@gmail.com"; 
const STICKERS = ["❤️", "😘", "🥺", "🔥", "👻", "👀", "🫂", "💤"];
const DEFAULT_WALLPAPER = 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=1000&auto=format&fit=crop';

export default function ChatScreen({ navigation }) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [editingId, setEditingId] = useState(null); 
  const [wallpaper, setWallpaper] = useState(null);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false); // NEW
  
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [sound, setSound] = useState(null);
  const [playingId, setPlayingId] = useState(null);

  const flatListRef = useRef();
  const currentUser = auth.currentUser;
  const isAdmin = currentUser?.email.toLowerCase() === MY_EMAIL.toLowerCase();

  useEffect(() => {
    Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    
    // 1. Message Listener
    const q = query(collection(db, "chats"), orderBy("createdAt", "desc"));
    const chatUnsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(msgs);
      const unread = msgs.filter(m => m.senderId !== currentUser.uid && m.status !== 'read');
      if (unread.length > 0) markMessagesAsRead(unread);
    });

    // 2. Wallpaper Listener
    const settingsUnsub = onSnapshot(doc(db, "settings", "config"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.chatWallpaper) setWallpaper(data.chatWallpaper);
      }
    });

    // 3. Typing Listener
    const typingUnsub = onSnapshot(doc(db, "typing", "status"), (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            // If the person typing IS NOT me, show the indicator
            const otherUid = isAdmin ? "partner_uid" : currentUser.uid; // Simple logic for 2 people
            setIsPartnerTyping(data[isAdmin ? "partnerTyping" : "adminTyping"]);
        }
    });

    return () => {
      chatUnsub();
      settingsUnsub();
      typingUnsub();
      if (sound) sound.unloadAsync();
    };
  }, []);

  const setTypingStatus = async (status) => {
    const statusField = isAdmin ? "adminTyping" : "partnerTyping";
    await setDoc(doc(db, "typing", "status"), { [statusField]: status }, { merge: true });
  };

  const markMessagesAsRead = async (unreadMsgs) => {
    const batch = writeBatch(db);
    unreadMsgs.forEach(msg => {
      const msgRef = doc(db, "chats", msg.id);
      batch.update(msgRef, { status: 'read' });
    });
    await batch.commit();
  };

  const handleLongPress = (item) => {
    const isMe = item.senderId === currentUser?.uid;
    const isDeleted = item.type === 'deleted';
    const canEdit = isMe || isAdmin; 
    const canDelete = isMe || isAdmin; 

    const options = [];
    if (!isDeleted) {
        if (item.type === 'text') options.push({ text: 'Copy Text', onPress: () => copyToClipboard(item.text) });
        if (canEdit && item.type === 'text') options.push({ text: 'Edit Message', onPress: () => startEditing(item) });
        if (canDelete) options.push({ text: 'Delete Message', onPress: () => confirmDelete(item.id), style: 'destructive' });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    if (options.length > 1) Alert.alert("Message Options", "Choose an action:", options);
  };

  const copyToClipboard = async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert("Copied", "Text copied to clipboard.");
  };

  const confirmDelete = (msgId) => {
    Alert.alert("Delete Message?", "This will be visible as deleted to both of you.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMessage(msgId) }
    ]);
  };

  const deleteMessage = async (msgId) => {
    try {
        const msgRef = doc(db, "chats", msgId);
        await updateDoc(msgRef, { type: 'deleted', text: '', mediaUrl: null, deletedBy: isAdmin ? "Admin" : "Partner" });
    } catch (error) { Alert.alert("Error", "Could not delete message"); }
  };

  const startEditing = (item) => {
    setInputText(item.text);
    setEditingId(item.id);
    setShowStickers(false);
  };

  const cancelEditing = () => {
    setInputText("");
    setEditingId(null);
  };

  const toggleRecording = async () => {
    if (recording) {
      setIsRecording(false);
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI(); 
      setRecording(null);
      uploadMedia({ uri, type: 'audio' });
    } else {
      try {
        const { status } = await Audio.requestPermissionsAsync();
        if (status !== 'granted') return Alert.alert("Permission", "Mic access is needed.");
        const newRecording = new Audio.Recording();
        await newRecording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        await newRecording.startAsync();
        setRecording(newRecording);
        setIsRecording(true);
      } catch (err) { console.log('Failed to start recording', err); }
    }
  };

  const playAudio = async (url, msgId) => {
    try {
      if (sound) { await sound.unloadAsync(); setSound(null); setPlayingId(null); if (playingId === msgId) return; }
      const { sound: newSound } = await Audio.Sound.createAsync({ uri: url });
      setSound(newSound);
      setPlayingId(msgId);
      await newSound.playAsync();
      newSound.setOnPlaybackStatusUpdate((status) => { if (status.didJustFinish) { setPlayingId(null); newSound.unloadAsync(); } });
    } catch (e) { console.log(e); }
  };

  const handleSendPress = async () => {
    setTypingStatus(false);
    if (editingId) {
        if (!inputText.trim()) return;
        try {
            const msgRef = doc(db, "chats", editingId);
            await updateDoc(msgRef, { text: inputText, editedAt: serverTimestamp() });
            cancelEditing();
        } catch (error) { Alert.alert("Error", "Could not update message"); }
    } else {
        sendMessage(inputText, 'text');
    }
  };

  const sendMessage = async (text, type = 'text', mediaUrl = null) => {
    if (type === 'text' && !text) return;
    setInputText(""); setShowStickers(false);
    await addDoc(collection(db, "chats"), { type, text: text || "", mediaUrl, senderId: currentUser.uid, createdAt: serverTimestamp(), status: 'sent' });
  };

  const pickAndSendMedia = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, quality: 0.5 });
    if (!result.canceled) uploadMedia(result.assets[0]);
  };

  const uploadMedia = async (asset) => {
    setUploading(true);
    try {
      let folder = 'chat'; let type = 'image'; let ext = 'jpg';
      if (asset.type === 'video') { type = 'video'; ext = 'mp4'; }
      if (asset.type === 'audio') { type = 'audio'; ext = 'm4a'; }
      const filename = `${folder}/${Date.now()}.${ext}`;
      const storageRef = ref(storage, filename);
      const fileBlob = await fetch(asset.uri).then(r => r.blob());
      await uploadBytes(storageRef, fileBlob);
      const url = await getDownloadURL(storageRef);
      await sendMessage(null, type, url);
      setUploading(false);
    } catch (error) { setUploading(false); Alert.alert("Error", "Upload failed."); }
  };

  const renderItem = ({ item }) => {
    const isMe = item.senderId === currentUser?.uid;
    const isAudioPlaying = playingId === item.id;
    const isDeleted = item.type === 'deleted';
    
    return (
      <View style={[styles.messageRow, isMe ? styles.messageRowRight : styles.messageRowLeft]}>
        {!isMe && <View style={styles.avatar}><Text style={styles.avatarText}>{isAdmin ? "H" : "M"}</Text></View>}
        <TouchableOpacity 
            onLongPress={() => handleLongPress(item)} 
            delayLongPress={400} 
            activeOpacity={0.7}
            style={[styles.bubbleGlass, isMe ? styles.bubbleMe : styles.bubbleThem, isDeleted && styles.bubbleDeleted]}
        >
          {isDeleted ? (
            <Text style={styles.deletedText}>🚫 {item.deletedBy === (isAdmin ? "Admin" : "Partner") ? "You" : item.deletedBy} deleted this message</Text>
          ) : item.type === 'image' ? (
            <View style={styles.mediaContainerGlass}><Image source={{ uri: item.mediaUrl }} style={styles.chatMedia} /></View>
          ) : item.type === 'video' ? (
            <View style={styles.mediaContainerGlass}><Video style={styles.chatMedia} source={{ uri: item.mediaUrl }} useNativeControls resizeMode={ResizeMode.CONTAIN} /></View>
          ) : item.type === 'sticker' ? (
            <Text style={styles.stickerText}>{item.text}</Text>
          ) : item.type === 'audio' ? (
            <View style={styles.audioContainer}>
              <TouchableOpacity onPress={() => playAudio(item.mediaUrl, item.id)}><Ionicons name={isAudioPlaying ? "stop-circle" : "play-circle"} size={40} color="white" /></TouchableOpacity>
              <Text style={styles.audioText}>{isAudioPlaying ? "Playing..." : "Voice Note"}</Text>
            </View>
          ) : (
            <View>
                <Text style={[styles.messageText, { color: 'white' }]}>{item.text}</Text>
                {item.editedAt && <Text style={styles.editedLabel}>(edited)</Text>}
            </View>
          )}
          {isMe && !isDeleted && (
            <View style={styles.tickContainer}><Ionicons name="checkmark-done" size={16} color={item.status === 'read' ? '#4fc3f7' : 'rgba(255,255,255,0.4)'} /></View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <ImageBackground source={{ uri: wallpaper || DEFAULT_WALLPAPER }} style={styles.background} resizeMode="cover">
      <LinearGradient colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.glassHeader}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}><Ionicons name="chevron-back" size={28} color="white" /></TouchableOpacity>
          <View style={{alignItems: 'center'}}>
            <Text style={styles.headerTitle}>Our Space</Text>
            {isPartnerTyping && <Text style={styles.typingIndicator}>typing...</Text>}
          </View>
          <View style={{width: 28}} /> 
        </View>

        <FlatList ref={flatListRef} data={messages} renderItem={renderItem} keyExtractor={item => item.id} inverted contentContainerStyle={styles.listContent} />

        {showStickers && (
          <View style={styles.glassDrawer}>{STICKERS.map((s, i) => (<TouchableOpacity key={i} onPress={() => sendMessage(s, 'sticker')}><Text style={styles.stickerOption}>{s}</Text></TouchableOpacity>))}</View>
        )}

        {editingId && (
          <View style={styles.editingBannerGlass}><Text style={styles.editingTextGlass}>Editing Message...</Text><TouchableOpacity onPress={cancelEditing}><Ionicons name="close-circle" size={24} color="white"/></TouchableOpacity></View>
        )}

        <View style={styles.glassInputContainer}>
          <TouchableOpacity style={styles.iconButton} onPress={pickAndSendMedia} disabled={uploading}>
            {uploading ? <ActivityIndicator size="small" color="white" /> : <Ionicons name="add-circle" size={32} color="rgba(255,255,255,0.8)" />}
          </TouchableOpacity>
          <TextInput
            style={styles.glassInput} 
            value={inputText} 
            onChangeText={(t) => {
                setInputText(t);
                setTypingStatus(t.length > 0);
            }}
            placeholder="Message..." 
            placeholderTextColor="rgba(255,255,255,0.5)" 
            multiline
            onBlur={() => setTypingStatus(false)}
            onFocus={() => setShowStickers(false)}
          />
          {!inputText && (<TouchableOpacity style={styles.iconButton} onPress={() => setShowStickers(!showStickers)}><Ionicons name="happy-outline" size={26} color="rgba(255,255,255,0.8)" /></TouchableOpacity>)}
          <TouchableOpacity style={[styles.sendButtonGlass, isRecording && {backgroundColor: 'red'}]} onPress={inputText ? handleSendPress : toggleRecording}>
            <Ionicons name={inputText ? (editingId ? "checkmark" : "send") : (isRecording ? "stop" : "mic")} size={22} color="white" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  container: { flex: 1 },
  glassHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 60, paddingBottom: 15, paddingHorizontal: 20, backgroundColor: 'rgba(0, 0, 0, 0.7)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', zIndex: 10 },
  headerTitle: { fontSize: 20, fontWeight: '900', letterSpacing: 1, color: 'white' },
  typingIndicator: { fontSize: 10, color: '#ff4081', fontStyle: 'italic', marginTop: -2 },
  backButton: { padding: 5 },
  listContent: { paddingHorizontal: 15, paddingBottom: 20 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 6 },
  messageRowRight: { justifyContent: 'flex-end' },
  messageRowLeft: { justifyContent: 'flex-start' },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 8, marginBottom: 5 },
  avatarText: { fontSize: 10, fontWeight: 'bold', color: 'white' },
  bubbleGlass: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 5 },
  bubbleMe: { backgroundColor: 'rgba(255, 64, 129, 0.5)', borderBottomRightRadius: 2 }, 
  bubbleThem: { backgroundColor: 'rgba(255, 255, 255, 0.2)', borderBottomLeftRadius: 2 },
  bubbleDeleted: { backgroundColor: 'rgba(0,0,0,0.5)', borderColor: 'rgba(255,255,255,0.1)' },
  deletedText: { fontStyle: 'italic', color: '#ccc', fontSize: 13 },
  messageText: { fontSize: 16, lineHeight: 22, color: 'white' },
  editedLabel: { fontSize: 9, fontStyle: 'italic', color: 'rgba(255,255,255,0.6)', marginTop: 2, alignSelf: 'flex-end' },
  mediaContainerGlass: { borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  chatMedia: { width: 220, height: 220, backgroundColor: 'black' },
  audioContainer: { flexDirection: 'row', alignItems: 'center', minWidth: 130 },
  audioText: { marginLeft: 10, fontWeight: 'bold', color: 'white' },
  tickContainer: { alignSelf: 'flex-end', marginTop: -2 },
  glassInputContainer: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingBottom: 35, backgroundColor: 'rgba(0, 0, 0, 0.8)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  glassInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 10, fontSize: 16, maxHeight: 100, color: 'white', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  iconButton: { padding: 5 },
  sendButtonGlass: { backgroundColor: colors.primary, width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', shadowColor: colors.primary, shadowOpacity: 0.6, shadowRadius: 10, elevation: 5 },
  glassDrawer: { flexDirection: 'row', justifyContent: 'space-around', padding: 15, backgroundColor: 'rgba(0,0,0,0.9)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  stickerOption: { fontSize: 30 },
  editingBannerGlass: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, backgroundColor: 'rgba(255, 255, 255, 0.15)', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  editingTextGlass: { color: 'white', fontWeight: 'bold', fontSize: 12 }
});