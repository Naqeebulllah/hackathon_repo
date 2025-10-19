import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCM_S-XNMxopc6w4oU-658YhMQRGi2GFTQ",
  authDomain: "hackhathon-6ee1c.firebaseapp.com",
  projectId: "hackhathon-6ee1c",
  storageBucket: "hackhathon-6ee1c.firebasestorage.app",
  messagingSenderId: "770533810511",
  appId: "1:770533810511:web:b0cb814638970c9ea5a53a"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
