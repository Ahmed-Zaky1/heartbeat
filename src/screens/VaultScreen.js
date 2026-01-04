import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, TouchableOpacity, FlatList, 
  Dimensions, Image, Alert, Modal, ActivityIndicator, ImageBackground 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';

// FIREBASE
import { ref, listAll, getDownloadURL, uploadBytes, deleteObject } from 'firebase/storage';
import { storage } from '../firebaseConfig'; 
import colors from '../constants/colors';

const { width, height } = Dimensions.get('window');
// Using the same consistent background
const BACKGROUND_IMAGE = 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?q=80&w=1000&auto=format&fit=crop';

export default function VaultScreen({ navigation }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // UPLOAD STATE
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState(""); // Tracks "1/10"
  
  // MODAL FOR VIEWING/DELETING
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  useEffect(() => {
    fetchPhotos();
  }, []);

  const fetchPhotos = async () => {
    setLoading(true);
    try {
      const listRef = ref(storage, '');
      const res = await listAll(listRef);
      
      const urls = await Promise.all(
        res.items.map(async (itemRef) => {
          const url = await getDownloadURL(itemRef);
          return { id: itemRef.name, url, fullRef: itemRef };
        })
      );
      setPhotos(urls);
    } catch (error) {
      console.log("Error fetching photos:", error);
    }
    setLoading(false);
  };

  // --- BATCH UPLOAD LOGIC ---
  const pickAndUpload = async () => {
    // 1. Open Picker with Multi-Select Enabled
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], // Updated specifically for array
      quality: 0.8,
      allowsMultipleSelection: true, // <--- ENABLE BATCH
      selectionLimit: 50,            // <--- LIMIT TO 50
    });

    if (!result.canceled && result.assets.length > 0) {
      handleBatchUpload(result.assets);
    }
  };

  const handleBatchUpload = async (assets) => {
    setUploading(true);
    const total = assets.length;
    let successCount = 0;

    // 2. Loop through every selected photo
    for (let i = 0; i < total; i++) {
        const photo = assets[i];
        
        // Update the UI text
        setProgressText(`${i + 1}/${total}`);

        try {
            const response = await fetch(photo.uri);
            const blob = await response.blob();
            
            // Unique Name
            const filename = `${Date.now()}-${i}-photo.jpg`;
            const storageRef = ref(storage, filename);
            
            await uploadBytes(storageRef, blob);
            successCount++;
        } catch (error) {
            console.log("Failed to upload one image:", error);
        }
    }

    // 3. Finish Up
    setUploading(false);
    setProgressText("");
    fetchPhotos(); // Refresh grid only once at the end
    
    if (successCount === total) {
        Alert.alert("Complete", `${successCount} memories added securely.`);
    } else {
        Alert.alert("Finished", `${successCount}/${total} photos uploaded.`);
    }
  };

  const handleDelete = async () => {
    if (!selectedPhoto) return;
    
    Alert.alert(
      "Delete Memory?",
      "This will remove it from her slideshow.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          style: "destructive", 
          onPress: async () => {
            try {
              await deleteObject(selectedPhoto.fullRef);
              setSelectedPhoto(null);
              fetchPhotos(); // Refresh
            } catch (e) { Alert.alert("Error", "Could not delete."); }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity onPress={() => setSelectedPhoto(item)}>
      <View style={styles.gridItem}>
        <Image source={{ uri: item.url }} style={styles.gridImage} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.5)']} style={styles.gridOverlay} />
      </View>
    </TouchableOpacity>
  );

  return (
    <ImageBackground source={{ uri: BACKGROUND_IMAGE }} style={styles.background} resizeMode="cover">
      <LinearGradient colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0.9)']} style={styles.overlay}>
        
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>The Vault</Text>
          <Text style={styles.headerSubtitle}>{photos.length} Memories Stored</Text>
        </View>

        {/* PHOTO GRID */}
        {loading ? (
          <View style={styles.centerContainer}><ActivityIndicator size="large" color="#ff4081" /></View>
        ) : (
          <FlatList
            data={photos}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            numColumns={3}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* PHOTO MODAL */}
        <Modal visible={!!selectedPhoto} transparent={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.glassModal}>
              {selectedPhoto && (
                <>
                  <Image source={{ uri: selectedPhoto.url }} style={styles.fullImage} resizeMode="contain" />
                  
                  <View style={styles.modalActions}>
                    <TouchableOpacity style={styles.closeButton} onPress={() => setSelectedPhoto(null)}>
                      <Ionicons name="close" size={24} color="white" />
                    </TouchableOpacity>
                    
                    <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
                      <Ionicons name="trash-outline" size={24} color="white" />
                      <Text style={styles.deleteText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>

        {/* UPLOAD BUTTON (Floating) */}
        <TouchableOpacity style={styles.fab} onPress={pickAndUpload} disabled={uploading}>
          {uploading ? (
            <View style={styles.uploadingContainer}>
                <ActivityIndicator color="white" size="small" />
                <Text style={styles.progressText}>{progressText}</Text>
            </View>
          ) : (
            <LinearGradient colors={['#ff4081', '#f50057']} style={styles.fabGradient}>
              <Ionicons name="add" size={32} color="white" />
            </LinearGradient>
          )}
        </TouchableOpacity>

        {/* Spacer for Nav Bar */}
        <View style={{height: 90}} />

        {/* DARK GLASS NAVIGATION BAR */}
        <View style={styles.glassNav}>
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Home')}>
             <Ionicons name="home-outline" size={24} color="#ccc" />
             <Text style={styles.navLabel}>Home</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Chat')}>
             <Ionicons name="chatbox-outline" size={24} color="#ccc" />
             <Text style={styles.navLabel}>Chat</Text>
          </TouchableOpacity>

          {/* Vault is Active */}
          <TouchableOpacity style={styles.navItem}>
             <Ionicons name="images" size={24} color="#ff4081" />
             <Text style={[styles.navLabel, {color: '#ff4081', fontWeight: 'bold'}]}>Vault</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Settings')}>
             <Ionicons name="settings-outline" size={24} color="#ccc" />
             <Text style={styles.navLabel}>Set</Text>
          </TouchableOpacity>
        </View>

      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, width: width, height: height },
  overlay: { flex: 1, paddingTop: 60 },
  
  header: { paddingHorizontal: 20, marginBottom: 20 },
  headerTitle: { fontSize: 34, fontWeight: '900', color: 'white', letterSpacing: 1, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 10 },
  headerSubtitle: { color: '#ccc', fontSize: 14, fontWeight: '600', marginTop: 5 },

  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 10, paddingBottom: 100 },

  // GRID ITEMS
  gridItem: { 
    width: (width - 40) / 3, height: (width - 40) / 3, 
    margin: 3, borderRadius: 10, overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)'
  },
  gridImage: { width: '100%', height: '100%' },
  gridOverlay: { ...StyleSheet.absoluteFillObject },

  // MODAL
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  glassModal: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  fullImage: { width: width, height: height * 0.7 },
  modalActions: { position: 'absolute', bottom: 50, flexDirection: 'row', alignItems: 'center', width: '80%', justifyContent: 'space-between' },
  closeButton: { padding: 15, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 30 },
  deleteButton: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: 'rgba(255,0,0,0.3)', borderRadius: 30, borderWidth: 1, borderColor: 'rgba(255,0,0,0.5)' },
  deleteText: { color: 'white', fontWeight: 'bold', marginLeft: 8 },

  // FAB (Upload Button)
  fab: { position: 'absolute', bottom: 120, right: 20, borderRadius: 30, elevation: 10, shadowColor: "#ff4081", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.5, shadowRadius: 10, backgroundColor: '#ff4081' },
  fabGradient: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  uploadingContainer: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', backgroundColor: '#d81b60' },
  progressText: { color: 'white', fontSize: 10, fontWeight: 'bold', marginTop: 2 },

  // DARK GLASS NAV
  glassNav: { 
    position: 'absolute', bottom: 30, flexDirection: 'row', width: '90%', 
    alignSelf: 'center', justifyContent: 'space-around', 
    backgroundColor: 'rgba(20, 20, 20, 0.85)', 
    paddingVertical: 12, borderRadius: 35, 
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 20
  },
  navItem: { alignItems: 'center', padding: 5, minWidth: 50 },
  navLabel: { fontSize: 10, color: '#ccc', marginTop: 3, fontWeight: 'bold' }
});