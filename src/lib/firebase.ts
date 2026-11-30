import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { trackCompleteRegistrationOnce } from './checkoutLinks.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.languageCode = 'pt-BR';
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'sangarvall@gmail.com';

// Mandatory startup connectivity check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifique sua configuração do Firebase: o cliente está offline.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle() {
  auth.languageCode = 'pt-BR';
  const cred = await signInWithPopup(auth, googleProvider);
  if (getAdditionalUserInfo(cred)?.isNewUser) {
    trackCompleteRegistrationOnce(cred.user.uid);
  }
  return cred;
}

export async function signInWithEmail(email: string, password: string) {
  auth.languageCode = 'pt-BR';
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(name: string, email: string, password: string) {
  auth.languageCode = 'pt-BR';
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  // Fire Meta Pixel CompleteRegistration immediately after account creation,
  // independent of Firestore writes or email verification.
  trackCompleteRegistrationOnce(cred.user.uid);
  if (name.trim()) {
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) }).catch(() => {});
  }
  await sendEmailVerification(cred.user).catch((err) => {
    console.warn('Falha ao enviar e-mail de verificação inicial:', err);
  });
  return cred;
}

export async function resetUserPassword(email: string) {
  auth.languageCode = 'pt-BR';
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error('Nenhuma sessão ativa encontrada.');
  }
  auth.languageCode = 'pt-BR';
  await sendEmailVerification(auth.currentUser);
}

export async function logoutUser() {
  return signOut(auth);
}
