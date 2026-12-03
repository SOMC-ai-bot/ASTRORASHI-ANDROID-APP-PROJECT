import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore, isFirebaseConfigured } from './config';
import { UserProfile, UserFamilyProfile } from '@/types';

const USERS_COLLECTION = 'users';
const CALCULATIONS_COLLECTION = 'calculations';
const FAMILY_PROFILES_COLLECTION = 'family_profiles';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Persist or merge user profile document in Firestore
 */
export async function saveUserProfileToFirestore(
  userId: string,
  profile: Partial<UserProfile>
): Promise<boolean> {
  if (!isFirebaseConfigured || !userId) {
    return false;
  }

  try {
    const userRef = doc(firestore, USERS_COLLECTION, userId);
    await setDoc(
      userRef,
      {
        ...stripUndefined(profile),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    console.warn('Firestore: Could not sync user profile to cloud (falling back to local cache):', error);
    return false;
  }
}

/**
 * Retrieve user profile document from Firestore
 */
export async function getUserProfileFromFirestore(
  userId: string
): Promise<Partial<UserProfile> | null> {
  if (!isFirebaseConfigured || !userId) {
    return null;
  }

  try {
    const userRef = doc(firestore, USERS_COLLECTION, userId);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as Partial<UserProfile>;
    }
    return null;
  } catch (error) {
    console.warn('Firestore: Error fetching user profile:', error);
    return null;
  }
}

/**
 * Save an astrological calculation history record to Firestore
 */
export async function saveCalculationToFirestore(
  userId: string,
  calculationType: string,
  title: string,
  summary: string,
  inputData: any,
  resultData: any
): Promise<string | null> {
  if (!isFirebaseConfigured || !userId) {
    return null;
  }

  try {
    const calcsRef = collection(firestore, USERS_COLLECTION, userId, CALCULATIONS_COLLECTION);
    const docRef = await addDoc(calcsRef, {
      calculationType,
      title,
      summary,
      inputData: inputData ?? null,
      resultData: resultData ?? null,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.warn('Firestore: Error saving calculation audit:', error);
    return null;
  }
}

/**
 * Retrieve recent calculation records from Firestore
 */
export async function getCalculationHistoryFromFirestore(
  userId: string,
  maxRecords = 20
): Promise<any[]> {
  if (!isFirebaseConfigured || !userId) {
    return [];
  }

  try {
    const calcsRef = collection(firestore, USERS_COLLECTION, userId, CALCULATIONS_COLLECTION);
    const q = query(calcsRef, orderBy('createdAt', 'desc'), limit(maxRecords));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.warn('Firestore: Error fetching calculation history:', error);
    return [];
  }
}

/**
 * Save user family member profile to Firestore
 */
export async function saveFamilyProfileToFirestore(
  userId: string,
  familyProfile: UserFamilyProfile
): Promise<boolean> {
  if (!isFirebaseConfigured || !userId) {
    return false;
  }

  try {
    const famRef = doc(
      firestore,
      USERS_COLLECTION,
      userId,
      FAMILY_PROFILES_COLLECTION,
      familyProfile.id
    );
    await setDoc(famRef, {
      ...stripUndefined(familyProfile),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn('Firestore: Error saving family profile:', error);
    return false;
  }
}

/**
 * Permanently delete user profile document and nested subcollections from Firestore
 */
export async function deleteUserDataFromFirestore(userId: string): Promise<boolean> {
  if (!isFirebaseConfigured || !userId) {
    return false;
  }

  try {
    const subcollections = [CALCULATIONS_COLLECTION, FAMILY_PROFILES_COLLECTION];
    for (const sub of subcollections) {
      try {
        const subRef = collection(firestore, USERS_COLLECTION, userId, sub);
        const snap = await getDocs(subRef);
        await Promise.allSettled(snap.docs.map((docSnap) => deleteDoc(docSnap.ref)));
      } catch (subErr) {
        console.warn(`Firestore: Could not clear subcollection ${sub}:`, subErr);
      }
    }

    const userRef = doc(firestore, USERS_COLLECTION, userId);
    await deleteDoc(userRef);
    return true;
  } catch (error) {
    console.warn('Firestore: Error deleting user data:', error);
    return false;
  }
}
