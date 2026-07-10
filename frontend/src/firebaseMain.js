// Firebase config — Main DB (temperature, gas, humidity)
import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseMainConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_MAIN_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_MAIN_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_MAIN_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_MAIN_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_MAIN_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MAIN_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_MAIN_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MAIN_MEASUREMENT_ID,
};

const appMain = initializeApp(firebaseMainConfig, "main");

export const dbMain = getDatabase(appMain);
