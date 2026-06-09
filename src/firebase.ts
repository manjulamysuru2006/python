import { initializeApp as realInitializeApp } from "firebase/app";
import { 
  getAuth as realGetAuth, 
  GoogleAuthProvider as realGoogleAuthProvider,
  signInWithPopup as realSignInWithPopup,
  signInWithEmailAndPassword as realSignInWithEmailAndPassword,
  createUserWithEmailAndPassword as realCreateUserWithEmailAndPassword,
  signOut as realSignOut,
  onAuthStateChanged as realOnAuthStateChanged
} from "firebase/auth";
import { 
  getFirestore as realGetFirestore,
  doc as realDoc,
  getDoc as realGetDoc,
  setDoc as realSetDoc,
  updateDoc as realUpdateDoc,
  addDoc as realAddDoc,
  collection as realCollection,
  increment as realIncrement,
  arrayUnion as realArrayUnion
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

let app: any = null;
export let auth: any = null;
export let db: any = null;
export let googleProvider: any = null;
export let isDemo = false;

// Ensure isDemo mode mock objects are accessible
const authListeners: ((user: any) => void)[] = [];
let mockCurrentUser: any = null;

const triggerAuthChange = () => {
  if (isDemo && auth) {
    auth.currentUser = mockCurrentUser;
  }
  authListeners.forEach((cb) => cb(mockCurrentUser));
};

if (
  !firebaseConfig.apiKey || 
  firebaseConfig.apiKey === "remixed-api-key" || 
  firebaseConfig.projectId === "remixed-project-id"
) {
  isDemo = true;
  auth = {
    currentUser: null,
    signOut: async () => {
      mockCurrentUser = null;
      if (auth) auth.currentUser = null;
      localStorage.removeItem("mock_user_profile");
      triggerAuthChange();
    }
  };
  db = { type: "db" };
  console.log("Firebase config contains placeholders. Booting InterviewAI Coach in Adaptive Demo Mode.");
} else {
  try {
    app = realInitializeApp(firebaseConfig);
    auth = realGetAuth(app);
    db = realGetFirestore(app, firebaseConfig.firestoreDatabaseId);
    googleProvider = new realGoogleAuthProvider();
  } catch (err) {
    console.error("Firebase original initialization failed, fallback to Demo Mode:", err);
    isDemo = true;
    auth = {
      currentUser: null,
      signOut: async () => {
        mockCurrentUser = null;
        if (auth) auth.currentUser = null;
        localStorage.removeItem("mock_user_profile");
        triggerAuthChange();
      }
    };
    db = { type: "db" };
  }
}

// Initialize mock session
if (isDemo) {
  const storedUser = localStorage.getItem("mock_user_profile");
  if (storedUser) {
    try {
      mockCurrentUser = JSON.parse(storedUser);
      if (auth) auth.currentUser = mockCurrentUser;
    } catch {
      mockCurrentUser = null;
    }
  }
}

// Auth utility exports
export function onAuthStateChanged(authInstance: any, callback: (user: any) => void) {
  if (isDemo || !authInstance) {
    authListeners.push(callback);
    // Execute async to allow subscriber to handle immediately
    setTimeout(() => {
      callback(mockCurrentUser);
    }, 10);
    return () => {
      const idx = authListeners.indexOf(callback);
      if (idx > -1) authListeners.splice(idx, 1);
    };
  }
  return realOnAuthStateChanged(authInstance, callback);
}

export async function signInWithPopup(authInstance: any, provider: any) {
  if (isDemo || !authInstance) {
    mockCurrentUser = {
      uid: "mock-google-user-123",
      email: "candidate@example.com",
      displayName: "Alex Candidate",
      photoURL: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop",
      emailVerified: true
    };
    localStorage.setItem("mock_user_profile", JSON.stringify(mockCurrentUser));
    triggerAuthChange();
    return { user: mockCurrentUser };
  }
  return realSignInWithPopup(authInstance, provider);
}

export async function signInWithEmailAndPassword(authInstance: any, email: string, val: string) {
  if (isDemo || !authInstance) {
    mockCurrentUser = {
      uid: "mock-user-" + Math.random().toString(36).substring(2, 9),
      email: email,
      displayName: email.split("@")[0],
      emailVerified: true
    };
    localStorage.setItem("mock_user_profile", JSON.stringify(mockCurrentUser));
    triggerAuthChange();
    return { user: mockCurrentUser };
  }
  return realSignInWithEmailAndPassword(authInstance, email, val);
}

export async function createUserWithEmailAndPassword(authInstance: any, email: string, val: string) {
  if (isDemo || !authInstance) {
    mockCurrentUser = {
      uid: "mock-user-" + Math.random().toString(36).substring(2, 9),
      email: email,
      displayName: email.split("@")[0],
      emailVerified: true
    };
    localStorage.setItem("mock_user_profile", JSON.stringify(mockCurrentUser));
    triggerAuthChange();
    return { user: mockCurrentUser };
  }
  return realCreateUserWithEmailAndPassword(authInstance, email, val);
}

export async function signOut(authInstance: any) {
  if (isDemo || !authInstance) {
    mockCurrentUser = null;
    localStorage.removeItem("mock_user_profile");
    triggerAuthChange();
    return;
  }
  return realSignOut(authInstance);
}

// Firestore mock classes and helpers
export function doc(dbInstance: any, path: string, ...segments: string[]) {
  if (isDemo || !dbInstance) {
    const fullPath = [path, ...segments].filter(Boolean).join("/");
    const parts = fullPath.split("/");
    const id = parts[parts.length - 1];
    return { type: "doc" as const, path: fullPath, id };
  }
  return realDoc(dbInstance, path, ...segments);
}

export function collection(dbInstance: any, path: string, ...segments: string[]) {
  if (isDemo || !dbInstance) {
    const fullPath = [path, ...segments].filter(Boolean).join("/");
    return { type: "collection" as const, path: fullPath };
  }
  return realCollection(dbInstance, path, ...segments);
}

export async function getDoc(docRef: any) {
  if (isDemo || !docRef || docRef.type === "doc") {
    const path = docRef?.path || "default";
    const raw = localStorage.getItem(`mock_fire_${path}`);
    const data = raw ? JSON.parse(raw) : null;
    return {
      exists: () => data !== null,
      data: () => data,
      id: docRef?.id || "default",
    };
  }
  return realGetDoc(docRef);
}

export async function setDoc(docRef: any, data: any) {
  if (isDemo || !docRef || docRef.type === "doc") {
    const path = docRef?.path || "default";
    localStorage.setItem(`mock_fire_${path}`, JSON.stringify(data));
    return;
  }
  return realSetDoc(docRef, data);
}

export async function updateDoc(docRef: any, data: any) {
  if (isDemo || !docRef || docRef.type === "doc") {
    const path = docRef?.path || "default";
    const raw = localStorage.getItem(`mock_fire_${path}`);
    const existing = raw ? JSON.parse(raw) : {};
    
    const updated = { ...existing };
    for (const [key, value] of Object.entries(data)) {
      if (value && (value as any).__type === "increment") {
        const current = Number(existing[key]) || 0;
        updated[key] = current + (value as any).amount;
      } else if (value && (value as any).__type === "arrayUnion") {
        const current = Array.isArray(existing[key]) ? [...existing[key]] : [];
        for (const val of (value as any).values) {
          if (!current.includes(val)) {
            current.push(val);
          }
        }
        updated[key] = current;
      } else {
        updated[key] = value;
      }
    }
    
    localStorage.setItem(`mock_fire_${path}`, JSON.stringify(updated));
    return;
  }
  return realUpdateDoc(docRef, data);
}

export async function addDoc(collectionRef: any, data: any) {
  if (isDemo || !collectionRef || collectionRef.type === "collection") {
    const id = Math.random().toString(36).substring(2, 12);
    const colPath = collectionRef?.path || "mock_col";
    const fullPath = `${colPath}/${id}`;
    const docData = { ...data, id };
    localStorage.setItem(`mock_fire_${fullPath}`, JSON.stringify(docData));
    
    // Maintain list index
    const indexKey = `mock_index_${colPath}`;
    const indexRaw = localStorage.getItem(indexKey);
    const index = indexRaw ? JSON.parse(indexRaw) : [];
    index.push(id);
    localStorage.setItem(indexKey, JSON.stringify(index));
    
    return {
      id,
      type: "doc" as const,
      path: fullPath,
    };
  }
  return realAddDoc(collectionRef, data);
}

export function increment(amount: number) {
  if (isDemo) {
    return { __type: "increment", amount };
  }
  return realIncrement(amount);
}

export function arrayUnion(...elements: any[]) {
  if (isDemo) {
    return { __type: "arrayUnion", values: elements };
  }
  return realArrayUnion(...elements);
}
