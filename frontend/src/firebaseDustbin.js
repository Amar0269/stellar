// Firebase config — Dustbin DB (separate ESP device)
import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseDustbinConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_DUSTBIN_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_DUSTBIN_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DUSTBIN_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_DUSTBIN_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_DUSTBIN_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_DUSTBIN_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_DUSTBIN_APP_ID,
};

const appDustbin = initializeApp(firebaseDustbinConfig, "dustbin");

export const dbDustbin = getDatabase(appDustbin);
