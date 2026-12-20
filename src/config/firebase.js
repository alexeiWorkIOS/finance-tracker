/**
 * MyCashᵖʳᵒ: Firebase keys and SDK initialization.
 * The SDK is loaded from the CDN, as before, so GitHub Pages needs no build step.
 */
const sdkPath = "https://www.gstatic.com/firebasejs/10.12.0";

const { initializeApp } = await import(sdkPath + "/firebase-app.js");
const { getFirestore, enableIndexedDbPersistence, collection, addDoc, onSnapshot, query, orderBy, where, limit, deleteDoc, doc, updateDoc, writeBatch, getDoc, getDocs, setDoc, arrayUnion, arrayRemove, runTransaction, increment } = await import(sdkPath + "/firebase-firestore.js");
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
export const db = getFirestore(app);
// Включаем оффлайн-кэш Firestore. Ошибки (например, несколько вкладок) не блокируют запуск.
try {
  const p = enableIndexedDbPersistence(db);
  if (p && typeof p.catch === "function") p.catch(err => {
    console.warn("Firestore offline persistence:", err && err.code ? err.code : err);
  });
} catch (err) {
  console.warn("Firestore offline persistence:", err && err.code ? err.code : err);
}
export const auth = getAuth(app);

export {
  initializeApp,
  getFirestore,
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