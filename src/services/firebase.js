import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Substitua com os dados que você copiou do Console do Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDl7F4UVIOmB2ADv7LEwyZoiBkBLuG841g",
  authDomain: "valedoacai-ccbe2.firebaseapp.com",
  projectId: "valedoacai-ccbe2",
  storageBucket: "valedoacai-ccbe2.firebasestorage.app",
  messagingSenderId: "172015731391",
  appId: "1:172015731391:web:c04a2a2efc0fd13a1b7c0a",
  measurementId: "G-FFSN2Q9PZE"
};

// Inicializa o Firebase
const app = initializeApp(firebaseConfig); // <--- Certifique-se de ter essa variável
const auth = getAuth(app);
const db = getFirestore(app);

// EXPORTAR O 'app' TAMBÉM
export { auth, db, app };