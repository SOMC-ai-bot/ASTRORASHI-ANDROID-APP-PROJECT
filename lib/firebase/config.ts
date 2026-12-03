import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAnalytics, isSupported, Analytics } from 'firebase/analytics';

function resolveFirebaseEnv(
  envValue: string | undefined,
  fallback: string,
  validator?: (val: string) => boolean
): string {
  const trimmed = typeof envValue === 'string' ? envValue.trim() : '';
  if (
    !trimmed ||
    /^your_/i.test(trimmed) ||
    trimmed.includes('your_project_id') ||
    trimmed.includes('your_firebase') ||
    trimmed.includes('your_messaging') ||
    trimmed.includes('your_measurement') ||
    trimmed.includes('placeholder') ||
    (validator && !validator(trimmed))
  ) {
    return fallback;
  }
  return trimmed;
}

export const firebaseConfig = {
  apiKey: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    'AIzaSyDIbiApsb-N1oKWeiwy4efisY6RaLwcM08',
    (v) => v.startsWith('AIza') && v.length > 20
  ),
  authDomain: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    'astronex-e7413.firebaseapp.com',
    (v) => v.includes('.')
  ),
  projectId: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    'astronex-e7413'
  ),
  storageBucket: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    'astronex-e7413.firebasestorage.app',
    (v) => v.includes('.')
  ),
  messagingSenderId: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    '508186466966',
    (v) => /^\d+$/.test(v)
  ),
  appId: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    '1:508186466966:web:b6410bbd84a7f7c44800b7',
    (v) => v.includes(':')
  ),
  measurementId: resolveFirebaseEnv(
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    'G-BFBSS9X6S4',
    (v) => v.startsWith('G-')
  ),
};

// Explicit confirmation that live project is connected
export const isFirebaseConfigured = true;

// Initialize Firebase App singleton
let app: FirebaseApp;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

// Export Core Firebase Services
export const auth: Auth = getAuth(app);
export const firestore: Firestore = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Safe Next.js Analytics initialization (browser only)
let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  }).catch(() => {
    // Analytics optional in non-supported environments
  });
}

export { analytics };
export default app;
