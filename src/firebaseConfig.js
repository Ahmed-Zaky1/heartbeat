import { initializeApp } from "firebase/app";
// 1. Back to basic imports for now
import { getAuth } from "firebase/auth"; 
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCSty4izaNzmAfRUxK9oIgQnY8eAfs9R68",
  authDomain: "heartbeat-d21e0.firebaseapp.com",
  projectId: "heartbeat-d21e0",
  storageBucket: "heartbeat-d21e0.firebasestorage.app",
  messagingSenderId: "462127251870",
  appId: "1:462127251870:web:db2b8ec2a9d2442eda568f",
  measurementId: "G-1QSLCJQK1B"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// 2. Use Standard Auth (No Persistence for this test)
// This rules out storage issues causing the hang.
const auth = getAuth(app);

const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };