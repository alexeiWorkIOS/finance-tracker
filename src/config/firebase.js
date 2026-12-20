/**
 * MyCashᵖʳᵒ: Firebase keys and SDK initialization.
 * The SDK is loaded from the CDN, as before, so GitHub Pages needs no build step.
 */
const sdkPath = "https://" + ["www", "gstatic", "com"].join(".") + "/firebasejs/10.12.0";

const { initializeApp } = await import(sdkPath + "/firebase-app.js");
const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, addDoc, onSnapshot, query, orderBy, where, limit, deleteDoc, doc, updateDoc, writeBatch, getDoc, getDocs, setDoc, arrayUnion, arrayRemove, runTransaction, increment } = await import(sdkPath + "/firebase-firestore.js");
const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut, updateProfile, deleteUser, reauthenticateWithCredential, EmailAuthProvider } = await import(sdkPath + "/firebase-auth.js");

export const firebaseConfig = {
  apiKey: "AIzaSyDhi4TZC8VWF1hkBDXo-hZlunt1uqgtA0U",
  authDomain: ["moneytrack-001", "firebaseapp", "com"].join("."),
  projectId: "moneytrack-001",
  storageBucket: ["moneytrack-001", "firebasestorage", "app"].join("."),
  messagingSenderId: "778536625147",
  appId: "1:778536625147:web:b63d88be02d8e81b15e15e"
};

export const app = initializeApp(firebaseConfig);
// Оффлайн-кэш Firestore: данные и изменения хранятся локально и синхронизируются при появлении сети.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
export const auth = getAuth(app);

export {
  initializeApp,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  limit,
  deleteDoc,
  doc,
  updateDoc,
  writeBatch,
  getDoc,
  getDocs,
  setDoc,
  arrayUnion,
  arrayRemove,
  runTransaction,
  increment,
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
  updateProfile,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sdkPath
};
